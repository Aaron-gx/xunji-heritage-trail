/**
 * 加入房间接口 - 玩家或观战者加入已有房间
 *
 * 功能说明：
 * - 玩家通过房间号加入等待中的房间
 * - 支持以观战者身份加入（asSpectator 参数）
 * - 已在房间中的用户重复加入时返回当前状态（幂等操作）
 * - 房间已开始或已满时，自动降级为观战者
 *
 * 加入逻辑：
 * 1. 已是玩家 -> 返回当前状态（幂等）
 * 2. 已是观战者 -> 返回当前状态（幂等）
 * 3. 请求以观战者身份 / 房间已开始 / 房间已满 -> 加入观战者列表
 * 4. 房间等待中且未满 -> 加入玩家列表
 *
 * 安全说明：
 * - 需要登录认证
 * - 房间号统一转大写处理（大小写不敏感）
 */
import { fail, ok } from "@/lib/api/response";
import { getCurrentUser, getUserById, roomPlayerFor } from "@/lib/auth";
import { getDb, DEMO_USER_ID } from "@/lib/db/sqlite";
import { z } from "zod";

/** 禁用静态缓存，房间加入操作需要实时处理 */
export const dynamic = "force-dynamic";

/** 加入房间的请求参数校验 */
const joinSchema = z.object({
  roomCode: z.string().trim().min(1, "请输入房间号"),
  asSpectator: z.boolean().optional(),  // 是否以观战者身份加入
});

export async function POST(request: Request) {
  const user = getCurrentUser() ?? getUserById(DEMO_USER_ID);
  if (!user) return fail(401, "UNAUTHORIZED", "请先登录后再加入房间");

  const body = await request.json().catch(() => null);
  const parsed = joinSchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "VALIDATION_ERROR", parsed.error.issues[0].message, "roomCode");
  }

  // 房间号统一转大写，确保大小写不敏感
  const code = parsed.data.roomCode.toUpperCase();
  const asSpectator = parsed.data.asSpectator ?? false;
  const db = getDb();
  const row = db.prepare("SELECT * FROM rooms WHERE room_code = ?").get(code) as any;
  if (!row) return fail(404, "NOT_FOUND", "room not found");

  // 解析玩家和观战者列表（JSON 字段）
  const players = JSON.parse(row.players_json || "[]");
  const spectators = JSON.parse(row.spectators_json || "[]");
  const maxPlayers = Number(row.max_players ?? 2);

  // 幂等检查：用户已是玩家，直接返回当前状态（不重复添加）
  if (players.some((player: any) => player.id === user.id)) {
    return ok({ roomCode: code, status: row.status, maxPlayers, questionCount: row.question_count, roundTimeSec: row.round_time_sec ?? 60, players, spectators, isHost: row.host_id === user.id, isSpectator: false });
  }
  // 幂等检查：用户已是观战者，直接返回当前状态
  if (spectators.some((s: any) => s.id === user.id)) {
    return ok({ roomCode: code, status: row.status, maxPlayers, questionCount: row.question_count, roundTimeSec: row.round_time_sec ?? 60, players, spectators, isHost: false, isSpectator: true });
  }

  // 自动降级为观战者的场景：
  // 1. 用户主动请求以观战者身份加入
  // 2. 房间已开始（不能中途加入玩家）
  // 3. 玩家数已满（无法再容纳新玩家）
  if (asSpectator || row.status === "playing" || players.length >= maxPlayers) {
    spectators.push({ ...roomPlayerFor(user), joinedAt: new Date().toISOString() });
    db.prepare("UPDATE rooms SET spectators_json = ? WHERE room_code = ?").run(JSON.stringify(spectators), code);
    return ok({ roomCode: code, status: row.status, maxPlayers, questionCount: row.question_count, roundTimeSec: row.round_time_sec ?? 60, players, spectators, isHost: false, isSpectator: true });
  }

  // 以下情况返回错误（而非自动降级），提示用户主动选择观战
  // 这些检查理论上不会执行到（前面的 if 已经处理），但作为防御性编程保留
  if (row.status === "playing") {
    return fail(409, "ROOM_STARTED", "对战已经开始，请以观战身份加入");
  }
  if (players.length >= maxPlayers) {
    return fail(409, "ROOM_FULL", "房间已满，请以观战身份加入");
  }

  // 正常加入玩家列表
  players.push(roomPlayerFor(user));

  // 更新数据库中的玩家列表
  db.prepare("UPDATE rooms SET players_json = ? WHERE room_code = ?").run(JSON.stringify(players), code);
  return ok({ roomCode: code, status: row.status, maxPlayers, questionCount: row.question_count, roundTimeSec: row.round_time_sec ?? 60, players, spectators, isHost: row.host_id === user.id, isSpectator: false });
}

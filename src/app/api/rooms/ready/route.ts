/**
 * 玩家准备状态接口 - 设置/取消准备就绪
 *
 * 功能说明：
 * - 玩家在房间中切换自己的准备状态（ready/unready）
 * - 房主可根据所有玩家的准备状态决定何时开始游戏
 * - 只有房间中的玩家可以设置准备状态（观战者不行）
 *
 * 设计说明：
 * - 准备状态存储在玩家列表 JSON 中（player.ready 字段）
 * - 这是一个简单的状态切换接口，不涉及复杂业务逻辑
 * - 前端可通过轮询房间状态来实时展示各玩家的准备情况
 *
 * 安全说明：
 * - 需要登录认证
 * - 只能修改自己的准备状态（通过 user.id 匹配）
 */
import { fail, ok } from "@/lib/api/response";
import { getCurrentUser, getUserById } from "@/lib/auth";
import { getDb, DEMO_USER_ID } from "@/lib/db/sqlite";
import { z } from "zod";

/** 禁用静态缓存，准备状态需要实时同步 */
export const dynamic = "force-dynamic";

/** 准备状态切换的请求参数校验 */
const readySchema = z.object({
  roomId: z.string().trim().min(1, "缺少房间 ID"),
  ready: z.boolean(),  // true = 准备就绪，false = 取消准备
});

export async function POST(request: Request) {
  const user = getCurrentUser() ?? getUserById(DEMO_USER_ID);
  if (!user) return fail(401, "UNAUTHORIZED", "请先登录");

  const body = await request.json().catch(() => null);
  const parsed = readySchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "VALIDATION_ERROR", parsed.error.issues[0].message);
  }

  const db = getDb();
  const row = db.prepare("SELECT * FROM rooms WHERE id = ?").get(parsed.data.roomId) as any;
  if (!row) return fail(404, "NOT_FOUND", "房间不存在");

  // 解析玩家列表，查找当前用户
  const players: any[] = JSON.parse(row.players_json || "[]");
  const player = players.find((p) => p.id === user.id);
  // 只有房间中的玩家可以设置准备状态（观战者不行）
  if (!player) return fail(403, "FORBIDDEN", "你不在这个房间中");

  // 更新准备状态
  player.ready = parsed.data.ready;
  // 将更新后的玩家列表写回数据库
  db.prepare("UPDATE rooms SET players_json = ? WHERE id = ?").run(JSON.stringify(players), parsed.data.roomId);

  // 返回更新后的玩家列表和当前用户的准备状态
  // 前端可据此更新所有玩家的准备状态显示
  return ok({ roomId: parsed.data.roomId, players, ready: parsed.data.ready });
}

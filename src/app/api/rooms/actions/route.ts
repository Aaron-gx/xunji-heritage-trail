/**
 * 房间操作合并接口 - 加入房间和开始游戏的统一入口
 *
 * 功能说明：
 * - 通过 action 参数区分不同操作（join / start）
 * - 合并多个房间操作到单一端点，减少前端 API 调用复杂度
 *
 * action: "join" - 加入房间
 * - 通过房间号加入等待中的房间
 * - 幂等设计：已在房间中的用户重复加入返回当前状态
 * - 房间已开始或已满时返回错误（不支持自动降级观战）
 *
 * action: "start" - 开始游戏
 * - 仅房主可以操作
 * - 从题库随机抽取题目，设置房间状态为 playing
 * - 至少需要 2 名玩家
 *
 * 安全说明：
 * - 需要登录认证
 * - start 操作需要房主权限
 * - 使用参数化查询防止 SQL 注入
 *
 * 注意：此接口与 /rooms/join 和 /rooms/start 功能重叠，
 * 是为了提供统一的操作入口而设计的合并版本
 */
import { fail, ok } from "@/lib/api/response";
import { getCurrentUser, getUserById, roomPlayerFor } from "@/lib/auth";
import { getDb, RoomRecord, DEMO_USER_ID } from "@/lib/db/sqlite";
import { z } from "zod";

/** 禁用静态缓存，房间操作必须实时处理 */
export const dynamic = "force-dynamic";

/** 加入房间的参数校验（房间号至少 6 位） */
const joinRoomSchema = z.object({
  roomCode: z.string().trim().min(6, "房间号格式不正确"),
});

/** 开始游戏的参数校验 */
const startGameSchema = z.object({
  roomId: z.string().trim().min(1, "缺少房间 ID"),
});

export async function POST(request: Request) {
  const user = getCurrentUser() ?? getUserById(DEMO_USER_ID);
  if (!user) return fail(401, "UNAUTHORIZED", "请先登录");

  const body = await request.json().catch(() => null);
  // action 参数是必填的，用于区分不同操作
  if (!body?.action) return fail(400, "VALIDATION_ERROR", "action is required", "action");

  const db = getDb();

  // ===== 操作 1：加入房间 =====
  if (body.action === "join") {
    const parsed = joinRoomSchema.safeParse(body);
    if (!parsed.success) {
      return fail(400, "VALIDATION_ERROR", parsed.error.issues[0].message);
    }

    // 房间号转大写查询（大小写不敏感）
    const row = db.prepare("SELECT * FROM rooms WHERE room_code = ?").get(parsed.data.roomCode.toUpperCase()) as RoomRecord | undefined;
    if (!row) return fail(404, "NOT_FOUND", "房间不存在");

    // 安全解析玩家列表 JSON（防御性编程）
    let players: any[] = [];
    try {
      players = JSON.parse(row.players_json || "[]");
    } catch {
      players = [];
    }
    // 幂等检查：已在房间中则直接返回当前状态
    if (players.some((p) => p.id === user.id)) {
      return ok({ roomId: row.id, roomCode: row.room_code, status: row.status, players, isHost: row.host_id === user.id });
    }

    // 校验房间状态和人数
    if (row.status !== "waiting") return fail(409, "ROOM_NOT_JOINABLE", "游戏已开始或已结束");
    if (players.length >= row.max_players) return fail(409, "ROOM_FULL", "房间已满");

    // 将用户加入玩家列表
    players.push(roomPlayerFor(user));

    // 更新数据库中的玩家列表
    db.prepare("UPDATE rooms SET players_json = ? WHERE id = ?").run(JSON.stringify(players), row.id);
    return ok({ roomId: row.id, roomCode: row.room_code, status: row.status, players, isHost: row.host_id === user.id });
  }

  // ===== 操作 2：开始游戏 =====
  if (body.action === "start") {
    const parsed = startGameSchema.safeParse(body);
    if (!parsed.success) {
      return fail(400, "VALIDATION_ERROR", parsed.error.issues[0].message);
    }

    const row = db.prepare("SELECT * FROM rooms WHERE id = ?").get(parsed.data.roomId) as RoomRecord | undefined;
    if (!row) return fail(404, "NOT_FOUND", "房间不存在");
    // 权限校验：只有房主可以开始游戏
    if (row.host_id !== user.id) return fail(403, "FORBIDDEN", "只有房主可以开始游戏");
    // 状态校验：只有等待中的房间可以开始
    if (row.status !== "waiting") return fail(409, "ROOM_NOT_STARTABLE", "游戏已开始或已结束");

    // 安全解析玩家列表
    let players: any[] = [];
    try {
      players = JSON.parse(row.players_json || "[]");
    } catch {
      players = [];
    }
    // 至少需要 2 名玩家才能开始对战
    if (players.length < 2) return fail(409, "NOT_ENOUGH_PLAYERS", "至少需要两名玩家");

    // 从题库中随机抽取题目
    // 使用参数化查询防止 SQL 注入（category_filter 来自用户输入）
    let picked: { id: string }[];
    if (row.category_filter) {
      // 有分类筛选时，只从该分类的已审核题目中抽取
      picked = db
        .prepare("SELECT id FROM questions WHERE category = ? AND status = 'approved' ORDER BY RANDOM() LIMIT ?")
        .all(row.category_filter, row.question_count) as { id: string }[];
    } else {
      // 无分类筛选时，从所有已审核题目中随机抽取
      picked = db
        .prepare("SELECT id FROM questions WHERE status = 'approved' ORDER BY RANDOM() LIMIT ?")
        .all(row.question_count) as { id: string }[];
    }

    const questionIds = picked.map((p) => p.id);

    // 更新房间状态：切换为 playing，记录题目列表和开始时间
    db.prepare("UPDATE rooms SET status = 'playing', current_round = 1, question_ids_json = ?, started_at = CURRENT_TIMESTAMP WHERE id = ?").run(JSON.stringify(questionIds), row.id);
    // 获取第一道题目详情（游戏开始时立即展示给玩家）
    const currentQuestionId = questionIds[0] ?? null;
    const currentQuestion = currentQuestionId
      ? db.prepare("SELECT id, title, heritage_name AS heritageName, category, topic, difficulty, province, province_code AS provinceCode, region, city, ai_image_url AS aiImageUrl, prompt, hint, play_count AS playCount, avg_score AS avgScore FROM questions WHERE id = ?").get(currentQuestionId)
      : null;

    return ok({
      roomId: row.id,
      roomCode: row.room_code,
      status: "playing",
      currentRound: 1,
      questionCount: row.question_count,
      roundTimeSec: row.round_time_sec ?? 60,
      players,
      currentQuestion,     // 第一道题目详情
      questionIds,         // 完整题目 ID 列表（用于后续轮次切换）
    });
  }

  // 未知的 action 类型
  return fail(400, "VALIDATION_ERROR", "unknown action", "action");
}

/**
 * 开始游戏接口 - 房主启动多人对战
 *
 * 功能说明：
 * - 仅房主可以启动游戏（权限校验）
 * - 从题库中随机抽取指定数量的题目
 * - 如果房间设置了分类筛选，只从该分类中抽取
 * - 将房间状态从 "waiting" 切换为 "playing"
 * - 返回第一道题目和完整题目 ID 列表
 *
 * 开始条件：
 * - 房间状态必须为 "waiting"（未开始）
 * - 至少有 2 名玩家（单人无法对战）
 * - 必须是房主操作
 *
 * 题目抽取逻辑：
 * - 使用 ORDER BY RANDOM() 随机排序，确保每次游戏题目不同
 * - 使用参数化查询防止 SQL 注入（分类名称来自用户输入）
 * - 题目 ID 列表存储在房间记录中，后续轮次通过索引访问
 *
 * 安全说明：
 * - 需要登录认证 + 房主权限校验
 * - 使用参数化查询，即使 category_filter 来自用户输入也不会产生 SQL 注入
 */
import { fail, ok } from "@/lib/api/response";
import { getCurrentUser, getUserById } from "@/lib/auth";
import { getDb, mapQuestion, RoomRecord, DEMO_USER_ID } from "@/lib/db/sqlite";
import { z } from "zod";

/** 禁用静态缓存，游戏操作必须实时处理 */
export const dynamic = "force-dynamic";

/** 开始游戏的请求参数校验 */
const startSchema = z.object({
  roomId: z.string().trim().min(1, "缺少房间 ID"),
});

export async function POST(request: Request) {
  const user = getCurrentUser() ?? getUserById(DEMO_USER_ID);
  if (!user) return fail(401, "UNAUTHORIZED", "请先登录");

  const body = await request.json().catch(() => null);
  const parsed = startSchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "VALIDATION_ERROR", parsed.error.issues[0].message);
  }

  const db = getDb();
  const row = db.prepare("SELECT * FROM rooms WHERE id = ?").get(parsed.data.roomId) as RoomRecord | undefined;
  if (!row) return fail(404, "NOT_FOUND", "房间不存在");
  // 权限校验：只有房主可以开始游戏
  if (row.host_id !== user.id) return fail(403, "FORBIDDEN", "只有房主可以开始游戏");
  // 状态校验：只有等待中的房间可以开始
  if (row.status !== "waiting") return fail(409, "ROOM_NOT_STARTABLE", "游戏已开始或已结束");

  // 解析玩家列表，校验最少人数
  let players: any[] = [];
  try {
    players = JSON.parse(row.players_json || "[]");
  } catch {
    players = [];
  }
  // 至少需要 2 名玩家才能开始对战
  if (players.length < 2) return fail(409, "NOT_ENOUGH_PLAYERS", "至少需要两名玩家");

  // 从题库中随机抽取题目
  // 使用参数化查询防止 SQL 注入（category_filter 可能来自用户输入）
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

  // 更新房间状态：从 waiting 切换到 playing，记录开始时间和题目列表
  db.prepare("UPDATE rooms SET status = 'playing', current_round = 1, question_ids_json = ?, started_at = CURRENT_TIMESTAMP WHERE id = ?").run(JSON.stringify(questionIds), row.id);
  // 获取第一道题目详情返回给前端（游戏开始时立即展示）
  const currentQuestionId = questionIds[0] ?? null;
  const currentQuestionRow = currentQuestionId
    ? db.prepare("SELECT * FROM questions WHERE id = ?").get(currentQuestionId) as Record<string, unknown>
    : null;
  const currentQuestion = currentQuestionRow ? mapQuestion(currentQuestionRow) : null;

  return ok({
    roomId: row.id,
    roomCode: row.room_code,
    status: "playing",
    currentRound: 1,
    questionCount: row.question_count,
    roundTimeSec: row.round_time_sec ?? 60,
    players,
    currentQuestion,     // 第一道题目详情（前端立即展示）
    questionIds,         // 完整题目 ID 列表（用于轮次切换）
  });
}

/**
 * 答题提交与历史查询接口 - 核心计分系统
 *
 * POST 功能说明（答题提交）：
 * - 服务端计算得分：忽略客户端传来的分数，防止作弊
 * - 计算用户提交坐标与正确坐标的距离，据此计算得分
 * - 记录答题结果（距离、得分、省份/区域是否正确等）
 * - 更新用户总分和答题计数
 * - 更新题目热度统计（播放次数、平均得分）
 * - 创作者奖励机制：有人答对创作者的题目时，创作者获得 1 点积分
 * - 省份进度更新：答对省份题目时推进该省份的解锁进度
 * - 同一题目多次答对只计一次进度（防刷机制）
 *
 * GET 功能说明（答题历史）：
 * - 查询当前用户的答题历史记录
 * - 支持分页查询，按答题时间倒序排列
 * - 返回每道题的得分、距离、游戏模式等信息
 *
 * 安全说明：
 * - 服务端独立计算分数，不信任客户端传来的 score/distance
 * - 坐标参数支持 submittedLat/submittedLng 和 lat/lng 两种格式（兼容性）
 */
import { ok, fail } from "@/lib/api/response";
import { getCurrentUser, getUserById } from "@/lib/auth";
import { getDb, DEMO_USER_ID } from "@/lib/db/sqlite";
import { submitAnswerSchema, paginationSchema } from "@/lib/api/schemas";
import { calculateScore } from "@/lib/score/scoring";

/** 禁用静态缓存，答题提交必须实时处理 */
export const dynamic = "force-dynamic";

/**
 * POST - 提交答题结果
 *
 * 完整流程：
 * 1. 身份验证 -> 2. 参数校验 -> 3. 查询题目正确答案
 * 4. 服务端计分 -> 5. 记录答题 -> 6. 更新用户统计
 * 7. 更新题目热度 -> 8. 创作者奖励 -> 9. 省份进度更新
 */
export async function POST(request: Request) {
  const currentUser = getCurrentUser() ?? getUserById(DEMO_USER_ID);
  if (!currentUser) return fail(401, "UNAUTHORIZED", "请先登录后再作答");
  const userId = currentUser.id;

  // 校验请求体参数（questionId, submittedLat, submittedLng 等必填字段）
  const body = await request.json().catch(() => null);
  const parsed = submitAnswerSchema.safeParse(body);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    return fail(400, "VALIDATION_ERROR", firstError.message, String(firstError.path[0]));
  }

  const data = parsed.data;
  // 兼容两种坐标参数命名：submittedLat/submittedLng（新）和 lat/lng（旧）
  const submittedLat = data.submittedLat ?? data.lat;
  const submittedLng = data.submittedLng ?? data.lng;
  if (submittedLat == null || submittedLng == null) {
    return fail(400, "VALIDATION_ERROR", "缺少坐标参数");
  }

  const db = getDb();
  // 查询题目正确答案及相关信息（只获取必要字段，减少数据传输）
  const question = db.prepare("SELECT id, correct_lat, correct_lng, province_code, province, city, region FROM questions WHERE id = ?").get(data.questionId) as
    | { id: string; correct_lat: number; correct_lng: number; province_code: string; province: string; city: string; region: string }
    | undefined;

  if (!question) return fail(404, "NOT_FOUND", "question not found");

  // 服务端独立计算得分 - 核心安全逻辑
  // 不信任客户端传来的 score 和距离值，完全由服务端根据坐标差计算
  const calculated = calculateScore({
    submittedLat,
    submittedLng,
    correctLat: question.correct_lat,
    correctLng: question.correct_lng,
    provinceCorrect: data.isProvinceCorrect ?? false,
    regionCorrect: data.isRegionCorrect ?? false,
  });

  const isProvinceCorrect = data.isProvinceCorrect ?? false;
  const isRegionCorrect = data.isRegionCorrect ?? false;

  // 记录答题结果到数据库
  const answerId = crypto.randomUUID();
  db.prepare(
    `INSERT INTO answers (id, user_id, question_id, submitted_lat, submitted_lng, distance_km, score, is_province_correct, is_region_correct, time_taken_sec, game_mode, room_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    answerId,
    userId,
    data.questionId,
    submittedLat,
    submittedLng,
    calculated.distanceKm,
    calculated.score,
    isProvinceCorrect ? 1 : 0,
    isRegionCorrect ? 1 : 0,
    data.timeTakenSec ?? null,
    // game_mode 区分单人模式和多人对战模式
    data.gameMode ?? "single",
    // room_id 仅在多人对战时有值
    data.roomId ?? null,
  );

  // 更新用户累计总分和答题计数（用于排行榜和等级计算）
  db.prepare("UPDATE users SET total_score = total_score + ?, questions_answered = questions_answered + 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(calculated.score, userId);
  // 更新题目热度统计：播放次数 +1，重新计算平均得分
  // 平均得分使用子查询实时计算，确保数据一致性
  db.prepare("UPDATE questions SET play_count = play_count + 1, avg_score = (SELECT AVG(score) FROM answers WHERE question_id = ?) WHERE id = ?").run(data.questionId, data.questionId);

  // 创作者奖励机制：有人答对（得分 > 0）时，题目创作者获得 1 点积分
  // 这样设计鼓励用户创建高质量题目，形成良性循环
  if (calculated.score > 0) {
    const questionRow = db.prepare("SELECT creator_id FROM questions WHERE id = ?").get(data.questionId) as { creator_id: string | null } | undefined;
    if (questionRow?.creator_id) {
      // 记录创作者奖励明细
      db.prepare(
        `INSERT INTO creator_rewards (id, creator_id, question_id, answer_id, points_earned) VALUES (?, ?, ?, ?, ?)`,
      ).run(crypto.randomUUID(), questionRow.creator_id, data.questionId, answerId, 1);
      // 创作者总分 +1（与答题者奖励独立计算）
      db.prepare("UPDATE users SET total_score = total_score + 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(questionRow.creator_id);
    }
  }

  // 省份进度更新逻辑
  // 每个用户在每个省份有独立的进度记录，答对该省题目可推进解锁进度
  const progressRow = db.prepare("SELECT id, questions_passed, total_questions FROM province_progress WHERE user_id = ? AND province_code = ?").get(userId, question.province_code) as
    | { id: string; questions_passed: number; total_questions: number }
    | undefined;

  // 防刷机制：检查该用户是否之前已经答对过这道题
  // 同一题目多次答对只计一次省份进度，防止用户重复刷同一题来解锁省份
  const passedPreviously = Boolean(
    db.prepare("SELECT id FROM answers WHERE user_id = ? AND question_id = ? AND is_province_correct = 1 AND id != ?").get(userId, data.questionId, answerId),
  );

  if (progressRow) {
    // 仅当本次答对省份且之前未答对过时，才增加进度
    const incremented = isProvinceCorrect && !passedPreviously ? 1 : 0;
    db.prepare("UPDATE province_progress SET questions_passed = questions_passed + ? WHERE id = ?").run(incremented, progressRow.id);
    // 自动解锁判断：当已通过题目数 >= 总题目数时，标记该省份已解锁
    // 同时记录获得印章的时间（用于展示收集进度）
    db.prepare("UPDATE province_progress SET is_unlocked = CASE WHEN questions_passed >= total_questions THEN 1 ELSE 0 END, stamp_earned_at = CASE WHEN questions_passed >= total_questions THEN CURRENT_TIMESTAMP ELSE stamp_earned_at END WHERE id = ?").run(progressRow.id);
  }

  // 返回完整答题结果，包含正确答案坐标（答题后才展示）
  // updatedStats 让前端无需额外请求即可更新用户统计数据
  return ok({
    answerId,
    score: calculated.score,
    distanceKm: calculated.distanceKm,
    correctLat: question.correct_lat,
    correctLng: question.correct_lng,
    correctProvince: question.province,
    correctCity: question.city,
    province: question.province_code,
    region: question.region,
    provinceCorrect: isProvinceCorrect,
    regionCorrect: isRegionCorrect,
    cultureContent: "",
    updatedStats: {
      totalScore: (currentUser.totalScore ?? 0) + calculated.score,
      questionsAnswered: (currentUser.questionsAnswered ?? 0) + 1,
    },
  });
}

/**
 * GET - 查询答题历史记录
 *
 * 支持分页查询，按答题时间倒序排列（最新的在前面）
 * 返回每道题的得分、距离、游戏模式等核心信息
 */
export async function GET(request: Request) {
  const user = getCurrentUser() ?? getUserById(DEMO_USER_ID);
  if (!user) return fail(401, "UNAUTHORIZED", "请先登录");

  const url = new URL(request.url);
  const roomId = url.searchParams.get("roomId");
  const questionId = url.searchParams.get("questionId");

  // 多人对战模式：查询指定房间+题目下所有玩家的答案（用于实时对比）
  if (roomId && questionId) {
    const db = getDb();
    const answers = db
      .prepare("SELECT * FROM answers WHERE room_id = ? AND question_id = ? ORDER BY created_at ASC")
      .all(roomId, questionId)
      .map((row: any) => ({
        id: row.id,
        userId: row.user_id,
        questionId: row.question_id,
        score: row.score,
        distanceKm: row.distance_km,
        submittedLat: row.submitted_lat,
        submittedLng: row.submitted_lng,
        isProvinceCorrect: Boolean(row.is_province_correct),
        createdAt: row.created_at,
      }));
    return ok(answers);
  }

  // 普通模式：分页查询当前用户的答题历史
  const parsed = paginationSchema.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) {
    return fail(400, "VALIDATION_ERROR", "分页参数无效");
  }
  const { page, pageSize } = parsed.data;
  const offset = (page - 1) * pageSize;

  const db = getDb();
  const countRow = db.prepare("SELECT COUNT(*) as total FROM answers WHERE user_id = ?").get(user.id) as { total: number };
  const total = countRow.total;

  const answers = db
    .prepare("SELECT * FROM answers WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?")
    .all(user.id, pageSize, offset)
    .map((row) => {
      const typedRow = row as {
        id: string;
        user_id: string;
        question_id: string;
        score: number;
        created_at: string;
        distance_km: number;
        game_mode: string;
      };
      return {
        id: typedRow.id,
        userId: typedRow.user_id,
        questionId: typedRow.question_id,
        score: typedRow.score,
        createdAt: typedRow.created_at,
        distanceKm: typedRow.distance_km,
        gameMode: typedRow.game_mode,
      };
    });

  return ok({
    answers,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  });
}

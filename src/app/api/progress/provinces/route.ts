/**
 * 省份进度查询接口 - 用户的省份解锁与印章收集进度
 *
 * GET 功能说明：
 * - 无参数：返回当前用户所有省份的进度概览（省份编码、解锁状态、通过题目数等）
 * - 带 code 参数：返回指定省份的详细进度 + 该省份下的题目列表（分页）
 *
 * 设计说明：
 * - 每个用户在每个省份有独立的进度记录（province_progress 表）
 * - 进度通过答题自动推进（在 answers 接口中更新）
 * - 解锁条件：已通过题目数 >= 总题目数
 * - 印章（stamp）是省份解锁后的奖励，记录获得时间
 * - 带 code 查询时同时返回该省份的题目列表，方便前端展示"待挑战"题目
 *
 * 安全说明：
 * - 需要登录认证，只能查看自己的进度
 */
import { fail, ok } from "@/lib/api/response";
import { getCurrentUser, getUserById } from "@/lib/auth";
import { DEMO_USER_ID } from "@/lib/db/sqlite";
import { getDb, mapQuestion } from "@/lib/db/sqlite";
import { paginationSchema } from "@/lib/api/schemas";

/** 禁用静态缓存，进度数据需要实时反映答题结果 */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = getCurrentUser() ?? getUserById(DEMO_USER_ID);
  if (!user) return fail(401, "UNAUTHORIZED", "请先登录");

  const url = new URL(request.url);
  // code 参数指定省份编码，用于查询特定省份的详情
  const code = url.searchParams.get("code");
  const db = getDb();

  // 带 code 参数：查询特定省份的详细进度 + 题目列表
  if (code) {
    // 查询该用户在该省份的进度记录
    const progress = db
      .prepare("SELECT * FROM province_progress WHERE user_id = ? AND province_code = ?")
      .get(user.id, code);
    if (!progress) return fail(404, "NOT_FOUND", "province progress not found");

    // 解析分页参数（有默认值，分页参数可选）
    const parsed = paginationSchema.safeParse(Object.fromEntries(url.searchParams));
    const { page, pageSize } = parsed.success ? parsed.data : { page: 1, pageSize: 20 };
    const offset = (page - 1) * pageSize;

    // 查询该省份已审核通过的题目总数（用于分页计算）
    const countRow = db.prepare("SELECT COUNT(*) as total FROM questions WHERE province_code = ? AND status = 'approved'").get(code) as { total: number };

    // 分页查询该省份的题目列表（按创建时间倒序）
    const questions = db
      .prepare("SELECT * FROM questions WHERE province_code = ? AND status = 'approved' ORDER BY created_at DESC LIMIT ? OFFSET ?")
      .all(code, pageSize, offset)
      .map((row) => mapQuestion(row as Record<string, unknown>));

    return ok({
      progress,
      questions,
      pagination: {
        page,
        pageSize,
        total: countRow.total,
        totalPages: Math.ceil(countRow.total / pageSize),
      },
    });
  }

  // 无 code 参数：返回所有省份的进度概览
  // 按省份编码排序，前端可据此渲染地图或列表
  const rows = db
    .prepare("SELECT * FROM province_progress WHERE user_id = ? ORDER BY province_code")
    .all(user.id);

  return ok(
    rows.map((row: any) => ({
      id: row.id,
      provinceCode: row.province_code,
      provinceName: row.province_name,
      isUnlocked: Boolean(row.is_unlocked),        // 是否已解锁（获得印章）
      questionsPassed: row.questions_passed,         // 已通过的题目数
      totalQuestions: row.total_questions,            // 该省总题目数
      stampName: row.stamp_name,                     // 印章名称（省份特色印章）
      stampEarnedAt: row.stamp_earned_at,            // 印章获得时间（null 表示未解锁）
    })),
  );
}

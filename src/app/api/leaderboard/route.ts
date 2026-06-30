/**
 * 排行榜数据接口 - 全局用户排名查询
 *
 * 功能说明：
 * - 按总分降序排列所有用户，分数相同时按答题数降序
 * - 支持分页查询，方便前端无限滚动加载
 * - 返回排名、用户信息（显示名称、头像、分数等）
 * - 当数据库无用户数据时，返回默认占位数据"寻迹体验者"
 *
 * 安全说明：
 * - 不暴露 username（登录账号），仅返回 displayName（显示名称）
 * - 排行榜数据公开可查，无需登录认证
 *
 * 排序逻辑：
 * - 第一排序键：total_score DESC（总分越高排名越靠前）
 * - 第二排序键：questions_answered DESC（同分时答题多的排名靠前）
 */
import { ok, fail } from "@/lib/api/response";
import { getDb } from "@/lib/db/sqlite";
import { paginationSchema } from "@/lib/api/schemas";

/** 禁用静态缓存，排行榜数据需要反映最新得分 */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  // 解析分页参数（page, pageSize），使用统一的分页 schema
  const url = new URL(request.url);
  const parsed = paginationSchema.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) {
    return fail(400, "VALIDATION_ERROR", "分页参数无效");
  }
  const { page, pageSize } = parsed.data;
  const offset = (page - 1) * pageSize;

  const db = getDb();

  // 查询总用户数，用于计算总页数
  const countRow = db.prepare("SELECT COUNT(*) as total FROM users").get() as { total: number };
  const total = countRow.total;

  // 查询当前页的用户排行数据
  // 不暴露 username（登录账号），仅返回 displayName（显示名称）
  const rows = db
    .prepare(`
      SELECT id, display_name, avatar_url, total_score, questions_answered, questions_created, creator_level
      FROM users
      ORDER BY total_score DESC, questions_answered DESC
      LIMIT ? OFFSET ?
    `)
    .all(pageSize, offset);

  // 当数据库中无用户数据时，返回默认占位数据
  // 这样前端不会显示空列表，提升用户体验
  const demoRows = rows.length
    ? rows
    : [{ display_name: "寻迹体验者", total_score: 0, questions_answered: 0 }];

  return ok({
    leaderboard: demoRows.map((row: any, index) => ({
      // 排名 = 偏移量 + 索引 + 1（1-based 排名）
      rank: offset + index + 1,
      id: row.id,
      // username removed for security - only expose displayName
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
      totalScore: row.total_score,
      questionsAnswered: row.questions_answered,
      questionsCreated: row.questions_created,
      creatorLevel: row.creator_level,    // 创作者等级（基于创建题目数和被答题次数）
    })),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  });
}

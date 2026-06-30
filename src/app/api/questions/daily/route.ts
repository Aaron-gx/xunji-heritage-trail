/**
 * 每日一题接口 - 基于日期的确定性轮转算法
 *
 * 功能说明：
 * - 每天为所有用户展示同一道题目，但每天不同
 * - 使用日期天数对题目总数取模的算法，确保：
 *   1. 同一天所有用户看到相同题目（确定性）
 *   2. 所有题目被均匀轮转（周期性）
 *   3. 新增/删除题目时自动调整轮转（无需额外配置）
 * - 返回的题目数据包含热度信息（playCount/avgScore），用于前端展示
 *
 * 算法说明：
 *   dayIndex = floor(当前时间戳 / 一天毫秒数) % 已审核题目总数
 *   例如：题目共 100 道，第 0 天显示第 1 道，第 99 天显示第 100 道，第 100 天回到第 1 道
 */
import { fail, ok } from "@/lib/api/response";
import { getDb, mapQuestion, type QuestionRecord } from "@/lib/db/sqlite";

/** 禁用静态缓存，每日一题需要基于当前日期动态计算 */
export const dynamic = "force-dynamic";

/**
 * 计算今天在题目列表中的索引位置
 * 使用 UTC 时间戳确保跨时区一致性（避免时区差异导致不同地区看到不同题目）
 * @param total - 已审核通过的题目总数
 * @returns 今天对应的题目索引（0-based）
 */
function getDayIndex(total: number) {
  const now = new Date();
  // 将时间戳转换为天数（向下取整），确保同一天返回相同值
  const dayNumber = Math.floor(now.getTime() / (1000 * 60 * 60 * 24));
  // 取模运算实现循环轮转，total 为 0 时返回 0 避免除零错误
  return total > 0 ? dayNumber % total : 0;
}

export async function GET() {
  const db = getDb();
  // 查询已审核通过的题目总数（只有 approved 状态的题目才能作为每日一题）
  const totalRow = db.prepare("SELECT COUNT(*) as count FROM questions WHERE status = 'approved'").get() as { count: number };
  if (totalRow.count === 0) return fail(404, "NOT_FOUND", "no approved questions");

  // 计算今天的题目索引
  const index = getDayIndex(totalRow.count);
  // 使用 OFFSET 跳过前 index 条记录，取第 index+1 条作为今日题目
  // ORDER BY id 确保排序稳定（id 递增，不会因 RANDOM() 导致每天不同）
  const row = db
    .prepare("SELECT * FROM questions WHERE status = 'approved' ORDER BY id LIMIT 1 OFFSET ?")
    .get(index) as Record<string, unknown> | undefined;

  if (!row) return fail(404, "NOT_FOUND", "daily question not found");

  const question: QuestionRecord = mapQuestion(row);
  // 返回题目核心信息（不包含正确坐标，防止直接获取答案）
  return ok({
    id: question.id,
    title: question.title,
    heritageName: question.heritageName,
    category: question.category,
    topic: question.topic,
    difficulty: question.difficulty,
    province: question.province,
    provinceCode: question.provinceCode,
    region: question.region,
    city: question.city,
    aiImageUrl: question.aiImageUrl,
    prompt: question.prompt,
    hint: question.hint,
    playCount: question.playCount,    // 玩过的次数，用于展示热度
    avgScore: question.avgScore,      // 平均得分，用于展示难度参考
  });
}

/**
 * 作品点赞接口 - 点赞 / 取消点赞（切换）
 *
 * POST 功能说明：
 * - 已登录用户对指定作品进行点赞或取消点赞（切换逻辑）
 * - 通过 workshop_likes 表的 UNIQUE(work_id, user_id) 约束防止重复点赞
 * - 同步更新 workshop_works.likes_count 计数
 * - 返回最新点赞状态和点赞数
 *
 * 安全说明：
 * - 需要登录认证（getCurrentUser）
 * - 使用事务保证点赞记录与计数的原子性
 */

import { fail, ok } from "@/lib/api/response";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db/sqlite";

/** 禁用静态缓存，点赞状态需要实时反映 */
export const dynamic = "force-dynamic";

/**
 * POST - 切换作品点赞状态
 *
 * 路径参数：
 * - id: 作品 ID
 *
 * 流程：
 * 1. 验证用户登录状态
 * 2. 校验作品是否存在
 * 3. 检查是否已点赞：
 *    - 已点赞 → 删除点赞记录（取消点赞），likes_count - 1
 *    - 未点赞 → 插入点赞记录（点赞），likes_count + 1
 * 4. 返回 { liked: boolean, likes_count: number }
 */
export async function POST(
  request: Request,
  { params }: { params: { id: string } },
) {
  // 验证登录状态
  const user = getCurrentUser();
  if (!user) return fail(401, "UNAUTHORIZED", "请先登录后再点赞");

  const workId = Number(params.id);
  // 校验作品 ID 是否为有效数字
  if (!Number.isFinite(workId) || workId <= 0) {
    return fail(400, "VALIDATION_ERROR", "无效的作品 ID");
  }

  const db = getDb();

  // 校验作品是否存在
  const work = db
    .prepare("SELECT id, likes_count FROM workshop_works WHERE id = ?")
    .get(workId) as { id: number; likes_count: number } | undefined;
  if (!work) return fail(404, "NOT_FOUND", "作品不存在");

  // 检查当前用户是否已对该作品点赞
  const existing = db
    .prepare("SELECT id FROM workshop_likes WHERE work_id = ? AND user_id = ?")
    .get(workId, user.id) as { id: number } | undefined;

  // 使用事务保证点赞记录与计数的原子性更新
  const toggleLike = db.transaction(() => {
    if (existing) {
      // 已点赞 → 取消点赞
      db.prepare("DELETE FROM workshop_likes WHERE work_id = ? AND user_id = ?").run(
        workId,
        user.id,
      );
      db.prepare(
        "UPDATE workshop_works SET likes_count = MAX(0, likes_count - 1) WHERE id = ?",
      ).run(workId);
      return false;
    } else {
      // 未点赞 → 点赞
      db.prepare(
        "INSERT INTO workshop_likes (work_id, user_id) VALUES (?, ?)",
      ).run(workId, user.id);
      db.prepare("UPDATE workshop_works SET likes_count = likes_count + 1 WHERE id = ?").run(
        workId,
      );
      return true;
    }
  });

  const liked = toggleLike();

  // 查询最新的点赞数
  const updated = db
    .prepare("SELECT likes_count FROM workshop_works WHERE id = ?")
    .get(workId) as { likes_count: number };

  return ok({
    liked,
    likes_count: updated.likes_count,
  });
}

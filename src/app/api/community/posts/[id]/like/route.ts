/**
 * 帖子点赞接口 - 点赞 / 取消点赞（切换）
 *
 * POST 功能说明：
 * - 已登录用户对指定帖子进行点赞或取消点赞（切换逻辑）
 * - 通过 community_post_likes 表的 UNIQUE(post_id, user_id) 约束防止重复点赞
 * - 同步更新 community_posts.likes_count 计数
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
 * POST - 切换帖子点赞状态
 *
 * 路径参数：
 * - id: 帖子 ID
 *
 * 流程：
 * 1. 验证用户登录状态
 * 2. 校验帖子是否存在
 * 3. 检查是否已点赞：
 *    - 已点赞 → 删除点赞记录（取消点赞），likes_count - 1
 *    - 未点赞 → 插入点赞记录（点赞），likes_count + 1
 * 4. 返回 { liked: boolean, likesCount: number }
 */
export async function POST(
  _request: Request,
  { params }: { params: { id: string } },
) {
  // 验证登录状态
  const user = getCurrentUser();
  if (!user) return fail(401, "UNAUTHORIZED", "请先登录后再点赞");

  const db = getDb();

  // 校验帖子是否存在
  const post = db
    .prepare("SELECT id, likes_count FROM community_posts WHERE id = ?")
    .get(params.id) as { id: string; likes_count: number } | undefined;
  if (!post) return fail(404, "NOT_FOUND", "帖子不存在");

  // 检查当前用户是否已对该帖子点赞
  const existing = db
    .prepare("SELECT post_id FROM community_post_likes WHERE post_id = ? AND user_id = ?")
    .get(params.id, user.id) as { post_id: string } | undefined;

  // 使用事务保证点赞记录与计数的原子性更新
  const toggleLike = db.transaction(() => {
    if (existing) {
      // 已点赞 → 取消点赞
      db.prepare("DELETE FROM community_post_likes WHERE post_id = ? AND user_id = ?").run(
        params.id,
        user.id,
      );
      db.prepare(
        "UPDATE community_posts SET likes_count = MAX(0, likes_count - 1) WHERE id = ?",
      ).run(params.id);
      return false;
    } else {
      // 未点赞 → 点赞
      db.prepare(
        "INSERT INTO community_post_likes (post_id, user_id) VALUES (?, ?)",
      ).run(params.id, user.id);
      db.prepare("UPDATE community_posts SET likes_count = likes_count + 1 WHERE id = ?").run(
        params.id,
      );
      return true;
    }
  });

  const liked = toggleLike();

  // 查询最新的点赞数
  const updated = db
    .prepare("SELECT likes_count FROM community_posts WHERE id = ?")
    .get(params.id) as { likes_count: number };

  return ok({
    liked,
    likesCount: updated.likes_count,
  });
}

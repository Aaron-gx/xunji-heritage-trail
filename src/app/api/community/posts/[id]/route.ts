/**
 * 帖子详情接口 - 获取详情与删除帖子
 *
 * GET 功能说明：
 * - 获取帖子详情（含作者信息）
 * - 同时将 views + 1
 *
 * DELETE 功能说明：
 * - 删除帖子（仅作者或管理员可删）
 * - 同时删除关联的评论和点赞记录
 *
 * 安全说明：
 * - DELETE 需要登录认证，且权限校验为作者或管理员
 */

import { fail, ok } from "@/lib/api/response";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db/sqlite";

/** 禁用静态缓存 */
export const dynamic = "force-dynamic";

/** 帖子详情类型（含作者信息） */
type PostDetail = {
  id: string;
  user_id: string;
  title: string;
  content: string;
  category: string;
  views: number;
  likes_count: number;
  comments_count: number;
  is_pinned: number;
  is_essence: number;
  created_at: string;
  updated_at: string;
  work_image_url: string | null;
  work_type: string | null;
  work_data: string | null;
  work_texture_url: string | null;
  username: string;
  display_name: string;
  avatar_url: string | null;
};

/**
 * GET - 获取帖子详情，同时浏览量 +1
 *
 * 路径参数：
 * - id: 帖子 ID
 */
export async function GET(
  _request: Request,
  { params }: { params: { id: string } },
) {
  const db = getDb();

  // 使用事务保证浏览量自增与查询的原子性
  const getPost = db.transaction(() => {
    db.prepare("UPDATE community_posts SET views = views + 1 WHERE id = ?").run(params.id);
    return db
      .prepare(
        `SELECT p.*, u.username, u.display_name, u.avatar_url
         FROM community_posts p
         LEFT JOIN users u ON p.user_id = u.id
         WHERE p.id = ?`,
      )
      .get(params.id) as PostDetail | undefined;
  });

  const post = getPost();
  if (!post) return fail(404, "NOT_FOUND", "帖子不存在");

  return ok({
    id: post.id,
    userId: post.user_id,
    title: post.title,
    content: post.content,
    category: post.category,
    views: post.views,
    likesCount: post.likes_count,
    commentsCount: post.comments_count,
    isPinned: Number(post.is_pinned) === 1,
    isEssence: Number(post.is_essence) === 1,
    createdAt: post.created_at,
    updatedAt: post.updated_at,
    workImageUrl: post.work_image_url,
    workType: post.work_type,
    workData: post.work_data,
    workTextureUrl: post.work_texture_url,
    author: {
      username: post.username,
      displayName: post.display_name,
      avatarUrl: post.avatar_url,
    },
  });
}

/**
 * DELETE - 删除帖子
 *
 * 流程：
 * 1. 验证用户登录状态
 * 2. 校验帖子是否存在
 * 3. 权限校验：仅作者或管理员可删
 * 4. 使用事务删除帖子及其关联的评论和点赞记录
 */
export async function DELETE(
  _request: Request,
  { params }: { params: { id: string } },
) {
  // 验证登录状态
  const user = getCurrentUser();
  if (!user) return fail(401, "UNAUTHORIZED", "请先登录");

  const db = getDb();

  // 校验帖子是否存在
  const post = db
    .prepare("SELECT id, user_id FROM community_posts WHERE id = ?")
    .get(params.id) as { id: string; user_id: string } | undefined;
  if (!post) return fail(404, "NOT_FOUND", "帖子不存在");

  // 权限校验：仅作者或管理员可删
  if (post.user_id !== user.id && user.role !== "admin") {
    return fail(403, "FORBIDDEN", "无权删除此帖子");
  }

  // 使用事务删除帖子及其关联数据
  const deletePost = db.transaction(() => {
    db.prepare("DELETE FROM community_comment_likes WHERE comment_id IN (SELECT id FROM community_comments WHERE post_id = ?)").run(params.id);
    db.prepare("DELETE FROM community_comments WHERE post_id = ?").run(params.id);
    db.prepare("DELETE FROM community_post_likes WHERE post_id = ?").run(params.id);
    db.prepare("DELETE FROM community_posts WHERE id = ?").run(params.id);
  });
  deletePost();

  return ok({ message: "帖子已删除" });
}

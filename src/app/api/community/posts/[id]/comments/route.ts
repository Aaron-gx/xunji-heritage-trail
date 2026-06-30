/**
 * 帖子评论接口 - 评论列表查询与发表评论
 *
 * GET 功能说明：
 * - 获取帖子的所有评论（含作者信息）
 * - 按 created_at ASC 排序
 *
 * POST 功能说明：
 * - 已登录用户可发表评论
 * - 使用 Zod 校验 content（1-1000字）
 * - 支持嵌套回复（parentId）
 * - 评论发表后 posts.comments_count + 1
 *
 * 安全说明：
 * - POST 需要登录认证（getCurrentUser）
 */

import { randomUUID } from "node:crypto";
import { fail, ok } from "@/lib/api/response";
import { createCommentSchema } from "@/lib/api/schemas";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db/sqlite";

/** 禁用静态缓存 */
export const dynamic = "force-dynamic";

/** 评论类型（含作者信息） */
type CommentWithAuthor = {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  parent_id: string | null;
  created_at: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
};

/**
 * GET - 获取帖子的所有评论
 *
 * 路径参数：
 * - id: 帖子 ID
 *
 * 排序：按 created_at ASC
 */
export async function GET(
  _request: Request,
  { params }: { params: { id: string } },
) {
  const db = getDb();

  // 校验帖子是否存在
  const post = db
    .prepare("SELECT id FROM community_posts WHERE id = ?")
    .get(params.id) as { id: string } | undefined;
  if (!post) return fail(404, "NOT_FOUND", "帖子不存在");

  // 查询所有评论，关联用户信息，按时间正序排列
  const rows = db
    .prepare(
      `SELECT c.*, u.username, u.display_name, u.avatar_url
       FROM community_comments c
       LEFT JOIN users u ON c.user_id = u.id
       WHERE c.post_id = ?
       ORDER BY c.created_at ASC`,
    )
    .all(params.id) as CommentWithAuthor[];

  return ok({
    items: rows.map((r) => ({
      id: r.id,
      postId: r.post_id,
      userId: r.user_id,
      content: r.content,
      parentId: r.parent_id,
      createdAt: r.created_at,
      author: {
        username: r.username,
        displayName: r.display_name,
        avatarUrl: r.avatar_url,
      },
    })),
  });
}

/**
 * POST - 发表评论
 *
 * 流程：
 * 1. 验证用户登录状态
 * 2. 校验帖子是否存在
 * 3. 使用 Zod schema 校验请求体
 * 4. 插入 community_comments 表
 * 5. 更新 community_posts.comments_count + 1
 */
export async function POST(
  request: Request,
  { params }: { params: { id: string } },
) {
  // 验证登录状态
  const user = getCurrentUser();
  if (!user) return fail(401, "UNAUTHORIZED", "请先登录后再评论");

  const db = getDb();

  // 校验帖子是否存在
  const post = db
    .prepare("SELECT id FROM community_posts WHERE id = ?")
    .get(params.id) as { id: string } | undefined;
  if (!post) return fail(404, "NOT_FOUND", "帖子不存在");

  // 解析并校验请求体
  const body = await request.json().catch(() => null);
  const parsed = createCommentSchema.safeParse(body);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    return fail(400, "VALIDATION_ERROR", firstError.message, String(firstError.path[0]));
  }

  const data = parsed.data;
  const commentId = randomUUID();

  // 使用事务保证评论插入与计数更新的原子性
  const createComment = db.transaction(() => {
    db.prepare(
      `INSERT INTO community_comments (id, post_id, user_id, content, parent_id)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(commentId, params.id, user.id, data.content, data.parentId ?? null);

    db.prepare("UPDATE community_posts SET comments_count = comments_count + 1 WHERE id = ?").run(
      params.id,
    );
  });
  createComment();

  // 查询并返回新评论完整信息
  const comment = db
    .prepare(
      `SELECT c.*, u.username, u.display_name, u.avatar_url
       FROM community_comments c
       LEFT JOIN users u ON c.user_id = u.id
       WHERE c.id = ?`,
    )
    .get(commentId) as CommentWithAuthor;

  return ok({
    id: comment.id,
    postId: comment.post_id,
    userId: comment.user_id,
    content: comment.content,
    parentId: comment.parent_id,
    createdAt: comment.created_at,
    author: {
      username: comment.username,
      displayName: comment.display_name,
      avatarUrl: comment.avatar_url,
    },
    message: "评论发表成功",
  });
}

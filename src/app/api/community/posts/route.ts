/**
 * 社区帖子接口 - 帖子列表查询与发帖
 *
 * GET 功能说明：
 * - 分页查询帖子列表，支持多种排序与搜索
 * - 排序：newest（默认，按 created_at DESC）、hot（热度，views+likes*2+comments*3）、essence（精华帖）
 * - 搜索：在 title 和 content 中模糊搜索
 * - 置顶帖（is_pinned=1）始终排在最前
 * - 关联用户信息（username, display_name, avatar_url）
 * - 返回社区统计数据（总帖子、总成员、今日新帖、分类计数）与热门话题
 *
 * POST 功能说明：
 * - 已登录用户可发帖
 * - 使用 Zod 校验 title（1-100字）、content（1-5000字）、category（默认"讨论"）
 *
 * 安全说明：
 * - POST 需要登录认证（getCurrentUser）
 */

import { randomUUID } from "node:crypto";
import { fail, ok } from "@/lib/api/response";
import { createPostSchema } from "@/lib/api/schemas";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db/sqlite";

/** 禁用静态缓存，帖子数据需要实时反映数据库状态 */
export const dynamic = "force-dynamic";

/** 帖子列表项类型（含作者信息） */
type PostWithAuthor = {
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

/** 合法的排序方式 */
type SortMode = "newest" | "hot" | "essence";

/** 社区统计数据 */
type CommunityStats = {
  totalPosts: number;
  totalMembers: number;
  todayPosts: number;
  categoryCounts: Record<string, number>;
};

/** 热门话题条目 */
type HotTopic = {
  id: string;
  title: string;
  views: number;
};

/**
 * GET - 分页查询帖子列表
 *
 * 查询参数：
 * - page: 页码（从 1 开始，默认 1）
 * - pageSize: 每页数量（默认 10，上限 50）
 * - category: 可选分类筛选
 * - sort: 排序方式（newest/hot/essence，默认 newest）
 * - search: 关键词搜索（在 title 和 content 中模糊匹配）
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  const pageSize = Math.min(Math.max(1, Number(searchParams.get("pageSize") ?? 10)), 50);
  const category = searchParams.get("category");
  const sortParam = String(searchParams.get("sort") ?? "newest") as SortMode;
  const sort: SortMode = ["newest", "hot", "essence"].includes(sortParam) ? sortParam : "newest";
  const search = searchParams.get("search")?.trim() ?? "";

  const db = getDb();

  // 动态构建 WHERE 子句
  const where: string[] = [];
  const params: (string | number)[] = [];

  if (category && category.trim()) {
    where.push("p.category = ?");
    params.push(category.trim());
  }

  if (search) {
    where.push("(p.title LIKE ? OR p.content LIKE ?)");
    const kw = `%${search}%`;
    params.push(kw, kw);
  }

  // 精华排序仅展示精华帖
  if (sort === "essence") {
    where.push("p.is_essence = 1");
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

  // 根据排序方式构建 ORDER BY（置顶帖始终最前）
  let orderBy: string;
  if (sort === "hot") {
    orderBy = "p.is_pinned DESC, (p.views + p.likes_count * 2 + p.comments_count * 3) DESC, p.created_at DESC";
  } else {
    // newest 与 essence 均按时间倒序
    orderBy = "p.is_pinned DESC, p.created_at DESC";
  }

  // 查询总数
  const countRow = db
    .prepare(`SELECT COUNT(*) as count FROM community_posts p ${whereClause}`)
    .get(...params) as { count: number };
  const total = countRow.count;

  // 分页查询帖子列表，关联用户信息
  const offset = (page - 1) * pageSize;
  const rows = db
    .prepare(
      `SELECT p.*, u.username, u.display_name, u.avatar_url
       FROM community_posts p
       LEFT JOIN users u ON p.user_id = u.id
       ${whereClause}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
    )
    .all(...params, pageSize, offset) as PostWithAuthor[];

  // 社区统计数据（全局，不受筛选影响）
  const totalPosts = (db.prepare("SELECT COUNT(*) as count FROM community_posts").get() as { count: number }).count;
  const totalMembers = (db.prepare("SELECT COUNT(*) as count FROM users").get() as { count: number }).count;
  const todayPosts = (
    db.prepare("SELECT COUNT(*) as count FROM community_posts WHERE date(created_at) = date('now')").get() as { count: number }
  ).count;

  // 各分类帖子计数
  const categoryRows = db
    .prepare("SELECT category, COUNT(*) as count FROM community_posts GROUP BY category")
    .all() as Array<{ category: string; count: number }>;
  const categoryCounts: Record<string, number> = { "": totalPosts };
  for (const row of categoryRows) {
    categoryCounts[row.category] = row.count;
  }

  const stats: CommunityStats = { totalPosts, totalMembers, todayPosts, categoryCounts };

  // 热门话题：浏览量最高的 5 篇
  const hotTopics = db
    .prepare("SELECT id, title, views FROM community_posts ORDER BY views DESC LIMIT 5")
    .all() as HotTopic[];

  return ok({
    items: rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      title: r.title,
      content: r.content,
      category: r.category,
      views: r.views,
      likesCount: r.likes_count,
      commentsCount: r.comments_count,
      isPinned: Number(r.is_pinned) === 1,
      isEssence: Number(r.is_essence) === 1,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      workImageUrl: r.work_image_url,
      workType: r.work_type,
      workData: r.work_data,
      workTextureUrl: r.work_texture_url,
      author: {
        username: r.username,
        displayName: r.display_name,
        avatarUrl: r.avatar_url,
      },
    })),
    total,
    page,
    pageSize,
    hasMore: offset + rows.length < total,
    stats,
    hotTopics,
  });
}

/**
 * POST - 创建新帖子
 *
 * 流程：
 * 1. 验证用户登录状态
 * 2. 使用 Zod schema 校验请求体
 * 3. 插入 community_posts 表
 * 4. 返回新帖子信息
 */
export async function POST(request: Request) {
  // 验证登录状态
  const user = getCurrentUser();
  if (!user) return fail(401, "UNAUTHORIZED", "请先登录后再发帖");

  // 解析并校验请求体
  const body = await request.json().catch(() => null);
  const parsed = createPostSchema.safeParse(body);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    return fail(400, "VALIDATION_ERROR", firstError.message, String(firstError.path[0]));
  }

  const data = parsed.data;
  const db = getDb();
  const postId = randomUUID();

  // 插入帖子记录（含可选的工坊作品图片和 3D 预览参数）
  db.prepare(
    `INSERT INTO community_posts (id, user_id, title, content, category, work_image_url, work_type, work_data, work_texture_url)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(postId, user.id, data.title, data.content, data.category, data.work_image_url ?? null, data.work_type ?? null, data.work_data ?? null, data.work_texture_url ?? null);

  // 查询并返回新帖子完整信息
  const post = db
    .prepare(
      `SELECT p.*, u.username, u.display_name, u.avatar_url
       FROM community_posts p
       LEFT JOIN users u ON p.user_id = u.id
       WHERE p.id = ?`,
    )
    .get(postId) as PostWithAuthor;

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
    message: "帖子发布成功",
  });
}

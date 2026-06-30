/**
 * 工坊作品画廊接口 - 作品列表查询与上传
 *
 * GET 功能说明：
 * - 分页查询作品列表，按创建时间倒序排列
 * - 支持按作品类型（qishan=漆扇 / umbrella=油纸伞）筛选
 * - 返回分页元数据（total、page、hasMore），便于前端实现"加载更多"
 *
 * POST 功能说明：
 * - 已登录用户可上传自己的工坊作品
 * - 使用 Zod 校验标题、作品类型和图片数据（base64 Data URL）
 * - 图片数据上限 1.5MB，防止数据库膨胀
 * - 插入 workshop_works 表后返回作品详情
 *
 * 安全说明：
 * - POST 需要登录认证（getCurrentUser）
 * - 图片以 Data URL 形式存储，避免文件系统依赖
 */

import { z } from "zod";
import { fail, ok } from "@/lib/api/response";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db/sqlite";

/** 禁用静态缓存，画廊数据需要实时反映数据库状态 */
export const dynamic = "force-dynamic";

/** 作品类型枚举：qishan=漆扇，umbrella=油纸伞 */
type WorkType = "qishan" | "umbrella";

/** 作品记录类型（数据库行映射） */
type WorkshopWork = {
  id: number;
  user_id: string;
  work_type: WorkType;
  title: string;
  image_data_url: string;
  author_name: string;
  likes_count: number;
  created_at: string;
};

/**
 * 上传作品请求校验 Schema
 * - title: 1-50 字符
 * - work_type: 仅允许 qishan / umbrella
 * - image_data_url: base64 图片数据，上限 1.5MB
 */
const uploadWorkSchema = z.object({
  title: z.string().trim().min(1, "请输入作品标题").max(50, "标题最多 50 个字符"),
  work_type: z.enum(["qishan", "umbrella"]),
  image_data_url: z.string().max(1500000, "图片数据过大"),
});

/**
 * GET - 分页查询作品列表
 *
 * 查询参数：
 * - page: 页码（从 1 开始，默认 1）
 * - limit: 每页数量（默认 12，上限 60）
 * - work_type: 可选筛选类型（qishan / umbrella）
 *
 * 返回格式：
 * ```json
 * { "items": [...], "total": 100, "page": 1, "hasMore": true }
 * ```
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  // 页码从 1 开始，限制最小为 1
  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  // 每页数量上限 60，防止一次返回过多数据
  const limit = Math.min(Math.max(1, Number(searchParams.get("limit") ?? 12)), 60);
  const workType = searchParams.get("work_type");

  const db = getDb();

  // 动态构建 WHERE 子句，支持按作品类型筛选
  const where: string[] = [];
  const params: (string | number)[] = [];

  if (workType === "qishan" || workType === "umbrella") {
    where.push("work_type = ?");
    params.push(workType);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

  // 查询总数（用于分页判断）
  const countRow = db
    .prepare(`SELECT COUNT(*) as count FROM workshop_works ${whereClause}`)
    .get(...params) as { count: number };
  const total = countRow.count;

  // 分页查询作品列表，按创建时间倒序
  const offset = (page - 1) * limit;
  const rows = db
    .prepare(
      `SELECT * FROM workshop_works ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    )
    .all(...params, limit, offset) as WorkshopWork[];

  return ok({
    items: rows,
    total,
    page,
    hasMore: offset + rows.length < total,
  });
}

/**
 * POST - 上传工坊作品
 *
 * 流程：
 * 1. 验证用户登录状态
 * 2. 使用 Zod schema 校验请求体
 * 3. 插入 workshop_works 表
 * 4. 返回上传成功的作品信息
 */
export async function POST(request: Request) {
  // 验证登录状态
  const user = getCurrentUser();
  if (!user) return fail(401, "UNAUTHORIZED", "请先登录后再发布作品");

  // 解析并校验请求体
  const body = await request.json().catch(() => null);
  const parsed = uploadWorkSchema.safeParse(body);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    return fail(400, "VALIDATION_ERROR", firstError.message, String(firstError.path[0]));
  }

  const data = parsed.data;
  const db = getDb();

  // 插入作品记录，作者名称使用当前用户的显示名
  const result = db
    .prepare(
      `INSERT INTO workshop_works (user_id, work_type, title, image_data_url, author_name)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(user.id, data.work_type, data.title, data.image_data_url, user.displayName);

  // 查询并返回新插入的作品完整信息
  const work = db
    .prepare("SELECT * FROM workshop_works WHERE id = ?")
    .get(result.lastInsertRowid) as WorkshopWork;

  return ok({
    id: work.id,
    work_type: work.work_type,
    title: work.title,
    image_data_url: work.image_data_url,
    author_name: work.author_name,
    likes_count: work.likes_count,
    created_at: work.created_at,
    message: "作品已发布到画廊",
  });
}

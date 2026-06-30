/**
 * 管理员用户管理接口 - 用户列表查询与信息修改
 *
 * 功能说明：
 * - GET：获取所有用户列表，按角色（管理员优先）和注册时间排序
 * - PATCH：管理员修改指定用户的显示名称和密码
 * - 所有操作均需管理员权限校验（requireAdmin 中间件）
 * - 修改密码时同步更新密码哈希值
 *
 * 安全说明：
 * - 仅暴露 display_name 等安全字段，不返回密码哈希
 * - 角色检查在服务端强制执行，前端无法绕过
 */
import { fail, ok } from "@/lib/api/response";
import { ensurePresetUsers, getCurrentUser } from "@/lib/auth";
import { hashPasswordSync } from "@/lib/crypto";
import { getDb } from "@/lib/db/sqlite";
import { adminCreateUserSchema, adminUpdateUserSchema } from "@/lib/api/schemas";
import { randomUUID } from "node:crypto";

/** 禁用静态缓存，管理操作必须实时执行 */
export const dynamic = "force-dynamic";

/** 用户表行类型定义 - 与 SQLite 表结构一一对应 */
type UserRow = {
  id: string;          // 用户唯一标识
  username: string;    // 登录用户名（唯一）
  display_name: string; // 用户显示名称
  role: string;        // 用户角色：'admin' 或 'user'
  total_score: number;  // 累计总分
  questions_answered: number; // 已答题数量
  questions_created: number;  // 已创建题目数量
};

/**
 * 管理员权限校验中间件
 * 返回 { error } 表示校验失败（直接返回错误响应），返回 { user } 表示通过
 * 使用对象包装而非 throw，避免在 Next.js Route Handler 中使用 try-catch 的冗余代码
 */
function requireAdmin() {
  ensurePresetUsers();
  const user = getCurrentUser();
  if (!user) return { error: fail(401, "UNAUTHORIZED", "请先登录") };
  // 只有 admin 角色才能执行管理操作
  if (user.role !== "admin") return { error: fail(403, "FORBIDDEN", "只有管理员可以管理用户") };
  return { user };
}

/** 将数据库行对象转换为前端友好的驼峰命名格式，并确保数值类型正确 */
function mapUser(row: UserRow) {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    totalScore: Number(row.total_score ?? 0),
    questionsAnswered: Number(row.questions_answered ?? 0),
    questionsCreated: Number(row.questions_created ?? 0),
  };
}

/**
 * GET - 获取用户列表
 * 排序规则：管理员排在最前面，同角色按注册时间升序（先注册的排前面）
 */
export async function GET() {
  const auth = requireAdmin();
  if (auth.error) return auth.error;

  const users = getDb()
    .prepare(`
      SELECT id, username, display_name, role, total_score, questions_answered, questions_created
      FROM users
      ORDER BY CASE role WHEN 'admin' THEN 0 ELSE 1 END, created_at ASC
    `)
    .all()
    .map((row) => mapUser(row as UserRow));

  return ok({ users });
}

/**
 * PATCH - 修改用户信息
 * 支持修改：显示名称（必填）、密码（可选，不传则不修改）
 * 密码修改时会同步更新密码哈希值，使用同步哈希函数因为管理操作并发量低
 */
export async function PATCH(request: Request) {
  const auth = requireAdmin();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = adminUpdateUserSchema.safeParse(body);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    return fail(400, "VALIDATION_ERROR", firstError.message, String(firstError.path[0]));
  }

  const { id, displayName, password } = parsed.data;
  const db = getDb();
  // 先检查目标用户是否存在，避免更新不存在的记录
  const existing = db.prepare("SELECT id FROM users WHERE id = ?").get(id);
  if (!existing) return fail(404, "NOT_FOUND", "用户不存在");

  if (password && password.trim() !== "") {
    // 密码非空时更新密码哈希
    const hash = hashPasswordSync(password.trim());
    db.prepare("UPDATE users SET display_name = ?, password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(displayName, hash, id);
  } else {
    // 未传密码时仅更新显示名称
    db.prepare("UPDATE users SET display_name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(displayName, id);
  }

  // 返回更新后的用户信息（确保前端展示最新数据）
  const row = db
    .prepare("SELECT id, username, display_name, role, total_score, questions_answered, questions_created FROM users WHERE id = ?")
    .get(id) as UserRow;

  return ok({ user: mapUser(row) });
}

/**
 * POST - 管理员创建新用户
 * 支持指定用户名、显示名、密码、角色
 */
export async function POST(request: Request) {
  const auth = requireAdmin();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = adminCreateUserSchema.safeParse(body);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    return fail(400, "VALIDATION_ERROR", firstError.message, String(firstError.path[0]));
  }

  const { username, password, displayName, role } = parsed.data;
  const db = getDb();

  // 检查用户名唯一性
  const existing = db.prepare("SELECT id FROM users WHERE username = ?").get(username);
  if (existing) {
    return fail(409, "USERNAME_TAKEN", "用户名已被占用");
  }

  // 创建用户
  const userId = randomUUID();
  const passwordHash = hashPasswordSync(password);
  const avatarUrl = "/avatar.svg";
  db.prepare(
    `INSERT INTO users (id, username, display_name, role, password_hash, avatar_url)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(userId, username, displayName, role, passwordHash, avatarUrl);

  // 返回新用户信息
  const row = db
    .prepare("SELECT id, username, display_name, role, total_score, questions_answered, questions_created FROM users WHERE id = ?")
    .get(userId) as UserRow;

  return ok({ user: mapUser(row) });
}

/**
 * DELETE - 删除指定用户
 *
 * 安全限制：
 * - 不能删除自己（通过当前 session 用户判断）
 * - 不能删除 admin 角色的用户
 *
 * 关联数据清理（事务内执行，保证原子性）：
 * - answers：删除该用户的答题记录
 * - province_progress：删除该用户的省份进度
 * - workshop_likes / workshop_works：删除该用户的工坊点赞与作品
 * - creator_rewards：删除该用户的创作者奖励记录
 * - questions：将该用户创建的题目 creator_id 置空（保留题目，避免影响其他用户答题记录）
 * - rooms：删除该用户作为房主创建的房间
 * - users：最后删除用户本体
 */
export async function DELETE(request: Request) {
  const auth = requireAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return fail(400, "VALIDATION_ERROR", "缺少用户 ID 参数");

  const db = getDb();

  // 不能删除自己
  if (auth.user.id === id) {
    return fail(400, "CANNOT_DELETE_SELF", "不能删除当前登录的管理员账号");
  }

  // 检查目标用户是否存在
  const target = db.prepare("SELECT id, role FROM users WHERE id = ?").get(id) as
    | { id: string; role: string }
    | undefined;
  if (!target) return fail(404, "NOT_FOUND", "用户不存在");

  // 不能删除 admin 角色的用户
  if (target.role === "admin") {
    return fail(400, "CANNOT_DELETE_ADMIN", "不能删除管理员账号");
  }

  // 使用事务删除用户及其所有关联数据，确保原子性
  const deleteUserAndRelated = db.transaction(() => {
    db.prepare("DELETE FROM answers WHERE user_id = ?").run(id);
    db.prepare("DELETE FROM province_progress WHERE user_id = ?").run(id);
    db.prepare("DELETE FROM workshop_likes WHERE user_id = ?").run(id);
    db.prepare("DELETE FROM workshop_works WHERE user_id = ?").run(id);
    db.prepare("DELETE FROM creator_rewards WHERE creator_id = ?").run(id);
    // 解除题目创建者关联（保留题目本身，避免影响其他用户的答题记录）
    db.prepare("UPDATE questions SET creator_id = NULL WHERE creator_id = ?").run(id);
    // 删除该用户作为房主创建的房间
    db.prepare("DELETE FROM rooms WHERE host_id = ?").run(id);
    // 最后删除用户本体
    db.prepare("DELETE FROM users WHERE id = ?").run(id);
  });
  deleteUserAndRelated();

  return ok({ id });
}

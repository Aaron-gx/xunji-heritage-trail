/**
 * 认证核心模块
 *
 * 负责用户认证的完整流程：
 * - 预设账号管理：为演示环境提供学生、教师、管理员三种角色的默认账号
 * - 密码安全：使用 bcrypt 对密码进行哈希处理，支持从明文密码的自动迁移
 * - 会话管理：基于 JWT 的会话签发和验证，通过 Cookie 维持登录状态
 * - 用户 CRUD：提供用户查询和数据转换功能
 *
 * 设计说明：
 * 1. 预设账号仅在进程启动时初始化一次（通过 presetUsersEnsured 标志位控制）
 * 2. 支持平滑迁移：旧的明文密码在登录时自动转换为 bcrypt 哈希
 * 3. Cookie 使用 HttpOnly + Secure 标记，防止 XSS 攻击
 */

import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { hashPasswordSync, verifyPasswordSync, signSession, verifySession } from "@/lib/crypto";
import { getDb } from "@/lib/db/sqlite";

/** Cookie 名称常量，用于存储用户会话标识 */
const COOKIE = "xunji_user_id";

/**
 * 预设账号类型定义
 * 用于定义演示环境中的默认用户账号结构
 */
type PresetAccount = {
  /** 用户唯一标识符 */
  id: string;
  /** 登录用户名 */
  username: string;
  /** 显示名称（中文名） */
  displayName: string;
  /** 电子邮件地址 */
  email: string;
  /** 用户角色：student=学生, admin=管理员, teacher=教师 */
  role: "student" | "admin" | "teacher";
  /** 明文密码（仅用于种子数据初始化，登录后会自动转换为 bcrypt 哈希） */
  password: string;
};

/**
 * 预设账号列表
 * 提供三种角色的演示账号，用于快速体验系统功能
 * 设计说明：使用固定 ID 确保在不同环境中的一致性，便于调试和演示
 */
const presetAccounts: PresetAccount[] = [
  {
    id: "demo-user",
    username: "demo",
    displayName: "寻迹体验者",
    email: "demo@xunji.local",
    role: "student",
    password: "student123",
  },
  {
    id: "teacher-chen",
    username: "teacher",
    displayName: "陈老师",
    email: "teacher@xunji.local",
    role: "teacher",
    password: "teacher123",
  },
  {
    id: "admin-user",
    username: "admin",
    displayName: "系统管理员",
    email: "admin@xunji.local",
    role: "admin",
    password: "admin123",
  },
];

/** 导出 Cookie 名称常量，供其他模块使用 */
export const AUTH_COOKIE = COOKIE;

/** 标记预设用户是否已初始化，确保每个进程只执行一次 */
let presetUsersEnsured = false;

/**
 * 确保预设用户存在于数据库中
 *
 * 功能说明：
 * - 在应用启动时调用，将预设账号插入数据库
 * - 使用 INSERT OR IGNORE 避免重复插入
 * - 根据用户角色自动分配对应的头像
 * - 同时存储明文密码和 bcrypt 哈希，支持平滑迁移
 *
 * 设计说明：
 * 通过进程级标志位确保只执行一次，避免在热重载时重复插入
 */
export function ensurePresetUsers() {
  if (presetUsersEnsured) return;

  const db = getDb();
  const insert = db.prepare(
    `INSERT OR IGNORE INTO users (id, username, display_name, avatar_url, email, role, password, password_hash)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  // 补充密码：seedIfNeeded 可能已创建 demo 用户但未设置密码，INSERT OR IGNORE 会跳过
  // 此 UPDATE 确保预设账号始终有可用密码
  const ensurePassword = db.prepare(
    "UPDATE users SET password = ?, password_hash = ? WHERE id = ? AND (password IS NULL OR password = '' OR password_hash IS NULL)",
  );
  for (const preset of presetAccounts) {
    // 根据角色分配不同的默认头像
    const avatarUrl =
      preset.role === "admin"
        ? "/avatar.svg"
        : preset.role === "teacher"
          ? "/avatar-teacher.svg"
          : "/avatar-student.svg";
    // 同时存储明文密码（用于兼容）和 bcrypt 哈希（用于安全验证）
    const hash = hashPasswordSync(preset.password);
    insert.run(preset.id, preset.username, preset.displayName, avatarUrl, preset.email, preset.role, preset.password, hash);
    ensurePassword.run(preset.password, hash, preset.id);
  }

  presetUsersEnsured = true;
}

/**
 * 获取当前登录用户
 *
 * 功能说明：
 * - 从 Cookie 中读取会话令牌
 * - 验证令牌有效性并提取用户 ID
 * - 返回完整的用户信息
 *
 * 返回值：
 * - 如果用户已登录，返回用户对象
 * - 如果未登录或会话无效，返回 null
 */
export function getCurrentUser() {
  const cookieStore = cookies();
  const token = cookieStore.get(COOKIE)?.value;
  if (!token) return null;

  // 验证 JWT 令牌，提取用户 ID
  const userId = verifySession(token);
  if (!userId) return null;

  return getUserById(userId);
}

/**
 * 根据用户 ID 获取用户信息
 *
 * @param userId - 用户唯一标识符
 * @returns 返回用户对象，如果用户不存在则返回 null
 *
 * 设计说明：
 * - 使用 SQL 别名将 snake_case 转换为 camelCase，保持前端代码风格一致
 * - 对可选字段提供默认值，避免空值导致的运行时错误
 */
export function getUserById(userId: string) {
  const row = getDb()
    .prepare(
      "SELECT id, username, display_name AS displayName, avatar_url AS avatarUrl, email, role, total_score AS totalScore, questions_answered AS questionsAnswered, questions_created AS questionsCreated, creator_level AS creatorLevel FROM users WHERE id = ?",
    )
    .get(userId) as Record<string, unknown> | undefined;

  if (!row) return null;

  // 转换数据库记录为 TypeScript 对象，确保类型安全
  return {
    id: String(row.id),
    username: String(row.username),
    displayName: String(row.displayName),
    avatarUrl: row.avatarUrl ? String(row.avatarUrl) : null,
    email: row.email ? String(row.email) : null,
    role: String(row.role ?? "student"),
    totalScore: Number(row.totalScore ?? 0),
    questionsAnswered: Number(row.questionsAnswered ?? 0),
    questionsCreated: Number(row.questionsCreated ?? 0),
    creatorLevel: Number(row.creatorLevel ?? 0),
  };
}

/**
 * 验证预设账号登录
 *
 * @param username - 用户名（不区分大小写）
 * @param password - 密码
 * @returns 验证成功返回账号对象，失败返回 null
 *
 * 设计说明：
 * - 支持从明文密码到 bcrypt 哈希的平滑迁移
 * - 优先使用 bcrypt 哈希验证，如果没有则使用明文密码验证并自动迁移
 * - 这种设计确保了旧数据的安全性升级，同时不影响现有用户体验
 */
export function verifyPresetLogin(username: string, password: string) {
  const db = getDb();
  // 不区分大小写查找预设账号
  const account = presetAccounts.find(
    (preset) => preset.username.toLowerCase() === username.toLowerCase(),
  );

  if (!account) return null;

  const row = db.prepare("SELECT id, password_hash FROM users WHERE id = ?").get(account.id) as
    | { id: string; password_hash: string | null }
    | undefined;

  if (!row) return null;

  // 优先使用 bcrypt 哈希验证
  if (row.password_hash) {
    if (!verifyPasswordSync(password, row.password_hash)) return null;
  } else {
    // 兼容旧版明文密码：验证并自动迁移到 bcrypt
    const legacyRow = db.prepare("SELECT password FROM users WHERE id = ?").get(account.id) as { password: string } | undefined;
    if (!legacyRow || legacyRow.password !== password) return null;
    // 自动迁移到 bcrypt 哈希，提升安全性
    const hash = hashPasswordSync(password);
    db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hash, account.id);
  }

  return account;
}

/**
 * 验证普通用户登录
 *
 * @param username - 用户名
 * @param password - 密码
 * @returns 验证成功返回完整用户对象，失败返回 null
 *
 * 设计说明：
 * - 与 verifyPresetLogin 类似，支持明文密码到 bcrypt 的自动迁移
 * - 返回完整的用户对象而非仅账号信息，便于后续业务逻辑使用
 */
export function verifyUserLogin(username: string, password: string) {
  const db = getDb();
  const row = db.prepare("SELECT id, password_hash, password FROM users WHERE username = ?").get(username) as
    | { id: string; password_hash: string | null; password: string | null }
    | undefined;

  if (!row) return null;

  // 优先使用 bcrypt 哈希验证
  if (row.password_hash) {
    if (!verifyPasswordSync(password, row.password_hash)) return null;
  } else if (row.password) {
    // 兼容旧版明文密码
    if (row.password !== password) return null;
    // 自动迁移到 bcrypt 哈希
    const hash = hashPasswordSync(password);
    db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hash, row.id);
  } else {
    // 没有任何密码记录，拒绝登录
    return null;
  }

  // 返回完整的用户对象，包含所有用户信息
  return getUserById(row.id);
}

/**
 * 创建会话 Cookie
 *
 * @param userId - 用户 ID
 * @returns 返回签名后的 JWT 令牌字符串
 *
 * 设计说明：
 * - 将用户 ID 签入 JWT 令牌，用于后续会话验证
 * - 令牌有效期为 7 天，由 crypto 模块控制
 */
export async function createSessionCookie(userId: string): Promise<string> {
  return signSession(userId);
}

/**
 * 生成唯一标识符
 *
 * @returns 返回 UUID v4 格式的字符串
 *
 * 设计说明：
 * - 使用 crypto 模块的 randomUUID 生成符合 RFC 4122 的 UUID
 * - 用于数据库记录的主键生成，确保全局唯一性
 */
export function generateId() {
  return randomUUID();
}

/**
 * 将用户对象转换为房间玩家对象
 *
 * @param user - 用户基本信息
 * @returns 返回房间玩家格式的对象
 *
 * 设计说明：
 * - 将用户信息映射为游戏房间所需的玩家格式
 * - 默认设置 isHost 为 false，score 为 0
 * - 提供默认头像，确保玩家卡片显示完整
 */
export function roomPlayerFor(user: { id: string; displayName: string; avatarUrl?: string | null }) {
  return {
    id: user.id,
    name: user.displayName,
    avatarUrl: user.avatarUrl ?? "/avatar.svg",
    isHost: false,
    score: 0,
  };
}

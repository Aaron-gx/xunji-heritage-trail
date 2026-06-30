/**
 * 加密工具模块
 *
 * 提供密码哈希和 JWT 会话管理的核心加密功能：
 * - 密码哈希：使用 bcrypt 算法进行密码的单向哈希，盐值轮数为 12
 * - JWT 签发：使用 HMAC-SHA256 签名算法创建会话令牌
 * - JWT 验证：支持同步和异步两种验证方式
 *
 * 安全设计：
 * 1. 生产环境强制要求设置 SESSION_SECRET 环境变量
 * 2. 开发环境使用硬编码密钥并输出警告
 * 3. 同步验证使用 timing-safe 比较防止时序攻击
 */

import bcryptjs from "bcryptjs";
import crypto from "node:crypto";
import { SignJWT, jwtVerify } from "jose";

/** bcrypt 盐值轮数，12 轮在安全性和性能之间取得平衡 */
const SALT_ROUNDS = 12;

/**
 * 获取 JWT 签名密钥
 *
 * 优先级：环境变量 SESSION_SECRET > 开发环境默认密钥
 *
 * 设计说明：
 * - 生产环境必须设置环境变量，否则抛出错误
 * - 开发环境使用固定密钥并输出警告，便于本地调试
 * - 返回 Uint8Array 格式，供 jose 库直接使用
 */
function getSecret(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SESSION_SECRET environment variable must be set in production");
    }
    console.warn("[DEV] Using default session secret — set SESSION_SECRET in .env for production");
    return new TextEncoder().encode("xunji-dev-secret-only");
  }
  return new TextEncoder().encode(secret);
}

// ── 密码哈希函数 ──────────────────────────────────────────────

/**
 * 同步哈希密码
 *
 * @param plain - 明文密码
 * @returns 返回 bcrypt 哈希字符串
 *
 * 设计说明：
 * - 使用同步版本，适用于数据库初始化和种子数据插入
 * - 12 轮盐值提供足够的安全性，同时保持合理的计算时间
 */
export function hashPasswordSync(plain: string): string {
  return bcryptjs.hashSync(plain, SALT_ROUNDS);
}

/**
 * 异步哈希密码
 *
 * @param plain - 明文密码
 * @returns 返回 Promise，解析为 bcrypt 哈希字符串
 *
 * 设计说明：
 * - 使用异步版本，适用于请求处理流程，避免阻塞事件循环
 */
export async function hashPassword(plain: string): Promise<string> {
  return bcryptjs.hash(plain, SALT_ROUNDS);
}

/**
 * 同步验证密码
 *
 * @param plain - 明文密码
 * @param hash - 存储的 bcrypt 哈希值
 * @returns 如果密码匹配返回 true，否则返回 false
 */
export function verifyPasswordSync(plain: string, hash: string): boolean {
  return bcryptjs.compareSync(plain, hash);
}

/**
 * 异步验证密码
 *
 * @param plain - 明文密码
 * @param hash - 存储的 bcrypt 哈希值
 * @returns 返回 Promise，解析为验证结果
 */
export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcryptjs.compare(plain, hash);
}

// ── JWT 会话管理 ──────────────────────────────────────────────

/**
 * 签发 JWT 会话令牌
 *
 * @param userId - 用户 ID，作为 JWT 的 subject 字段
 * @returns 返回签名后的 JWT 令牌字符串
 *
 * 设计说明：
 * - 使用 HS256（HMAC-SHA256）签名算法
 * - 令牌有效期为 7 天
 * - 包含签发时间（iat）用于审计
 */
export async function signSession(userId: string): Promise<string> {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("7d")
    .setIssuedAt()
    .sign(getSecret());
}

/**
 * 同步验证 JWT 会话令牌
 *
 * @param token - JWT 令牌字符串
 * @returns 验证成功返回用户 ID，失败返回 null
 *
 * 设计说明：
 * - 使用同步验证，适用于高频请求场景
 * - 手动实现 HMAC 验证，使用 timing-safe 比较防止时序攻击
 * - 时序攻击：攻击者通过比较响应时间差异推断签名信息
 */
export function verifySession(token: string): string | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    // 手动验证 HMAC 签名（同步版本）
    const secret = getSecret();
    const hmac = crypto.createHmac("sha256", Buffer.from(secret));
    hmac.update(`${parts[0]}.${parts[1]}`);
    const expected = hmac.digest("base64url");

    // 使用 timing-safe 比较防止时序攻击
    if (expected.length !== parts[2].length) return null;
    if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parts[2]))) return null;

    // 解码并验证载荷
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString());

    // 检查过期时间
    if (payload.exp && payload.exp * 1000 < Date.now()) return null;

    return payload.sub ?? null;
  } catch {
    return null;
  }
}

/**
 * 异步验证 JWT 会话令牌
 *
 * @param token - JWT 令牌字符串
 * @returns 验证成功返回用户 ID，失败返回 null
 *
 * 设计说明：
 * - 使用 jose 库的官方验证方法，更安全可靠
 * - 适用于敏感操作（如支付、数据修改等）
 * - 自动处理所有 JWT 验证逻辑
 */
export async function verifySessionAsync(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    return payload.sub ?? null;
  } catch {
    return null;
  }
}

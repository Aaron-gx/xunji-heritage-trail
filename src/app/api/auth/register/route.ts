/**
 * 用户注册接口
 *
 * 功能说明：
 * - 检查注册开关，关闭时拒绝注册
 * - 基于 IP 的速率限制（同 IP 每 15 分钟最多 5 次）
 * - 用户名唯一性检查
 * - bcrypt 哈希密码后写入数据库
 * - 注册成功后自动签发 JWT Cookie
 *
 * 请求体：{ username, password, displayName }
 * 响应：成功返回用户信息并设置认证 Cookie
 */

import { NextResponse } from "next/server";
import { AUTH_COOKIE, createSessionCookie } from "@/lib/auth";
import { hashPasswordSync } from "@/lib/crypto";
import { getDb } from "@/lib/db/sqlite";
import { isRegistrationEnabled } from "@/lib/settings";
import { registerSchema } from "@/lib/api/schemas";
import { checkRateLimit } from "@/lib/rate-limit";
import { randomUUID } from "node:crypto";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  // 检查注册开关
  if (!isRegistrationEnabled()) {
    return NextResponse.json(
      { code: 403, error: { type: "REGISTRATION_DISABLED", message: "注册功能已关闭，请联系管理员" } },
      { status: 403 },
    );
  }

  // 速率限制：同 IP 每 15 分钟最多 5 次
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!checkRateLimit(`register:${ip}`, 5, 15 * 60 * 1000)) {
    return NextResponse.json(
      { code: 429, error: { type: "RATE_LIMITED", message: "注册尝试过多，请 15 分钟后重试" } },
      { status: 429 },
    );
  }

  // 输入校验
  const body = await request.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    return NextResponse.json(
      { code: 400, error: { type: "VALIDATION_ERROR", message: firstError.message, field: firstError.path.join(".") } },
      { status: 400 },
    );
  }

  const { username, password, displayName } = parsed.data;
  const db = getDb();

  // 检查用户名唯一性
  const existing = db.prepare("SELECT id FROM users WHERE username = ?").get(username);
  if (existing) {
    return NextResponse.json(
      { code: 409, error: { type: "USERNAME_TAKEN", message: "用户名已被占用" } },
      { status: 409 },
    );
  }

  // 创建用户
  const userId = randomUUID();
  const passwordHash = hashPasswordSync(password);
  db.prepare(
    `INSERT INTO users (id, username, display_name, role, password_hash, avatar_url)
     VALUES (?, ?, ?, 'student', ?, '/avatar.svg')`
  ).run(userId, username, displayName, passwordHash);

  // 签发 JWT Cookie
  const token = await createSessionCookie(userId);
  const response = NextResponse.json({
    code: 200,
    data: { id: userId, username, displayName, role: "student" },
  });
  response.cookies.set(AUTH_COOKIE, token, {
    httpOnly: true,
    secure: false,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}

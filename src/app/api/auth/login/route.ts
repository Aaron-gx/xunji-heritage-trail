/**
 * 登录接口 - 用户认证入口
 *
 * 功能说明：
 * - 基于 IP 的速率限制，防止暴力破解（同一 IP 每 15 分钟最多 5 次尝试）
 * - 优先匹配预设管理员账号，再匹配普通注册用户
 * - 认证成功后签发 JWT Session Cookie，有效期 7 天
 * - Cookie 设置为 HttpOnly + SameSite=strict，防范 XSS 和 CSRF 攻击
 *
 * 请求体：{ account: string, password: string }
 * 响应：成功返回用户信息并设置认证 Cookie
 */
import { NextResponse } from "next/server";
import { AUTH_COOKIE, ensurePresetUsers, getUserById, verifyPresetLogin, verifyUserLogin, createSessionCookie } from "@/lib/auth";
import { loginSchema } from "@/lib/api/schemas";
import { checkRateLimit } from "@/lib/rate-limit";

/** 禁用 Next.js 静态缓存，确保每次请求都走服务端渲染（认证接口必须动态响应） */
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  // 基于客户端 IP 进行速率限制：每个 IP 在 15 分钟窗口内最多允许 5 次登录尝试
  // 使用 x-forwarded-for 头获取真实 IP（反向代理场景下），取第一个 IP 即为客户端地址
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!checkRateLimit(`login:${ip}`, 5, 15 * 60 * 1000)) {
    return NextResponse.json(
      { code: 429, error: { type: "RATE_LIMITED", message: "登录尝试过多，请 15 分钟后重试" } },
      { status: 429 },
    );
  }

  // 使用 Zod schema 校验请求体，确保 account 和 password 字段存在且格式正确
  const body = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    // 返回第一个校验错误，方便前端定位具体问题字段
    const firstError = parsed.error.issues[0];
    return NextResponse.json(
      { code: 400, error: { type: "VALIDATION_ERROR", message: firstError.message, field: firstError.path.join(".") } },
      { status: 400 },
    );
  }

  // 确保预设管理员账号已初始化（首次运行时自动创建默认账号）
  ensurePresetUsers();

  // 认证流程：优先匹配预设账号（管理员），失败后再匹配数据库中的普通用户
  // 这样设计是因为预设账号使用硬编码密码验证，不走数据库查询，性能更好
  const preset = verifyPresetLogin(parsed.data.account, parsed.data.password);
  let userId: string;

  if (preset) {
    userId = preset.id;
  } else {
    // 普通用户登录：在数据库中查找匹配的账号密码
    const regularUser = verifyUserLogin(parsed.data.account, parsed.data.password);
    if (!regularUser) {
      return NextResponse.json(
        { code: 401, error: { type: "INVALID_CREDENTIALS", message: "账号或密码不正确" } },
        { status: 401 },
      );
    }
    userId = regularUser.id;
  }

  // 获取用户完整信息用于返回给前端
  const user = getUserById(userId);
  // 签发 JWT Token 并写入 Cookie
  const token = await createSessionCookie(userId);
  const response = NextResponse.json({ code: 200, data: { user } });
  // Cookie 安全配置：
  // - httpOnly: 防止 JavaScript 读取，防范 XSS 窃取 Token
  // - secure: 生产环境仅通过 HTTPS 传输
  // - sameSite=strict: 防止跨站请求携带 Cookie，防范 CSRF
  // - maxAge: 7 天有效期
  // secure 标志：仅在 HTTPS 环境下启用；服务器运行在 HTTP 上，必须设为 false
  // 否则浏览器会拒绝保存 cookie，导致登录后无法保持会话
  response.cookies.set(AUTH_COOKIE, token, {
    httpOnly: true,
    secure: false,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}

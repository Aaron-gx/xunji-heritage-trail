/**
 * 登出接口 - 清除用户会话
 *
 * 功能说明：
 * - 通过将认证 Cookie 设置为空字符串并设置 maxAge=0 来立即过期
 * - 前端调用此接口后应清除本地用户状态
 * - 使用 sameSite=lax 允许从外部链接跳转时携带请求（登出操作风险较低）
 *
 * 请求：无需请求体
 * 响应：{ code: 200, data: { ok: true } } 并清除认证 Cookie
 */
import { NextResponse } from "next/server";
import { AUTH_COOKIE } from "@/lib/auth";

/** 禁用静态缓存，确保每次请求都执行服务端逻辑 */
export const dynamic = "force-dynamic";

export async function POST() {
  const response = NextResponse.json({ code: 200, data: { ok: true } });
  // 通过设置空值 + maxAge=0 使 Cookie 立即过期
  // 浏览器收到 maxAge<=0 的 Set-Cookie 时会立即删除该 Cookie
  response.cookies.set(AUTH_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}

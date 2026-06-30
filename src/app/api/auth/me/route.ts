/**
 * 当前用户信息接口 - 获取登录用户状态
 *
 * 功能说明：
 * - 从请求 Cookie 中解析 JWT Token，获取当前登录用户信息
 * - 返回 user 对象（已登录时）或 null（未登录时）
 * - 前端据此判断用户是否已登录，以及展示用户信息
 * - 入口处调用 ensurePresetUsers() 确保预设账号数据已初始化
 *
 * 请求：无需请求体，认证信息通过 Cookie 自动携带
 * 响应：{ user: User | null, authenticated: boolean }
 */
import { ok } from "@/lib/api/response";
import { ensurePresetUsers, getCurrentUser } from "@/lib/auth";

/** 禁用静态缓存，确保每次请求都实时读取 Cookie 状态 */
export const dynamic = "force-dynamic";

export async function GET() {
  // 确保预设用户数据存在（应用启动后首次调用时初始化）
  ensurePresetUsers();
  // 从 Cookie 中解析当前用户，未登录时返回 null
  const user = getCurrentUser();
  // authenticated 字段方便前端直接判断登录状态，无需检查 user 是否为 null
  return ok({ user, authenticated: Boolean(user) });
}

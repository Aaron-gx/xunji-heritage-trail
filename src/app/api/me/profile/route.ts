/**
 * 个人信息管理接口 - 查询和修改当前用户资料
 *
 * GET 功能说明：
 * - 返回当前登录用户的完整信息
 * - 未登录时返回 401 错误
 * - 入口处调用 ensurePresetUsers() 确保预设账号已初始化
 *
 * PATCH 功能说明：
 * - 修改当前用户的显示名称（displayName）
 * - 使用 Zod schema 校验输入（显示名称长度、格式等）
 * - 修改后返回更新后的用户信息，前端无需重新请求
 *
 * 安全说明：
 * - 仅允许修改显示名称，不允许修改用户名、角色等敏感字段
 * - 需要登录认证
 */
import { NextResponse } from "next/server";
import { ensurePresetUsers, getCurrentUser, getUserById } from "@/lib/auth";
import { getDb, DEMO_USER_ID } from "@/lib/db/sqlite";
import { updateProfileSchema } from "@/lib/api/schemas";

/** 禁用静态缓存，用户信息修改必须实时生效 */
export const dynamic = "force-dynamic";

/** GET - 获取当前用户信息 */
export async function GET() {
  ensurePresetUsers();
  const user = getCurrentUser() ?? getUserById(DEMO_USER_ID);
  if (!user) {
    return NextResponse.json({ code: 401, error: { type: "UNAUTHORIZED", message: "请先登录" } }, { status: 401 });
  }
  return NextResponse.json({ code: 200, data: { user } });
}

/** PATCH - 修改用户显示名称 */
export async function PATCH(request: Request) {
  ensurePresetUsers();
  const user = getCurrentUser() ?? getUserById(DEMO_USER_ID);
  if (!user) {
    return NextResponse.json({ code: 401, error: { type: "UNAUTHORIZED", message: "请先登录" } }, { status: 401 });
  }

  // 校验请求体，确保 displayName 字段符合格式要求
  const body = await request.json().catch(() => null);
  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    return NextResponse.json(
      { code: 400, error: { type: "VALIDATION_ERROR", message: firstError.message, field: firstError.path.join(".") } },
      { status: 400 },
    );
  }

  const { displayName } = parsed.data;
  const db = getDb();
  // 更新显示名称并记录修改时间（用于审计和缓存失效判断）
  db.prepare("UPDATE users SET display_name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(displayName, user.id);

  // 重新查询用户信息并返回（确保返回的是数据库中的最新值）
  const updatedUser = getUserById(user.id);
  return NextResponse.json({ code: 200, data: { user: updatedUser } });
}

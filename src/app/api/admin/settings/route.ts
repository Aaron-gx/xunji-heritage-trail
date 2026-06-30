/**
 * 管理后台系统设置 API
 *
 * - GET：获取系统设置（注册开关 + 网站公告），仅管理员
 * - PUT：更新系统设置，仅管理员
 *
 * 注意：公开的注册开关查询仍使用 /api/settings（无需鉴权）
 */

import { fail, ok } from "@/lib/api/response";
import { getCurrentUser } from "@/lib/auth";
import { getSystemSettings, saveSystemSettings } from "@/lib/admin-settings";
import { updateSystemSettingsSchema } from "@/lib/api/schemas";

export const dynamic = "force-dynamic";

/** 管理员权限校验 */
function requireAdmin() {
  const user = getCurrentUser();
  if (!user) return { error: fail(401, "UNAUTHORIZED", "请先登录") };
  if (user.role !== "admin") return { error: fail(403, "FORBIDDEN", "只有管理员可以操作") };
  return { user };
}

/** GET - 获取系统设置 */
export async function GET() {
  const auth = requireAdmin();
  if (auth.error) return auth.error;

  const settings = getSystemSettings();
  return ok({ settings });
}

/** PUT - 更新系统设置 */
export async function PUT(request: Request) {
  const auth = requireAdmin();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = updateSystemSettingsSchema.safeParse(body);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    return fail(400, "VALIDATION_ERROR", firstError.message, String(firstError.path[0]));
  }

  saveSystemSettings({
    registrationEnabled: parsed.data.registrationEnabled,
    siteAnnouncement: parsed.data.siteAnnouncement ?? "",
    announcementEnabled: parsed.data.announcementEnabled,
  });

  return ok({ saved: true });
}

/**
 * 系统设置接口
 *
 * - GET：公开获取注册开关状态和网站公告（不暴露敏感配置）
 * - PATCH：管理员修改系统设置（旧接口兼容，仅处理注册开关）
 */

import { fail, ok } from "@/lib/api/response";
import { getCurrentUser } from "@/lib/auth";
import { isRegistrationEnabled, setRegistrationEnabled, getSetting } from "@/lib/settings";
import { updateSettingsSchema } from "@/lib/api/schemas";

export const dynamic = "force-dynamic";

/**
 * GET - 获取公开的系统设置
 * 返回注册开关状态和网站公告（不暴露敏感配置）
 */
export async function GET() {
  return ok({
    registrationEnabled: isRegistrationEnabled(),
    siteAnnouncement: getSetting("site_announcement", ""),
    announcementEnabled: getSetting("announcement_enabled", "true") === "true",
  });
}

/**
 * PATCH - 修改系统设置（仅管理员）
 * 保留旧接口兼容性，仅处理注册开关
 */
export async function PATCH(request: Request) {
  // 管理员权限校验
  const user = getCurrentUser();
  if (!user) return fail(401, "UNAUTHORIZED", "请先登录");
  if (user.role !== "admin") return fail(403, "FORBIDDEN", "只有管理员可以修改设置");

  const body = await request.json().catch(() => null);
  const parsed = updateSettingsSchema.safeParse(body);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    return fail(400, "VALIDATION_ERROR", firstError.message, String(firstError.path[0]));
  }

  setRegistrationEnabled(parsed.data.registrationEnabled);

  return ok({
    registrationEnabled: parsed.data.registrationEnabled,
  });
}

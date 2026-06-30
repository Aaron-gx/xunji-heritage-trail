/**
 * AI 模型配置 API
 *
 * - GET：获取 AI 配置（API Key 不回显明文，仅返回 isSet 状态）
 * - PUT：保存 AI 配置（仅管理员）
 */

import { fail, ok } from "@/lib/api/response";
import { getCurrentUser } from "@/lib/auth";
import { getAIConfigForDisplay, saveAIConfig } from "@/lib/admin-settings";
import { saveAIConfigSchema } from "@/lib/api/schemas";

export const dynamic = "force-dynamic";

/** 管理员权限校验 */
function requireAdmin() {
  const user = getCurrentUser();
  if (!user) return { error: fail(401, "UNAUTHORIZED", "请先登录") };
  if (user.role !== "admin") return { error: fail(403, "FORBIDDEN", "只有管理员可以操作") };
  return { user };
}

/** GET - 获取 AI 配置（Key 不回显明文） */
export async function GET() {
  const auth = requireAdmin();
  if (auth.error) return auth.error;

  const config = getAIConfigForDisplay();
  return ok({ config });
}

/** PUT - 保存 AI 配置 */
export async function PUT(request: Request) {
  const auth = requireAdmin();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = saveAIConfigSchema.safeParse(body);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    return fail(400, "VALIDATION_ERROR", firstError.message, String(firstError.path[0]));
  }

  saveAIConfig({
    apiUrl: parsed.data.apiUrl,
    apiKey: parsed.data.apiKey,
    apiModel: parsed.data.apiModel,
    systemPrompt: parsed.data.systemPrompt,
  });

  return ok({ saved: true });
}

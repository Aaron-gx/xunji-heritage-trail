/**
 * AI 连接测试 API
 *
 * 支持两种测试模式：
 * 1. 用当前表单值测试（前端传入 apiUrl/apiKey/apiModel）—— 允许"先测试再保存"
 * 2. 用已保存的配置测试（前端不传配置参数）—— 测试已保存的配置是否有效
 *
 * 仅管理员可访问。
 */

import { fail, ok } from "@/lib/api/response";
import { getCurrentUser } from "@/lib/auth";
import { getAIConfig } from "@/lib/admin-settings";
import { testAIConfigSchema } from "@/lib/api/schemas";

export const dynamic = "force-dynamic";

/** 管理员权限校验 */
function requireAdmin() {
  const user = getCurrentUser();
  if (!user) return { error: fail(401, "UNAUTHORIZED", "请先登录") };
  if (user.role !== "admin") return { error: fail(403, "FORBIDDEN", "只有管理员可以操作") };
  return { user };
}

/** POST - 测试 AI 连接 */
export async function POST(request: Request) {
  const auth = requireAdmin();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => ({}));
  const parsed = testAIConfigSchema.safeParse(body);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    return fail(400, "VALIDATION_ERROR", firstError.message, String(firstError.path[0]));
  }

  // 优先使用前端传入的表单值，其次使用已保存的配置
  const savedConfig = getAIConfig();
  const apiUrl = parsed.data.apiUrl || savedConfig.apiUrl;
  const apiKey = parsed.data.apiKey || savedConfig.apiKey;
  const apiModel = parsed.data.apiModel || savedConfig.apiModel;

  if (!apiUrl || !apiKey || !apiModel) {
    return fail(400, "NOT_CONFIGURED", "请先填写 API 地址、密钥和模型名称");
  }

  const testQuestion = parsed.data.testQuestion;

  try {
    // 构建 API URL：如果配置的 URL 已包含 /chat/completions 则直接使用，否则拼接
    const fullApiUrl = apiUrl.endsWith("/chat/completions")
      ? apiUrl
      : `${apiUrl.replace(/\/$/, "")}/chat/completions`;

    const response = await fetch(fullApiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: apiModel,
        messages: [
          { role: "system", content: "你是一个测试助手，请简短回答。" },
          { role: "user", content: testQuestion },
        ],
        max_tokens: 100,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      return fail(response.status, "AI_API_ERROR", `AI API 返回错误 ${response.status}：${errorText.slice(0, 200)}`);
    }

    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content || "(空回复)";

    return ok({
      success: true,
      reply: reply.slice(0, 200),
      model: apiModel,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return fail(500, "AI_CONNECTION_FAILED", `连接失败：${message}`);
  }
}

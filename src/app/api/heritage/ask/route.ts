/**
 * AI 非遗问答助手接口
 *
 * 功能说明：
 * - 接收用户自然语言问题，在非遗项目数据库中检索相关内容作为 LLM 上下文
 * - 调用大语言模型（LLM）生成回答，支持流式与非流式两种模式
 * - 未配置 AI 或 LLM 调用失败时返回明确错误，不再 fallback 到关键词检索
 *
 * 检索算法（用于为 LLM 提供上下文）：
 * 1. 将问题分词（按空格、标点分割，并移除常见停用词）
 * 2. 在每个项目的 title、category、content_text、province_text 字段中搜索关键词
 * 3. 按匹配关键词数量降序排序，取前 3 个作为 LLM 上下文
 * 4. 如果没有匹配，取前 5 个热门项目作为上下文
 *
 * 设计说明：
 * - 使用模块级缓存避免每次请求重复读取 20MB 的 JSON 文件
 * - 中文分词采用"停用词替换 + 标点分割"策略，适配非遗问答场景
 * - buildKeywordAnswer 函数保留但不再在 POST 中调用（保留以备后用）
 */
import fs from "node:fs";
import { ok, fail } from "@/lib/api/response";
import { z } from "zod";
import { getAIConfig, DEFAULT_SYSTEM_PROMPT } from "@/lib/admin-settings";

/** 禁用静态缓存，确保每次请求都能获取最新数据 */
export const dynamic = "force-dynamic";

/**
 * 请求体校验 Schema
 * - question: 非空字符串，长度 1-200 字符
 */
const askSchema = z.object({
  question: z
    .string()
    .trim()
    .min(1, "问题不能为空")
    .max(200, "问题不能超过 200 字"),
});

/**
 * 非遗项目数据类型（仅包含检索所需字段）
 * 完整字段定义参见 src/lib/data/ihchinaprojects.ts 中的 IhchinaProject
 */
type HeritageProject = {
  source_id: string;
  title: string;
  category: string;
  province_text: string;
  content_text: string;
};

/** 项目数据缓存，避免每次请求重复读取和解析 20MB 的 JSON 文件 */
let projectCache: HeritageProject[] | null = null;

/**
 * 从本地文件系统读取非遗项目数据
 * 文件路径：process.cwd()/data/ihchina/projects.json
 * 使用模块级缓存，仅在首次调用时读取文件
 */
function loadProjects(): HeritageProject[] {
  if (!projectCache) {
    const filePath = process.cwd() + "/data/ihchina/projects.json";
    const content = fs.readFileSync(filePath, "utf8");
    projectCache = JSON.parse(content) as HeritageProject[];
  }
  return projectCache;
}

/**
 * 常见中文停用词（问答场景下的无意义词）
 * 按长度降序排列，优先匹配长词，避免短词误替换
 * 例如："什么是" 优先于 "什么" 和 "是"
 */
const STOP_WORDS = [
  "什么是", "介绍一下", "告诉我", "为什么", "怎么样", "怎样", "哪些", "哪种",
  "请问", "介绍", "区别", "了解", "知道", "一下",
  "什么", "怎么", "如何", "关于",
  "的", "是", "有", "和", "与", "及", "吗", "呢", "啊", "吧", "了",
  "在", "对", "都", "也", "还", "就", "只", "这", "那", "些",
].sort((a, b) => b.length - a.length);

/**
 * 将问题分词，提取有效关键词
 *
 * 算法说明：
 * 1. 先将常见停用词替换为空格（按长度降序，优先匹配长词）
 * 2. 再按空格和标点符号分割
 * 3. 过滤掉长度小于 2 的碎片（单字噪声）
 *
 * 示例：
 * - "什么是景泰蓝？" -> ["景泰蓝"]
 * - "苏绣和蜀绣有什么区别？" -> ["苏绣", "蜀绣"]
 * - "非遗有哪些类别？" -> ["非遗", "类别"]
 */
function tokenize(question: string): string[] {
  // 将停用词替换为空格，实现"软分词"
  let text = question;
  for (const stopWord of STOP_WORDS) {
    text = text.split(stopWord).join(" ");
  }

  // 按空格和各类标点符号分割
  const tokens = text
    .split(/[\s,，。、；;：:？?！!·（）()\[\]【】《》<>""''""''\-—…~·]+/)
    .map((t) => t.trim())
    // 过滤掉单字碎片和空串，减少噪声匹配
    .filter((t) => t.length >= 2);

  return tokens;
}

/**
 * 生成项目摘要（截取前 100 字）
 * 先将所有空白字符统一为单个空格，再截断
 */
function summarize(text: string, max = 100): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  return cleaned.length > max ? `${cleaned.slice(0, max)}...` : cleaned;
}

/**
 * 构建 LLM 系统提示词
 * 将非遗项目资料作为上下文注入，引导模型基于资料回答
 * @param context - 检索到的非遗项目资料
 * @param customPrompt - 自定义系统提示词（来自管理后台配置），为空时使用默认
 */
function buildSystemPrompt(context: string, customPrompt?: string): string {
  const basePrompt = customPrompt || DEFAULT_SYSTEM_PROMPT;
  if (context) {
    return `${basePrompt}\n\n以下是非遗项目资料（仅供参考，你的知识不局限于此）：\n${context}`;
  }
  return basePrompt;
}

/**
 * 调用 OpenAI 兼容格式的 LLM API（非流式）
 *
 * @param question - 用户问题
 * @param context - 从数据库检索到的非遗项目资料
 * @param config - AI 配置（API URL、Key、Model、系统提示词）
 * @returns LLM 生成的回答文本
 * @throws 当 API 返回非 200 状态码时抛出错误
 */
async function callLLM(
  question: string,
  context: string,
  config: { apiUrl: string; apiKey: string; apiModel: string; systemPrompt: string },
): Promise<string> {
  const apiUrl = config.apiUrl.endsWith("/chat/completions")
    ? config.apiUrl
    : `${config.apiUrl.replace(/\/$/, "")}/chat/completions`;

  const response = await fetch(apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.apiModel,
      messages: [
        { role: "system", content: buildSystemPrompt(context, config.systemPrompt) },
        { role: "user", content: question },
      ],
      max_tokens: 4096,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    throw new Error(`AI API error: ${response.status}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

/**
 * 调用 OpenAI 兼容格式的 LLM API（流式）
 * 将 SSE 流转换为纯文本流，逐块输出 content delta
 *
 * @param question - 用户问题
 * @param context - 从数据库检索到的非遗项目资料
 * @param config - AI 配置（API URL、Key、Model、系统提示词）
 * @returns ReadableStream，逐块输出回答文本
 * @throws 当 API 返回非 200 状态码时抛出错误
 */
async function streamLLM(
  question: string,
  context: string,
  config: { apiUrl: string; apiKey: string; apiModel: string; systemPrompt: string },
): Promise<ReadableStream<Uint8Array>> {
  const apiUrl = config.apiUrl.endsWith("/chat/completions")
    ? config.apiUrl
    : `${config.apiUrl.replace(/\/$/, "")}/chat/completions`;

  const response = await fetch(apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.apiModel,
      messages: [
        { role: "system", content: buildSystemPrompt(context, config.systemPrompt) },
        { role: "user", content: question },
      ],
      max_tokens: 4096,
      temperature: 0.7,
      stream: true,
    }),
  });

  if (!response.ok || !response.body) {
    throw new Error(`AI API error: ${response.status}`);
  }

  const decoder = new TextDecoder();
  const encoder = new TextEncoder();

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = response.body!.getReader();
      let buffer = "";

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || !trimmed.startsWith("data: ")) continue;
            const data = trimmed.slice(6);
            if (data === "[DONE]") {
              controller.close();
              return;
            }
            try {
              const parsed = JSON.parse(data);
              const content = parsed.choices?.[0]?.delta?.content;
              if (content) {
                controller.enqueue(encoder.encode(content));
              }
            } catch {
              // 跳过无法解析的 JSON 行
            }
          }
        }
      } catch (e) {
        controller.error(e);
        return;
      }
      controller.close();
    },
  });
}

/**
 * 基于关键词检索结果生成模板回答（已停用，保留以备后用）
 *
 * 注意：此函数不再在 POST 中调用。当前 AI 未配置或调用失败时，
 * 接口会返回明确的错误信息，而非 fallback 到关键词检索回答。
 *
 * - 有匹配结果：列出匹配的非遗项目信息
 * - 无匹配结果：推荐热门非遗项目
 */
function buildKeywordAnswer(
  question: string,
  scored: { project: HeritageProject; score: number }[],
  projects: HeritageProject[],
): string {
  if (scored.length > 0) {
    // 有匹配结果：生成详细回答
    const blocks = scored
      .map(({ project }) => {
        const intro = summarize(project.content_text, 100);
        return [
          `📌 ${project.title}`,
          `类别：${project.category}`,
          `申报地区：${project.province_text}`,
          `简介：${intro}`,
        ].join("\n");
      })
      .join("\n\n");

    return [
      `🤔 您问：「${question}」`,
      "",
      "根据非遗数据库，为您找到以下相关内容：",
      "",
      blocks,
      "",
      "💡 想了解更多？可以继续提问哦！",
    ].join("\n");
  } else {
    // 无匹配结果：推荐热门项目（取前 5 个）
    const recommended = projects.slice(0, 5);
    const blocks = recommended
      .map((project) => `📌 ${project.title} - ${project.category}`)
      .join("\n");

    return [
      `🤔 您问：「${question}」`,
      "",
      "抱歉，我没有找到直接相关的内容。为您推荐以下热门非遗项目：",
      "",
      blocks,
    ].join("\n");
  }
}

/**
 * POST - AI 非遗问答
 *
 * 流程：
 * 1. 使用 Zod 校验请求体（question 非空，1-200 字）
 * 2. 加载非遗项目数据
 * 3. 对问题分词，提取关键词
 * 4. 在项目字段中检索匹配，按匹配数排序取前 3（作为 LLM 上下文）
 * 5. 检查 AI 是否配置：
 *    a. 未配置时返回 503 错误（AI_NOT_CONFIGURED），不再 fallback 到关键词检索
 * 6. 请求带 stream=true 时，流式返回 LLM 回答（流式失败则继续走非流式）
 * 7. 非流式模式调用 LLM：
 *    a. 成功返回 LLM 回答
 *    b. 调用失败返回 500 错误（AI_ERROR），不再 fallback 到关键词检索
 * 8. 返回标准化成功响应
 */
export async function POST(request: Request) {
  // 解析并校验请求体
  const body = await request.json().catch(() => null);
  const parsed = askSchema.safeParse(body);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    return fail(400, "VALIDATION_ERROR", firstError.message, "question");
  }

  const { question } = parsed.data;
  const wantStream = body?.stream === true;
  const projects = loadProjects();
  const keywords = tokenize(question);

  // 关键词检索：在每个项目的多个字段中搜索关键词
  // 统计每个项目匹配的关键词数量，用于排序
  const scored = projects
    .map((project) => {
      // 将可搜索字段拼接为一个小写文本，便于子串匹配
      const haystack = `${project.title} ${project.category} ${project.content_text} ${project.province_text}`;
      let score = 0;
      for (const keyword of keywords) {
        if (haystack.includes(keyword)) {
          score++;
        }
      }
      return { project, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  // 构建 LLM 上下文：有匹配用匹配项目，无匹配用推荐项目
  const contextProjects =
    scored.length > 0
      ? scored.map(({ project }) => project)
      : projects.slice(0, 5);

  const llmContext = contextProjects
    .map((project) => {
      const intro = summarize(project.content_text, 200);
      return `项目：${project.title}\n类别：${project.category}\n申报地区：${project.province_text}\n简介：${intro}`;
    })
    .join("\n\n---\n\n");

  const aiConfig = getAIConfig();
  const hasAI = !!(aiConfig.apiUrl && aiConfig.apiKey && aiConfig.apiModel);

  // 未配置 AI，返回错误（不再 fallback 到关键词检索）
  if (!hasAI) {
    return fail(
      503,
      "AI_NOT_CONFIGURED",
      "AI 问答功能尚未配置，请联系管理员在后台配置 AI 模型",
    );
  }

  // ── 流式模式：请求 stream ──
  if (wantStream) {
    try {
      const stream = await streamLLM(question, llmContext, aiConfig);
      return new Response(stream, {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
        },
      });
    } catch {
      // 流式失败，继续走非流式
    }
  }

  // ── 非流式模式 ──
  try {
    const answer = await callLLM(question, llmContext, aiConfig);
    return ok({ answer, matched: scored.length, source: "llm" });
  } catch {
    // LLM 调用失败，返回错误（不再 fallback 到关键词检索）
    return fail(500, "AI_ERROR", "AI 服务暂时不可用，请稍后重试");
  }
}

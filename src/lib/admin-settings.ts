/**
 * 管理后台设置辅助模块
 *
 * 封装 AI 配置和系统设置的读写函数：
 * - AI 配置：API URL、Key、Model、系统提示词
 * - 系统设置：注册开关、网站公告
 *
 * 所有函数基于 settings 表的 key-value 结构。
 */

import { getSetting, setSetting } from "@/lib/settings";

/** AI 配置类型 */
export type AIConfig = {
  apiUrl: string;
  apiKey: string;
  apiModel: string;
  systemPrompt: string;
};

/** 系统设置类型 */
export type SystemSettings = {
  registrationEnabled: boolean;
  siteAnnouncement: string;
  announcementEnabled: boolean;
};

/** 默认系统提示词 */
export const DEFAULT_SYSTEM_PROMPT = `你是"寻迹"非遗文化平台的 AI 问答助手。你的职责是回答关于中国非物质文化遗产的问题。

重要规则：
1. 你拥有全面的中国非遗知识储备，请充分发挥你的知识来回答用户问题。
2. 下方提供的"非遗项目资料"仅作为辅助参考，不是你知识的唯一来源。
3. 即使用户询问的非遗项目不在资料中，你也必须用自身知识完整回答。
4. 绝对不要说"暂未收录"、"无法回答"之类的话——你的知识远不止这些资料。
5. 回答要准确、详细、有条理，使用 Markdown 格式排版。`;

/**
 * 读取 AI 配置
 * @returns AI 配置对象，未配置时各字段为空字符串
 */
export function getAIConfig(): AIConfig {
  return {
    apiUrl: getSetting("ai_api_url", ""),
    apiKey: getSetting("ai_api_key", ""),
    apiModel: getSetting("ai_api_model", ""),
    systemPrompt: getSetting("ai_system_prompt", DEFAULT_SYSTEM_PROMPT),
  };
}

/**
 * 读取 AI 配置（用于前端展示，Key 不回显明文）
 * @returns AI 配置对象，apiKey 字段替换为 isSet 布尔值
 */
export function getAIConfigForDisplay() {
  const config = getAIConfig();
  return {
    apiUrl: config.apiUrl,
    apiKeyIsSet: config.apiKey !== "",
    apiModel: config.apiModel,
    systemPrompt: config.systemPrompt,
  };
}

/**
 * 保存 AI 配置
 * apiKey 为空字符串时不更新（保留原值）
 * @param config - AI 配置对象
 */
export function saveAIConfig(config: {
  apiUrl: string;
  apiKey?: string;
  apiModel: string;
  systemPrompt: string;
}): void {
  setSetting("ai_api_url", config.apiUrl);
  // 仅当提供了非空 Key 时才更新
  if (config.apiKey && config.apiKey.length > 0) {
    setSetting("ai_api_key", config.apiKey);
  }
  setSetting("ai_api_model", config.apiModel);
  setSetting("ai_system_prompt", config.systemPrompt);
}

/**
 * 检查 AI 是否已配置
 * @returns true 表示 API URL、Key、Model 均非空
 */
export function isAIConfigured(): boolean {
  const config = getAIConfig();
  return !!(config.apiUrl && config.apiKey && config.apiModel);
}

/**
 * 读取系统设置
 * @returns 系统设置对象
 */
export function getSystemSettings(): SystemSettings {
  return {
    registrationEnabled: getSetting("registration_enabled", "true") === "true",
    siteAnnouncement: getSetting("site_announcement", ""),
    announcementEnabled: getSetting("announcement_enabled", "true") === "true",
  };
}

/**
 * 保存系统设置
 * @param settings - 系统设置对象
 */
export function saveSystemSettings(settings: SystemSettings): void {
  setSetting("registration_enabled", settings.registrationEnabled ? "true" : "false");
  setSetting("site_announcement", settings.siteAnnouncement);
  setSetting("announcement_enabled", settings.announcementEnabled ? "true" : "false");
}

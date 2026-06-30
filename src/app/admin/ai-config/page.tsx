"use client";

import { useEffect, useState } from "react";

/** AI 配置数据结构（前端展示用） */
type AIConfigDisplay = {
  apiUrl: string;
  apiKeyIsSet: boolean;
  apiModel: string;
  systemPrompt: string;
};

/**
 * AI 模型配置页面
 *
 * 功能：
 * 1. 显示当前 AI 配置（API Key 不回显明文）
 * 2. 编辑 API 地址、密钥、模型名称、系统提示词
 * 3. 测试 AI 连接
 */
export default function AIConfigPage() {
  const [config, setConfig] = useState<AIConfigDisplay | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // 表单字段
  const [apiUrl, setApiUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [apiModel, setApiModel] = useState("");
  const [systemPrompt, setSystemPrompt] = useState("");

  // 是否编辑 Key（Key 已配置时默认不编辑）
  const [editKey, setEditKey] = useState(false);

  // 测试结果
  const [testResult, setTestResult] = useState<string | null>(null);

  useEffect(() => {
    fetchConfig();
  }, []);

  async function fetchConfig() {
    try {
      const res = await fetch("/api/admin/ai-config");
      const data = await res.json();
      if (data.code === 200) {
        const c = data.data.config;
        setConfig(c);
        setApiUrl(c.apiUrl);
        setApiModel(c.apiModel);
        setSystemPrompt(c.systemPrompt);
        setEditKey(!c.apiKeyIsSet);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    setMessage(null);
    try {
      const body: { apiUrl: string; apiKey?: string; apiModel: string; systemPrompt: string } = {
        apiUrl,
        apiModel,
        systemPrompt,
      };
      // 仅在编辑 Key 模式下且输入了值时才发送 Key
      if (editKey && apiKey) {
        body.apiKey = apiKey;
      }

      const res = await fetch("/api/admin/ai-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.code === 200) {
        setMessage({ type: "success", text: "配置已保存" });
        setApiKey("");
        await fetchConfig();
      } else {
        setMessage({ type: "error", text: data.error?.message || "保存失败" });
      }
    } catch {
      setMessage({ type: "error", text: "网络错误，保存失败" });
    } finally {
      setSaving(false);
    }
  }

  async function handleTest() {
    setTesting(true);
    setTestResult(null);
    try {
      // 发送当前表单值，允许"先测试再保存"
      // 后端优先使用表单值，为空时回退到已保存的配置
      const testBody: { testQuestion: string; apiUrl?: string; apiKey?: string; apiModel?: string } = {
        testQuestion: "你好",
        apiUrl,
        apiModel,
      };
      // 如果正在编辑 Key 且输入了值，发送新 Key
      // 否则后端会使用已保存的 Key
      if (editKey && apiKey) {
        testBody.apiKey = apiKey;
      }

      const res = await fetch("/api/admin/ai-config/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(testBody),
      });
      const data = await res.json();
      if (data.code === 200) {
        setTestResult(`✅ 连接成功！模型 ${data.data.model} 回复：${data.data.reply}`);
      } else {
        setTestResult(`❌ 连接失败：${data.error?.message || "未知错误"}`);
      }
    } catch {
      setTestResult("❌ 网络错误，测试失败");
    } finally {
      setTesting(false);
    }
  }

  if (loading) {
    return (
      <div className="p-8">
        <p className="text-sm text-[#7A6E64]">加载中...</p>
      </div>
    );
  }

  return (
    <div className="p-8">
      <h1 className="mb-2 text-2xl font-bold text-[#18120E]">AI 模型配置</h1>
      <p className="mb-8 text-sm text-[#7A6E64]">配置 OpenAI 兼容格式的 AI API，用于非遗问答助手</p>

      <div className="max-w-2xl space-y-6">
        {/* API 地址 */}
        <div>
          <label className="mb-1 block text-sm font-medium text-[#18120E]">API 地址</label>
          <input
            type="text"
            value={apiUrl}
            onChange={(e) => setApiUrl(e.target.value)}
            placeholder="https://api.openai.com/v1/chat/completions"
            className="w-full rounded-lg border border-[rgba(24,18,14,0.15)] px-4 py-2 text-sm text-[#18120E] outline-none focus:border-[#C07B1A]"
          />
          <p className="mt-1 text-xs text-[#7A6E64]">兼容 OpenAI 格式的 API 地址，包含 /v1/chat/completions 路径</p>
        </div>

        {/* API 密钥 */}
        <div>
          <label className="mb-1 block text-sm font-medium text-[#18120E]">API 密钥</label>
          {config?.apiKeyIsSet && !editKey ? (
            <div className="flex items-center gap-3">
              <span className="flex-1 rounded-lg border border-[rgba(24,18,14,0.15)] bg-[#FAF7F2] px-4 py-2 text-sm text-[#7A6E64]">
                ••••••••••••••••（已配置）
              </span>
              <button
                onClick={() => setEditKey(true)}
                className="rounded-lg border border-[rgba(24,18,14,0.15)] px-3 py-2 text-sm text-[#18120E] hover:bg-[rgba(24,18,14,0.04)]"
              >
                修改
              </button>
            </div>
          ) : (
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="输入 API 密钥"
              className="w-full rounded-lg border border-[rgba(24,18,14,0.15)] px-4 py-2 text-sm text-[#18120E] outline-none focus:border-[#C07B1A]"
            />
          )}
          <p className="mt-1 text-xs text-[#7A6E64]">密钥不会明文显示，保存后仅在后端使用</p>
        </div>

        {/* 模型名称 */}
        <div>
          <label className="mb-1 block text-sm font-medium text-[#18120E]">模型名称</label>
          <input
            type="text"
            value={apiModel}
            onChange={(e) => setApiModel(e.target.value)}
            placeholder="gpt-4o-mini"
            className="w-full rounded-lg border border-[rgba(24,18,14,0.15)] px-4 py-2 text-sm text-[#18120E] outline-none focus:border-[#C07B1A]"
          />
        </div>

        {/* 系统提示词 */}
        <div>
          <label className="mb-1 block text-sm font-medium text-[#18120E]">系统提示词</label>
          <textarea
            value={systemPrompt}
            onChange={(e) => setSystemPrompt(e.target.value)}
            rows={6}
            className="w-full rounded-lg border border-[rgba(24,18,14,0.15)] px-4 py-2 text-sm text-[#18120E] outline-none focus:border-[#C07B1A]"
          />
          <p className="mt-1 text-xs text-[#7A6E64]">定义 AI 的角色和回答风格，非遗项目数据会作为上下文自动注入</p>
        </div>

        {/* 消息提示 */}
        {message && (
          <div
            className={`rounded-lg px-4 py-3 text-sm ${
              message.type === "success"
                ? "bg-[rgba(26,107,90,0.1)] text-[#1A6B5A]"
                : "bg-red-50 text-red-600"
            }`}
          >
            {message.text}
          </div>
        )}

        {/* 操作按钮 */}
        <div className="flex gap-3">
          <button
            onClick={handleSave}
            disabled={saving}
            className="rounded-lg bg-[#C07B1A] px-6 py-2 text-sm font-medium text-white transition-colors hover:bg-[#A66A15] disabled:opacity-50"
          >
            {saving ? "保存中..." : "保存配置"}
          </button>
          <button
            onClick={handleTest}
            disabled={testing || !apiUrl || !apiModel}
            className="rounded-lg border border-[rgba(24,18,14,0.15)] px-6 py-2 text-sm font-medium text-[#18120E] transition-colors hover:bg-[rgba(24,18,14,0.04)] disabled:opacity-50"
          >
            {testing ? "测试中..." : "测试连接"}
          </button>
        </div>

        {/* 测试结果 */}
        {testResult && (
          <div className="rounded-lg border border-[rgba(24,18,14,0.08)] bg-[#FAF7F2] px-4 py-3 text-sm text-[#18120E]">
            {testResult}
          </div>
        )}
      </div>
    </div>
  );
}

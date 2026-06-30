/**
 * AI 非遗问答助手 - 浮动聊天窗口组件
 *
 * 功能：
 * 1. 右下角浮动按钮，点击展开/收起聊天窗口
 * 2. 聊天窗口支持自然语言提问，调用 /api/heritage/ask 获取回答
 * 3. 预设常见问题快捷按钮，降低使用门槛
 * 4. 加载状态显示"正在思考..."动画
 * 5. 自动滚动到最新消息
 *
 * 设计说明：
 * - 客户端组件（"use client"），可嵌入服务端组件页面
 * - 使用 Tailwind CSS 样式，配色与项目整体风格一致
 * - 消息区域使用 whitespace-pre-wrap 保留 AI 回复中的换行格式
 */

"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";

/** 聊天消息类型 */
type Message = {
  /** 消息角色：user 为用户消息，ai 为助手消息 */
  role: "user" | "ai";
  /** 消息文本内容 */
  content: string;
};

/** 预设快捷问题，帮助用户快速开始对话 */
const PRESET_QUESTIONS = [
  "什么是景泰蓝？",
  "苏绣和蜀绣有什么区别？",
  "什么是水拓画？",
  "非遗有哪些类别？",
];

/**
 * AIChatWidget 组件
 * 浮动在页面右下角的非遗问答助手聊天窗口
 */
export default function AIChatWidget() {
  // 消息列表，初始包含一条欢迎语
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "ai",
      content:
        "你好！我是非遗问答助手 🤖\n可以为你解答关于非物质文化遗产的问题。\n试试问我吧！",
    },
  ]);
  // 当前输入框文本
  const [input, setInput] = useState("");
  // 是否正在等待 AI 回复
  const [loading, setLoading] = useState(false);
  // 聊天窗口是否展开
  const [isOpen, setIsOpen] = useState(false);

  // 消息列表底部锚点，用于自动滚动
  const messagesEndRef = useRef<HTMLDivElement>(null);

  /**
   * 自动滚动到最新消息
   * 依赖 messages 和 loading 变化触发
   */
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  /**
   * 发送问题到 AI 问答接口
   *
   * 流程：
   * 1. 添加用户消息到列表
   * 2. 清空输入框，设置 loading=true
   * 3. 调用 POST /api/heritage/ask（带 stream: true）
   * 4. 根据响应类型处理：
   *    - text/plain：流式读取，逐块更新 AI 消息
   *    - application/json：解析完整回答（关键词检索 fallback）
   * 5. loading=false
   */
  async function sendQuestion(question: string) {
    const trimmed = question.trim();
    if (!trimmed || loading) return;

    // 添加用户消息
    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/heritage/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed, stream: true }),
      });

      const contentType = res.headers.get("content-type") || "";

      // 流式响应：逐块读取并实时更新消息
      if (
        contentType.includes("text/plain") ||
        contentType.includes("text/event-stream") ||
        contentType.includes("application/octet-stream")
      ) {
        // 先添加空的 AI 消息占位，后续逐块填充
        setMessages((prev) => [...prev, { role: "ai", content: "" }]);
        const reader = res.body?.getReader();
        const decoder = new TextDecoder();
        let accumulated = "";

        if (reader) {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            const chunk = decoder.decode(value, { stream: true });
            accumulated += chunk;
            // 实时更新最后一条 AI 消息
            setMessages((prev) => {
              const updated = [...prev];
              updated[updated.length - 1] = {
                role: "ai",
                content: accumulated,
              };
              return updated;
            });
          }
        }

        // 流式内容为空时显示 fallback 文案
        if (!accumulated) {
          setMessages((prev) => {
            const updated = [...prev];
            updated[updated.length - 1] = {
              role: "ai",
              content: "抱歉，我暂时无法回答这个问题，请稍后再试。",
            };
            return updated;
          });
        }
      } else {
        // JSON 响应（关键词检索 fallback 模式）
        const json = await res.json();
        // ok() 返回格式为 { code: 200, data: { answer, matched, source }, meta }
        const answer =
          json?.data?.answer ??
          "抱歉，我暂时无法回答这个问题，请稍后再试。";
        setMessages((prev) => [...prev, { role: "ai", content: answer }]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "ai", content: "网络异常，请稍后重试。" },
      ]);
    } finally {
      setLoading(false);
    }
  }

  /** 表单提交处理 */
  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    sendQuestion(input);
  }

  /** 键盘事件：Enter 发送（不含 Shift）
   * Shift+Enter 允许换行输入
   */
  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendQuestion(input);
    }
  }

  return (
    <>
      {/* 浮动触发按钮 */}
      <div className="group fixed bottom-6 right-6 z-50">
        {/* 脉冲动画环（仅按钮收起时显示，吸引用户注意） */}
        {!isOpen && (
          <span className="absolute inset-0 animate-ping rounded-full bg-[#C07B1A] opacity-30" />
        )}
        <button
          onClick={() => setIsOpen(!isOpen)}
          aria-label={isOpen ? "关闭非遗问答助手" : "打开非遗问答助手"}
          className="relative flex h-16 w-16 items-center justify-center rounded-full bg-[#18120E] text-3xl shadow-xl transition-all duration-300 hover:scale-110 hover:shadow-2xl"
        >
          {isOpen ? "✕" : "🤖"}
        </button>
        {/* Tooltip 提示（按钮收起时 hover 显示） */}
        {!isOpen && (
          <span className="pointer-events-none absolute right-full top-1/2 mr-3 -translate-y-1/2 whitespace-nowrap rounded-lg bg-[#18120E] px-3 py-1.5 text-xs text-white opacity-0 shadow-lg transition-opacity duration-300 group-hover:opacity-100">
            非遗问答助手
          </span>
        )}
      </div>

      {/* 聊天窗口 */}
      {isOpen && (
        <div className="fixed bottom-24 right-6 z-50 flex h-[520px] w-[380px] flex-col overflow-hidden rounded-2xl border border-black/5 bg-white shadow-2xl">
          {/* 顶部标题栏 */}
          <div className="flex items-center justify-between bg-[#18120E] px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-xl">🤖</span>
              <span className="font-serif text-base font-semibold text-white">
                非遗 AI 问答助手
              </span>
            </div>
            <div className="flex items-center gap-3">
              <Link
                href="/ai-chat"
                className="text-xs text-[#F9F5EF]/60 transition hover:text-[#F9F5EF]"
              >
                全屏 →
              </Link>
              <button
                onClick={() => setIsOpen(false)}
                aria-label="关闭"
                className="flex h-7 w-7 items-center justify-center rounded-full text-white/70 transition hover:bg-white/10 hover:text-white"
              >
                ✕
              </button>
            </div>
          </div>

          {/* 消息列表区域（可滚动） */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-[#F9F5EF] px-4 py-4">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "rounded-br-md bg-blue-500 text-white"
                      : "rounded-bl-md bg-white text-[#18120E] shadow-sm"
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}

            {/* 加载状态：正在思考动画 */}
            {loading && (
              <div className="flex justify-start">
                <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md bg-white px-4 py-3 shadow-sm">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-[#7A6E64] [animation-delay:-0.3s]"></span>
                  <span className="h-2 w-2 animate-bounce rounded-full bg-[#7A6E64] [animation-delay:-0.15s]"></span>
                  <span className="h-2 w-2 animate-bounce rounded-full bg-[#7A6E64]"></span>
                  <span className="ml-1 text-xs text-[#7A6E64]">正在思考...</span>
                </div>
              </div>
            )}

            {/* 滚动锚点 */}
            <div ref={messagesEndRef} />
          </div>

          {/* 预设问题快捷按钮区域 */}
          <div className="flex flex-wrap gap-1.5 border-t border-black/5 bg-white px-3 pt-2.5">
            {PRESET_QUESTIONS.map((q) => (
              <button
                key={q}
                onClick={() => sendQuestion(q)}
                disabled={loading}
                className="rounded-full bg-[#F9F5EF] px-2.5 py-1 text-xs text-[#7A6E64] transition hover:bg-amber/10 hover:text-amber-dark disabled:cursor-not-allowed disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>

          {/* 底部输入框 + 发送按钮 */}
          <form
            onSubmit={handleSubmit}
            className="flex items-end gap-2 border-t border-black/5 bg-white p-3"
          >
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="输入你的问题..."
              rows={1}
              disabled={loading}
              className="max-h-24 flex-1 resize-none rounded-xl border border-black/10 bg-[#F9F5EF] px-3 py-2 text-sm text-[#18120E] outline-none transition placeholder:text-[#7A6E64]/50 focus:border-amber focus:bg-white disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="发送"
              className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-[#18120E] text-white transition hover:bg-[#2A2018] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {/* 发送图标 */}
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4"
              >
                <path d="m22 2-7 20-4-9-9-4Z" />
                <path d="M22 2 11 13" />
              </svg>
            </button>
          </form>
        </div>
      )}
    </>
  );
}

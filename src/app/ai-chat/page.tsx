/**
 * AI 非遗问答助手 - 全页面聊天界面
 *
 * 功能：
 * 1. 全页面 AI 问答聊天布局，替代浮窗的紧凑视图
 * 2. 调用 POST /api/heritage/ask 接口，支持流式与 JSON 两种响应
 * 3. 左侧侧边栏展示聊天历史记录（localStorage 持久化），支持新建/恢复/清空
 * 4. 底部输入框上方放置快捷问题 chips，桌面端和移动端均显示
 * 5. 流式响应：Content-Type 为 text/plain 时逐块读取实时渲染
 * 6. 自动滚动到最新消息、Enter 发送 / Shift+Enter 换行
 * 7. 加载中显示"正在思考..."动画
 *
 * 设计说明：
 * - 客户端组件（"use client"），通过 Navbar 复用全局导航
 * - 使用项目配色：背景 paper(#F9F5EF)、文字 ink(#18120E)、主题 amber(#C07B1A)、绿色 teal(#1A6B5A)
 * - 消息区域使用 whitespace-pre-wrap 保留 AI 回复中的换行格式
 * - 移动端侧边栏通过遮罩 + 滑入动画实现，桌面端始终显示
 */

"use client";

import { useState, useRef, useEffect } from "react";
import Navbar from "@/components/layout/navbar";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** 聊天消息类型 */
type Message = {
  /** 消息角色：user 为用户消息，ai 为助手消息 */
  role: "user" | "ai";
  /** 消息文本内容 */
  content: string;
};

/** 聊天会话类型（用于历史记录持久化） */
type ChatSession = {
  /** 会话唯一 ID */
  id: string;
  /** 会话标题（取自第一句用户问题，截断 30 字） */
  title: string;
  /** 该会话的全部消息 */
  messages: Message[];
  /** 创建时间戳（毫秒） */
  createdAt: number;
};

/** 预设快捷问题，帮助用户快速开始对话 */
const PRESET_QUESTIONS = [
  "什么是景泰蓝？",
  "苏绣和蜀绣有什么区别？",
  "介绍水拓画技艺",
  "非遗有哪些主要类别？",
];

/** localStorage 存储键 */
const CHAT_HISTORY_KEY = "ai-chat-history";

/** 欢迎消息常量 */
const WELCOME_MESSAGE: Message = {
  role: "ai",
  content:
    "你好！我是非遗问答助手 🤖\n可以为你解答关于非物质文化遗产的问题。\n试试问我吧！",
};

/**
 * 格式化时间戳为简短显示文本
 * - 当天：显示 HH:MM
 * - 非当天：显示 MM/DD
 */
function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  if (isToday) {
    return date.toLocaleTimeString("zh-CN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  return date.toLocaleDateString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
  });
}

/**
 * AIChatPage 组件
 * 全页面非遗问答助手聊天界面，支持历史记录管理
 */
export default function AIChatPage() {
  // 消息列表，初始包含一条欢迎语
  const [messages, setMessages] = useState<Message[]>([WELCOME_MESSAGE]);
  // 当前输入框文本
  const [input, setInput] = useState("");
  // 是否正在等待 AI 回复
  const [loading, setLoading] = useState(false);
  // 历史会话列表
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  // 当前会话 ID（null 表示新对话尚未开始）
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  // 移动端侧边栏开关
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // 当前会话 ID 的 ref，避免 sendQuestion 中闭包捕获过期值
  const currentSessionIdRef = useRef<string | null>(null);
  // 消息列表底部锚点，用于自动滚动
  const messagesEndRef = useRef<HTMLDivElement>(null);
  // 输入框引用，用于发送后重新聚焦
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  /**
   * 从 localStorage 加载历史会话
   * 仅在组件挂载时执行一次
   */
  useEffect(() => {
    try {
      const stored = localStorage.getItem(CHAT_HISTORY_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as ChatSession[];
        if (Array.isArray(parsed)) {
          setSessions(parsed);
        }
      }
    } catch {
      // 忽略损坏的数据
    }
  }, []);

  /**
   * 自动滚动到最新消息
   * 依赖 messages 和 loading 变化触发
   */
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  /**
   * 当消息变化时，自动保存当前会话到 localStorage
   *
   * 逻辑：
   * - 仅当存在用户消息时才保存（跳过纯欢迎语状态）
   * - 通过 currentSessionIdRef 获取当前会话 ID（在 sendQuestion 中同步设置）
   * - 新会话插入到列表头部，已有会话更新消息内容
   */
  useEffect(() => {
    const hasUserMessage = messages.some((m) => m.role === "user");
    if (!hasUserMessage) return;

    const sessionId = currentSessionIdRef.current;
    if (!sessionId) return;

    setSessions((prevSessions) => {
      const firstUserMsg = messages.find((m) => m.role === "user");
      const title = firstUserMsg
        ? firstUserMsg.content.slice(0, 30)
        : "新对话";

      const existing = prevSessions.find((s) => s.id === sessionId);
      let updated: ChatSession[];
      if (!existing) {
        updated = [
          { id: sessionId, title, messages, createdAt: Date.now() },
          ...prevSessions,
        ];
      } else {
        updated = prevSessions.map((s) =>
          s.id === sessionId ? { ...s, title, messages } : s,
        );
      }

      try {
        localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(updated));
      } catch {
        // 忽略存储错误（如配额超限）
      }

      return updated;
    });
  }, [messages]);

  /**
   * 发送问题到 AI 问答接口
   *
   * 流程：
   * 1. 若当前无会话 ID，生成新会话 ID 并同步到 ref 和 state
   * 2. 添加用户消息到列表
   * 3. 清空输入框，设置 loading=true
   * 4. 调用 POST /api/heritage/ask（带 stream: true）
   * 5. 根据响应类型处理：
   *    - text/plain：流式读取，逐块更新 AI 消息
   *    - application/json：解析完整回答（data.data.answer）或错误信息
   * 6. loading=false
   */
  async function sendQuestion(question: string) {
    const trimmed = question.trim();
    if (!trimmed || loading) return;

    // 若当前无会话，生成新会话 ID（同步设置 ref，避免 effect 中获取到 null）
    if (!currentSessionIdRef.current) {
      currentSessionIdRef.current = `session-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`;
      setCurrentSessionId(currentSessionIdRef.current);
    }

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
        // JSON 响应：解析成功回答或错误信息
        const json = await res.json();
        if (!res.ok) {
          // 错误响应：fail() 返回 { code, error: { message }, meta }
          const errMsg =
            json?.error?.message ?? "服务暂时不可用，请稍后重试。";
          setMessages((prev) => [
            ...prev,
            { role: "ai", content: `⚠️ ${errMsg}` },
          ]);
        } else {
          // 成功响应：ok() 返回 { code: 200, data: { answer }, meta }
          const answer =
            json?.data?.answer ??
            "抱歉，我暂时无法回答这个问题，请稍后再试。";
          setMessages((prev) => [...prev, { role: "ai", content: answer }]);
        }
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "ai", content: "网络异常，请稍后重试。" },
      ]);
    } finally {
      setLoading(false);
      // 发送完成后重新聚焦输入框
      textareaRef.current?.focus();
    }
  }

  /** 新建对话：重置消息和会话 ID */
  function createNewSession() {
    currentSessionIdRef.current = null;
    setCurrentSessionId(null);
    setMessages([WELCOME_MESSAGE]);
    setInput("");
    setSidebarOpen(false);
    textareaRef.current?.focus();
  }

  /** 恢复历史会话：加载该会话的消息并设为当前会话 */
  function loadSession(session: ChatSession) {
    currentSessionIdRef.current = session.id;
    setCurrentSessionId(session.id);
    setMessages(session.messages.length > 0 ? session.messages : [WELCOME_MESSAGE]);
    setSidebarOpen(false);
  }

  /** 清空全部历史记录：删除 localStorage 数据并重置状态 */
  function clearHistory() {
    setSessions([]);
    currentSessionIdRef.current = null;
    setCurrentSessionId(null);
    try {
      localStorage.removeItem(CHAT_HISTORY_KEY);
    } catch {
      // 忽略存储错误
    }
    setMessages([WELCOME_MESSAGE]);
    setSidebarOpen(false);
  }

  /** 表单提交处理 */
  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    sendQuestion(input);
  }

  /**
   * 键盘事件：Enter 发送（不含 Shift）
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
      <Navbar />
      {/* 主容器：占满导航栏以下的剩余视口高度 */}
      <div className="flex h-[calc(100vh-4rem)] overflow-hidden bg-paper">
        {/* 移动端遮罩层：点击关闭侧边栏 */}
        {sidebarOpen && (
          <div
            className="fixed bottom-0 left-0 right-0 top-16 z-30 bg-ink/30 backdrop-blur-sm md:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* 左侧侧边栏：聊天历史记录 */}
        <aside
          className={`fixed bottom-0 left-0 top-16 z-40 flex w-72 flex-shrink-0 flex-col border-r border-ink/8 bg-white/95 transition-transform duration-300 md:static md:z-auto md:translate-x-0 md:bg-white/60 ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {/* 顶部：新建对话按钮 + 历史记录标题 */}
          <div className="flex-shrink-0 border-b border-ink/5 px-4 pb-3 pt-4">
            <button
              onClick={createNewSession}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white transition hover:bg-ink/90"
            >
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
                <path d="M12 5v14M5 12h14" />
              </svg>
              新建对话
            </button>
            <h2 className="mt-3 font-serif text-sm font-semibold text-ink">
              历史记录
            </h2>
          </div>

          {/* 中间：历史会话列表（可滚动） */}
          <div className="flex-1 space-y-1.5 overflow-y-auto px-3 py-3">
            {sessions.length === 0 ? (
              <div className="px-2 py-8 text-center text-xs text-muted">
                暂无历史记录
              </div>
            ) : (
              sessions.map((session) => (
                <button
                  key={session.id}
                  onClick={() => loadSession(session)}
                  className={`group flex w-full flex-col gap-1 rounded-lg px-3 py-2.5 text-left transition ${
                    currentSessionId === session.id
                      ? "bg-amber-glow"
                      : "hover:bg-ink/5"
                  }`}
                >
                  <span
                    className={`line-clamp-1 text-sm leading-snug ${
                      currentSessionId === session.id
                        ? "font-medium text-amber-dark"
                        : "text-ink"
                    }`}
                  >
                    {session.title}
                  </span>
                  <span className="text-xs text-muted">
                    {formatTime(session.createdAt)}
                  </span>
                </button>
              ))
            )}
          </div>

          {/* 底部：清空历史按钮 */}
          <div className="flex-shrink-0 border-t border-ink/5 px-4 py-3">
            <button
              onClick={clearHistory}
              disabled={sessions.length === 0}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-ink/10 px-3 py-2 text-xs text-muted transition hover:border-vermilion/40 hover:text-vermilion disabled:cursor-not-allowed disabled:opacity-40"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3.5 w-3.5"
              >
                <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              </svg>
              清空历史
            </button>
          </div>
        </aside>

        {/* 主聊天区域 */}
        <main className="flex min-w-0 flex-1 flex-col">
          {/* 顶部标题区 */}
          <header className="flex-shrink-0 border-b border-ink/8 bg-white/60 px-4 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              {/* 移动端侧边栏开关按钮 */}
              <button
                onClick={() => setSidebarOpen(true)}
                className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg border border-ink/10 bg-paper text-ink transition hover:bg-ink/5 md:hidden"
                aria-label="打开历史记录"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-5 w-5"
                >
                  <path d="M3 12h18M3 6h18M3 18h18" />
                </svg>
              </button>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink text-xl">
                🤖
              </span>
              <div>
                <h1 className="font-serif text-lg font-bold text-ink">
                  AI 非遗问答助手
                </h1>
                <p className="text-xs text-muted">
                  智能解答非物质文化遗产相关问题 · 支持流式实时回复
                </p>
              </div>
            </div>
          </header>

          {/* 消息列表区域（可滚动） */}
          <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
            <div className="mx-auto flex max-w-6xl flex-col gap-4 xl:max-w-7xl">
              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  {msg.role === "ai" && (
                    <span className="mr-2.5 mt-1 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-ink text-base">
                      🤖
                    </span>
                  )}
                  <div
                    className={`rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                      msg.role === "user"
                        ? "max-w-[80%] rounded-br-md bg-amber text-white"
                        : "max-w-[88%] rounded-bl-md bg-white text-ink"
                    }`}
                  >
                    {msg.role === "ai" ? (
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          h1: ({ node, ...props }) => (
                            <h1 className="mb-2 mt-3 text-base font-bold" {...props} />
                          ),
                          h2: ({ node, ...props }) => (
                            <h2 className="mb-2 mt-3 text-base font-bold" {...props} />
                          ),
                          h3: ({ node, ...props }) => (
                            <h3 className="mb-1 mt-2 text-sm font-bold" {...props} />
                          ),
                          p: ({ node, ...props }) => (
                            <p className="mb-2 last:mb-0" {...props} />
                          ),
                          ul: ({ node, ...props }) => (
                            <ul className="mb-2 ml-4 list-disc space-y-1" {...props} />
                          ),
                          ol: ({ node, ...props }) => (
                            <ol className="mb-2 ml-4 list-decimal space-y-1" {...props} />
                          ),
                          li: ({ node, ...props }) => (
                            <li className="text-sm" {...props} />
                          ),
                          strong: ({ node, ...props }) => (
                            <strong className="font-bold" {...props} />
                          ),
                          em: ({ node, ...props }) => (
                            <em className="italic" {...props} />
                          ),
                          // react-markdown v10 不再传入 inline 属性：
                          // 行内代码无 className 且为单行；块级代码由外层 <pre> 包裹。
                          code: ({ node, className, children, ...props }) => {
                            const content = String(children ?? "");
                            const isInline = !className && !content.includes("\n");
                            return isInline ? (
                              <code
                                className="rounded bg-black/10 px-1 py-0.5 text-xs"
                                {...props}
                              >
                                {children}
                              </code>
                            ) : (
                              <code className={className} {...props}>
                                {children}
                              </code>
                            );
                          },
                          pre: ({ node, ...props }) => (
                            <pre
                              className="mb-2 overflow-x-auto rounded-lg bg-black/10 p-3"
                              {...props}
                            />
                          ),
                          blockquote: ({ node, ...props }) => (
                            <blockquote
                              className="mb-2 border-l-2 border-amber/40 pl-3 italic"
                              {...props}
                            />
                          ),
                          a: ({ node, ...props }) => (
                            <a
                              className="text-amber underline hover:no-underline"
                              target="_blank"
                              rel="noopener noreferrer"
                              {...props}
                            />
                          ),
                          table: ({ node, ...props }) => (
                            <table className="mb-2 border-collapse" {...props} />
                          ),
                          th: ({ node, ...props }) => (
                            <th
                              className="border border-black/20 px-2 py-1 font-bold"
                              {...props}
                            />
                          ),
                          td: ({ node, ...props }) => (
                            <td className="border border-black/20 px-2 py-1" {...props} />
                          ),
                          img: ({ node, ...props }) => (
                            <img className="max-w-full rounded-lg" {...props} />
                          ),
                        }}
                      >
                        {msg.content}
                      </ReactMarkdown>
                    ) : (
                      <div className="whitespace-pre-wrap">{msg.content}</div>
                    )}
                  </div>
                </div>
              ))}

              {/* 加载状态：正在思考动画 */}
              {loading && (
                <div className="flex justify-start">
                  <span className="mr-2.5 mt-1 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-ink text-base">
                    🤖
                  </span>
                  <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md bg-white px-4 py-3.5 shadow-sm">
                    <span className="h-2 w-2 animate-bounce rounded-full bg-muted [animation-delay:-0.3s]"></span>
                    <span className="h-2 w-2 animate-bounce rounded-full bg-muted [animation-delay:-0.15s]"></span>
                    <span className="h-2 w-2 animate-bounce rounded-full bg-muted"></span>
                    <span className="ml-1 text-xs text-muted">正在思考...</span>
                  </div>
                </div>
              )}

              {/* 滚动锚点 */}
              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* 底部输入区（固定在底部） */}
          <footer className="flex-shrink-0 border-t border-ink/8 bg-white/80 px-4 py-4 backdrop-blur sm:px-6">
            {/* 快捷问题 chips（桌面端和移动端均显示） */}
            <div className="mx-auto flex max-w-6xl flex-wrap gap-2 pb-2 xl:max-w-7xl">
              {PRESET_QUESTIONS.map((q) => (
                <button
                  key={q}
                  onClick={() => sendQuestion(q)}
                  disabled={loading}
                  className="flex-shrink-0 whitespace-nowrap rounded-full border border-ink/10 bg-paper px-3 py-1 text-xs text-muted transition hover:border-amber/40 hover:text-amber-dark disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
            <form
              onSubmit={handleSubmit}
              className="mx-auto flex max-w-6xl items-end gap-3 xl:max-w-7xl"
            >
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="输入你的问题，Enter 发送，Shift+Enter 换行..."
                rows={1}
                disabled={loading}
                className="max-h-32 min-h-[48px] flex-1 resize-none rounded-2xl border border-ink/10 bg-paper px-4 py-3 text-sm text-ink outline-none transition placeholder:text-muted/60 focus:border-amber focus:bg-white disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="发送"
                className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-ink text-white transition hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-40"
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
                  className="h-5 w-5"
                >
                  <path d="m22 2-7 20-4-9-9-4Z" />
                  <path d="M22 2 11 13" />
                </svg>
              </button>
            </form>
            <p className="mx-auto mt-2 max-w-6xl text-center text-xs text-muted/70 xl:max-w-7xl">
              AI 回复基于非遗数据库与大语言模型生成，仅供参考
            </p>
          </footer>
        </main>
      </div>
    </>
  );
}

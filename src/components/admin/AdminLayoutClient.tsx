"use client";

import { useState } from "react";
import AdminSidebar from "@/components/admin/AdminSidebar";

/**
 * 管理后台布局客户端组件
 *
 * 职责：
 * 1. 处理移动端侧边栏抽屉的开关状态
 * 2. 桌面端固定显示侧边栏，移动端通过汉堡按钮触发抽屉
 * 3. 移动端顶部显示标题栏（含汉堡按钮和"管理后台"标题）
 *
 * 设计说明：服务端鉴权逻辑保留在 admin/layout.tsx 中，
 * 本组件仅负责布局 UI 和交互状态。
 */
export default function AdminLayoutClient({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-[#F9F5EF]">
      {/* 桌面端：固定侧边栏 */}
      <div className="hidden md:flex">
        <AdminSidebar />
      </div>

      {/* 移动端：抽屉式侧边栏 */}
      {sidebarOpen && (
        <>
          {/* 遮罩层 */}
          <div
            className="fixed inset-0 z-50 bg-black/40 md:hidden"
            onClick={() => setSidebarOpen(false)}
          />
          {/* 侧边栏面板：从左侧滑入 */}
          <div className="fixed left-0 top-0 z-50 flex h-full md:hidden">
            <AdminSidebar onNavigate={() => setSidebarOpen(false)} />
          </div>
        </>
      )}

      {/* 内容区 */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* 移动端标题栏 */}
        <header className="flex h-14 items-center gap-3 border-b border-[rgba(24,18,14,0.08)] bg-[#FAF7F2] px-4 md:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg p-2 text-[#18120E] transition hover:bg-[rgba(24,18,14,0.06)]"
            aria-label="打开菜单"
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
          <span className="font-serif text-lg font-bold text-[#18120E]">
            管理后台
          </span>
        </header>

        <main className="flex-1 overflow-auto">{children}</main>
      </div>
    </div>
  );
}

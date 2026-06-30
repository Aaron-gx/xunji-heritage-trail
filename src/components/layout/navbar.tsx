/**
 * 导航栏组件
 * 功能：提供全局导航、下拉菜单、认证状态展示
 * 设计说明：采用 sticky 定位实现顶部吸顶，使用 CSS 变量保持配色一致性
 */

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/auth-context";

/** 用户信息类型 */
type NavUser = {
  displayName: string; // 用户显示名称
  role?: string; // 用户角色，如 "admin"
};

/** 下拉菜单标识，null 表示无菜单打开 */
type DropdownKey = "play" | "explore" | "workshop" | "community" | null;

/**
 * 下拉菜单配置数据
 * 设计说明：将菜单配置抽取为静态数组，便于维护和扩展
 * key 用于标识当前展开的菜单项
 */
const dropdowns: { key: DropdownKey; label: string; items: { href: string; label: string; icon: string; desc: string }[] }[] = [
  {
    key: "play",
    label: "答题",
    items: [
      { href: "/play", label: "开始答题", icon: "🎯", desc: "单人闯关" },
      { href: "/multi", label: "多人对战", icon: "👥", desc: "实时 PK" },
      { href: "/leaderboard", label: "排行榜", icon: "🏆", desc: "全省排名" },
    ],
  },
  {
    key: "explore",
    label: "探索",
    items: [
      { href: "/heritagelibrary", label: "非遗库", icon: "📚", desc: "全部非遗项目" },
      { href: "/ai-chat", label: "AI 问答", icon: "🤖", desc: "智能问答" },
      { href: "/solar-terms", label: "节气专题", icon: "🌿", desc: "时令非遗" },
      { href: "/culture-canvas", label: "太极功夫", icon: "🥋", desc: "武形八式" },
      { href: "/routes", label: "文旅路线", icon: "🧭", desc: "非遗旅行" },
      { href: "/heritage/graph", label: "知识图谱", icon: "🕸️", desc: "多维关联" },
      { href: "/map", label: "省份闯关", icon: "🗺️", desc: "解锁全国地图" },
    ],
  },
  {
    key: "workshop",
    label: "工坊",
    items: [
      { href: "/qishan", label: "漆扇工坊", icon: "🎨", desc: "手工体验" },
      { href: "/umbrella", label: "油纸伞工坊", icon: "☂️", desc: "亲手绘制" },
    ],
  },
  {
    key: "community",
    label: "社区",
    items: [
      { href: "/community", label: "非遗社区", icon: "💬", desc: "分享交流" },
      { href: "/community?category=作品", label: "作品画廊", icon: "🖼️", desc: "工坊作品" },
      { href: "/community/create", label: "发帖", icon: "✍️", desc: "发布内容" },
      { href: "/create", label: "我来出题", icon: "📝", desc: "UGC共创" },
      { href: "/badges", label: "徽章图鉴", icon: "🏅", desc: "收集成就" },
    ],
  },
];

/**
 * Navbar 组件 - 全局导航栏
 * 功能：展示 Logo、下拉菜单、管理入口、登录/退出按钮
 * 交互：鼠标悬停展开下拉菜单，点击外部区域关闭
 * 状态：open 控制当前展开的下拉菜单
 */
export default function Navbar() {
  const router = useRouter();
  const { user, setUser } = useAuth();
  const [open, setOpen] = useState<DropdownKey>(null); // 当前展开的下拉菜单标识
  const [mobileOpen, setMobileOpen] = useState(false); // 移动端抽屉菜单是否打开

  /**
   * 退出登录
   * 设计说明：先调用服务端接口清除 session，再清空客户端用户状态
   */
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null); // 清空认证上下文
    router.push("/");
    router.refresh();
  }

  return (
    <>
    {/**
     * 下拉菜单伪元素修复
     * 设计说明：添加 10px 透明区域防止鼠标从按钮移动到菜单时意外关闭
     */}
    <style dangerouslySetInnerHTML={{ __html: `
      .nav-dd::after {
        content: '';
        position: absolute;
        top: 100%;
        left: 0;
        right: 0;
        height: 10px;
      }
    ` }} />
    {/* 主导航栏：sticky 定位实现吸顶，backdrop-blur 毛玻璃效果 */}
    <nav className="sticky top-0 z-50 border-b border-[rgba(24,18,14,0.08)] bg-[#F9F5EF]/92 backdrop-blur">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          <Link href="/" prefetch className="flex items-center space-x-2">
            <img src="/logo.png" alt="寻迹" className="h-10 w-10 rounded-full object-cover" />
            <span className="font-serif text-xl font-bold text-[#18120E]">寻迹</span>
          </Link>

          <div className="hidden items-center gap-1 md:flex">
            {dropdowns.map((group) => (
              <div
                key={group.key}
                className="nav-dd relative"
                onMouseEnter={() => setOpen(group.key)}
                onMouseLeave={() => setOpen(null)}
              >
                <button
                  type="button"
                  className={`flex items-center gap-1 rounded-lg px-3 py-2 text-sm transition-colors ${
                    open === group.key
                      ? "bg-[rgba(24,18,14,0.06)] text-[#18120E]"
                      : "text-[#7A6E64] hover:bg-[rgba(24,18,14,0.04)] hover:text-[#18120E]"
                  }`}
                >
                  {group.label}
                  <svg
                    width="10"
                    height="6"
                    viewBox="0 0 10 6"
                    fill="none"
                    className={`transition-transform duration-200 ${open === group.key ? "rotate-180" : ""}`}
                  >
                    <path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>

                <div
                  className={`absolute left-1/2 top-full z-50 mt-2 w-56 -translate-x-1/2 rounded-xl border border-[rgba(24,18,14,0.08)] bg-white p-1.5 shadow-[0_16px_48px_rgba(24,18,14,0.12)] transition-all duration-200 ${
                    open === group.key
                      ? "visible opacity-100"
                      : "invisible opacity-0"
                  }`}
                >
                  {group.items.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch
                      className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-[rgba(24,18,14,0.04)]"
                    >
                      <span className="text-lg">{item.icon}</span>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#18120E]">{item.label}</div>
                        <div className="text-xs text-[#7A6E64]">{item.desc}</div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            ))}

            {user?.role === "admin" ? (
              <Link
                href="/admin"
                prefetch
                className="rounded-lg px-3 py-2 text-sm text-[#7A6E64] transition-colors hover:bg-[rgba(24,18,14,0.04)] hover:text-[#18120E]"
              >
                管理
              </Link>
            ) : null}
          </div>

          {/**
           * 认证状态区
           * 设计说明：根据用户登录状态显示不同的按钮，已登录显示用户名+退出，未登录显示登录按钮
           * 响应式：移动端隐藏"个人中心"（移入抽屉菜单），仅显示登录/退出按钮
           */}
          <div className="flex items-center space-x-3">
            {/* 移动端汉堡菜单按钮 */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-[#18120E] transition hover:bg-[rgba(24,18,14,0.06)] md:hidden"
              aria-label="打开菜单"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
            {user ? (
              <button
                type="button"
                onClick={logout}
                className="rounded-full border border-[rgba(24,18,14,0.12)] bg-white px-4 py-2 text-sm text-[#18120E] transition hover:border-[#18120E]"
              >
                {user.displayName} · 退出
              </button>
            ) : (
              <Link
                href="/login"
                prefetch
                className="rounded-full border border-[rgba(24,18,14,0.12)] bg-white px-4 py-2 text-sm text-[#18120E] transition hover:border-[#18120E]"
              >
                登录
              </Link>
            )}
            <Link
              href="/profile"
              prefetch
              className="hidden rounded-full border border-[rgba(24,18,14,0.12)] bg-white px-4 py-2 text-sm text-[#18120E] transition hover:border-[#18120E] md:inline-flex"
            >
              个人中心
            </Link>
          </div>
        </div>
      </div>
    </nav>

    {/**
     * 移动端抽屉式导航菜单
     * 设计说明：移动端（md 以下）通过汉堡按钮触发，包含所有导航分组、管理入口和个人中心
     * 交互：点击遮罩或菜单项后自动关闭
     */}
    {mobileOpen && (
      <>
        {/* 遮罩层 */}
        <div
          className="fixed inset-0 z-50 bg-black/40 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
        {/* 菜单面板 */}
        <div className="fixed right-0 top-0 z-50 h-full w-80 max-w-[85vw] overflow-y-auto bg-[#F9F5EF] shadow-2xl md:hidden">
          {/* 头部：标题 + 关闭按钮 */}
          <div className="flex items-center justify-between border-b border-[rgba(24,18,14,0.08)] px-5 py-4">
            <span className="font-serif text-lg font-bold text-[#18120E]">菜单</span>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg p-1.5 text-[#7A6E64] transition hover:bg-[rgba(24,18,14,0.06)]"
              aria-label="关闭菜单"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
          {/* 导航分组：手风琴式展示所有导航项 */}
          <div className="p-3">
            {dropdowns.map((group) => (
              <div key={group.key} className="mb-4">
                <div className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-[#7A6E64]">
                  {group.label}
                </div>
                {group.items.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-3 rounded-lg px-3 py-2.5 transition hover:bg-[rgba(24,18,14,0.04)]"
                  >
                    <span className="text-lg">{item.icon}</span>
                    <div>
                      <div className="text-sm font-medium text-[#18120E]">{item.label}</div>
                      <div className="text-xs text-[#7A6E64]">{item.desc}</div>
                    </div>
                  </Link>
                ))}
              </div>
            ))}
            {/* 管理后台入口（仅 admin 可见） */}
            {user?.role === "admin" && (
              <Link
                href="/admin"
                prefetch
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-3 rounded-lg px-3 py-2.5 transition hover:bg-[rgba(24,18,14,0.04)]"
              >
                <span className="text-lg">⚙️</span>
                <span className="text-sm font-medium text-[#18120E]">管理后台</span>
              </Link>
            )}
            {/* 个人中心入口（移动端从顶部导航栏移入抽屉） */}
            <Link
              href="/profile"
              prefetch
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 transition hover:bg-[rgba(24,18,14,0.04)]"
            >
              <span className="text-lg">👤</span>
              <span className="text-sm font-medium text-[#18120E]">个人中心</span>
            </Link>
          </div>
        </div>
      </>
    )}
    </>
  );
}

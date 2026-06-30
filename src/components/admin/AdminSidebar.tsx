"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** 侧边栏导航项配置 */
const navItems = [
  { href: "/admin", label: "仪表盘", icon: "📊" },
  { href: "/admin/users", label: "用户管理", icon: "👥" },
  { href: "/admin/ai-config", label: "AI 配置", icon: "🤖" },
  { href: "/admin/settings", label: "系统设置", icon: "⚙️" },
];

/**
 * 管理后台侧边栏组件
 * 使用 usePathname 判断当前路由，高亮激活项
 *
 * @param onNavigate - 点击导航项后的回调（移动端用于关闭抽屉）
 */
export default function AdminSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <aside className="flex w-60 flex-shrink-0 flex-col border-r border-[rgba(24,18,14,0.08)] bg-[#FAF7F2]">
      {/* Logo 区域 */}
      <div className="flex h-16 items-center gap-2 border-b border-[rgba(24,18,14,0.08)] px-6">
        <span className="text-xl">🏛️</span>
        <span className="text-lg font-bold text-[#18120E]">寻迹管理</span>
      </div>

      {/* 导航菜单 */}
      <nav className="flex-1 py-4">
        {navItems.map((item) => {
          const isActive =
            item.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch
              onClick={onNavigate}
              className={`flex items-center gap-3 px-6 py-3 text-sm transition-colors ${
                isActive
                  ? "bg-[rgba(192,123,26,0.1)] font-medium text-[#C07B1A]"
                  : "text-[#7A6E64] hover:bg-[rgba(24,18,14,0.04)] hover:text-[#18120E]"
              }`}
            >
              <span className="text-base">{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* 返回前台链接 */}
      <div className="border-t border-[rgba(24,18,14,0.08)] p-4">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[#7A6E64] transition-colors hover:bg-[rgba(24,18,14,0.04)] hover:text-[#18120E]"
        >
          <span>←</span>
          <span>返回前台</span>
        </Link>
      </div>
    </aside>
  );
}

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import AdminLayoutClient from "@/components/admin/AdminLayoutClient";

/**
 * 管理后台共享布局
 *
 * 职责：
 * 1. 服务端鉴权：检查用户是否登录且角色为 admin
 * 2. 提供侧边栏 + 内容区的两栏布局（委托给 AdminLayoutClient 处理响应式交互）
 * 3. 非 admin 用户重定向到登录页
 *
 * 设计说明：鉴权逻辑必须在服务端执行（依赖 cookie），
 * 布局 UI 的交互状态（移动端抽屉开关）由客户端组件 AdminLayoutClient 管理。
 */
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role !== "admin") {
    redirect("/");
  }

  return <AdminLayoutClient>{children}</AdminLayoutClient>;
}

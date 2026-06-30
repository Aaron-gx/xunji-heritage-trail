/**
 * 客户端 Provider 包装器
 * 功能：将所有需要在客户端运行的 Provider 集中到一个组件中
 * 设计说明：Next.js 的 App Router 默认使用 SSR，需要 "use client" 标记才能使用 React Context
 *          这个文件作为 layout.tsx 与子组件之间的桥梁
 */

"use client";

import { AuthProvider } from "@/components/auth-context";

/**
 * ClientProviders 组件
 * 功能：包裹所有客户端 Provider（AuthProvider 等）
 * 用法：<ClientProviders><App /></ClientProviders>
 */
export default function ClientProviders({ children }: { children: React.ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>;
}

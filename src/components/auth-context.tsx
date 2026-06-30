/**
 * 认证上下文 Provider
 * 功能：管理全局用户认证状态，提供 user、loading、setUser
 * 设计说明：使用 Context 实现跨组件共享认证状态，避免 prop drilling
 */

"use client";

import { createContext, useContext, useEffect, useState } from "react";

/** 用户信息类型 */
type User = {
  id: string; // 用户唯一标识
  displayName: string; // 显示名称
  role: string; // 用户角色（admin/user）
  totalScore?: number; // 历史总分（可选）
  questionsAnswered?: number; // 已答题数（可选）
} | null; // null 表示未登录

/** 认证上下文值类型 */
type AuthContextValue = {
  user: User; // 当前登录用户，null 表示未登录
  loading: boolean; // 是否正在加载认证状态（初始化时为 true）
  setUser: (user: User) => void; // 更新用户状态的函数
};

// 创建上下文，默认值确保未被 Provider 包裹时不会报错
const AuthContext = createContext<AuthContextValue>({ user: null, loading: true, setUser: () => {} });

/**
 * useAuth - 自定义 Hook
 * 功能：简化认证上下文的消费，组件内直接 const { user, setUser } = useAuth() 即可
 */
export function useAuth() {
  return useContext(AuthContext);
}

/**
 * AuthProvider 组件
 * 功能：在应用根部包裹，初始化时调用 /api/auth/me 获取当前用户状态
 * 设计说明：loading 状态用于防止认证判断闪烁（如 SSR 与 CSR 结果不一致）
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User>(null);
  const [loading, setLoading] = useState(true); // 初始为 true，避免渲染闪烁

  /**
   * 组件挂载时请求当前用户信息
   * 使用 alive 标志防止组件卸载后更新状态（竞态条件防护）
   */
  useEffect(() => {
    let alive = true;
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null)) // 非 200 返回 null 表示未登录
      .then((payload) => {
        if (alive) setUser(payload?.data?.user ?? null);
      })
      .catch(() => {
        if (alive) setUser(null); // 网络错误视为未登录
      })
      .finally(() => {
        if (alive) setLoading(false); // 加载完成，允许渲染子组件
      });
    return () => { alive = false; }; // 组件卸载时标记
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

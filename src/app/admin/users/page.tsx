/**
 * 管理后台用户管理页面 - 编辑用户名/重置密码
 *
 * 功能：
 * 1. 从 API 获取用户列表并展示
 * 2. 支持修改用户的显示名称（displayName）
 * 3. 支持重置用户密码（留空则不修改）
 * 4. 支持创建新用户
 * 5. 显示用户的角色、答题数和总分信息
 *
 * 客户端组件（"use client"），需要管理表单状态和 API 交互。
 * 使用管理后台共享布局（admin/layout.tsx），无需自带 Navbar。
 */

"use client";

import { useEffect, useState } from "react";

/**
 * 管理后台用户数据结构
 */
type AdminUser = {
  id: string;
  username: string;
  displayName: string;
  role: string;
  totalScore: number;
  questionsAnswered: number;
  questionsCreated: number;
};

/** 将角色代码转换为中文显示文本 */
function roleText(role: string) {
  if (role === "admin") return "管理员";
  if (role === "teacher") return "教师";
  return "学生";
}

/** 角色标签颜色映射 */
function roleBadgeClass(role: string) {
  if (role === "admin") return "bg-red-50 text-red-600";
  if (role === "teacher") return "bg-blue-50 text-blue-600";
  return "bg-green-50 text-green-600";
}

/**
 * 管理后台用户管理页面组件
 * 使用客户端渲染，通过 useEffect 在组件挂载时加载用户列表
 */
export default function AdminUsersPage() {
  /** 用户列表数据 */
  const [users, setUsers] = useState<AdminUser[]>([]);
  /** 每个用户的新密码（以 userId 为 key），留空表示不修改 */
  const [passwords, setPasswords] = useState<Record<string, string>>({});
  /** 全局提示消息（成功/失败） */
  const [message, setMessage] = useState("");
  /** 初始加载状态：加载完成前显示 loading 提示 */
  const [loading, setLoading] = useState(true);
  /** 正在保存的用户 ID，用于显示该用户的保存中状态并禁用按钮 */
  const [savingId, setSavingId] = useState("");
  /** 创建用户模态框开关 */
  const [showCreateModal, setShowCreateModal] = useState(false);
  /** 创建用户表单字段 */
  const [newUsername, setNewUsername] = useState("");
  const [newDisplayName, setNewDisplayName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState("student");
  const [creating, setCreating] = useState(false);

  /**
   * 组件挂载时从 API 加载用户列表
   */
  useEffect(() => {
    fetch("/api/admin/users")
      .then((response) => response.json())
      .then((payload) => {
        if (payload.data?.users) setUsers(payload.data.users);
        else setMessage(payload.error?.message ?? "无法读取用户列表");
      })
      .catch(() => setMessage("无法读取用户列表"))
      .finally(() => setLoading(false));
  }, []);

  /**
   * 乐观更新：直接修改本地 state 中的 displayName
   */
  function updateName(id: string, displayName: string) {
    setUsers((current) => current.map((user) => (user.id === id ? { ...user, displayName } : user)));
  }

  /**
   * 保存用户信息（显示名称 + 可选的新密码）
   */
  async function saveUser(user: AdminUser) {
    setSavingId(user.id);
    setMessage("");

    const password = passwords[user.id]?.trim();
    const response = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: user.id,
        displayName: user.displayName,
        password: password || undefined,
      }),
    });
    const payload = await response.json();
    setSavingId("");

    if (!response.ok) {
      setMessage(payload.error?.message ?? "保存失败");
      return;
    }

    setUsers((current) => current.map((item) => (item.id === user.id ? payload.data.user : item)));
    setPasswords((current) => ({ ...current, [user.id]: "" }));
    setMessage("用户信息已保存");
  }

  /**
   * 创建新用户
   */
  async function createUser() {
    setCreating(true);
    setMessage("");

    const response = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: newUsername,
        displayName: newDisplayName,
        password: newPassword,
        role: newRole,
      }),
    });
    const payload = await response.json();
    setCreating(false);

    if (!response.ok) {
      setMessage(payload.error?.message ?? "创建失败");
      return;
    }

    setUsers((current) => [...current, payload.data.user]);
    setNewUsername("");
    setNewDisplayName("");
    setNewPassword("");
    setNewRole("student");
    setShowCreateModal(false);
    setMessage("用户创建成功");
  }

  /**
   * 删除用户
   */
  async function deleteUser(user: AdminUser) {
    const confirmed = window.confirm(
      `确定要删除用户「${user.displayName || user.username}」吗？\n此操作不可恢复，将同时删除该用户的答题记录、省份进度、工坊作品等相关数据。`,
    );
    if (!confirmed) return;

    setMessage("");
    const response = await fetch(`/api/admin/users?id=${encodeURIComponent(user.id)}`, {
      method: "DELETE",
    });
    const payload = await response.json();

    if (!response.ok) {
      setMessage(payload.error?.message ?? "删除失败");
      return;
    }

    setUsers((current) => current.filter((item) => item.id !== user.id));
    setMessage("用户已删除");
  }

  return (
    <div className="p-8">
      <h1 className="mb-2 text-2xl font-bold text-[#18120E]">用户管理</h1>
      <p className="mb-8 text-sm text-[#7A6E64]">管理平台注册用户</p>

      {/* 操作栏 */}
      <div className="mb-5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="rounded-lg bg-[#C07B1A] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#A66A15]"
        >
          + 创建用户
        </button>
      </div>

      {/* 创建用户模态框 */}
      {showCreateModal ? (
        <div className="mb-5 rounded-xl border border-[rgba(24,18,14,0.08)] bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-medium text-[#18120E]">创建新用户</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-[#18120E]">用户名</span>
              <input
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                className="w-full rounded-lg border border-[rgba(24,18,14,0.15)] px-4 py-2 text-sm text-[#18120E] outline-none focus:border-[#C07B1A]"
                placeholder="3-20 位字母数字下划线"
              />
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-[#18120E]">显示名称</span>
              <input
                value={newDisplayName}
                onChange={(e) => setNewDisplayName(e.target.value)}
                className="w-full rounded-lg border border-[rgba(24,18,14,0.15)] px-4 py-2 text-sm text-[#18120E] outline-none focus:border-[#C07B1A]"
                placeholder="用户昵称"
              />
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-[#18120E]">密码</span>
              <input
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-lg border border-[rgba(24,18,14,0.15)] px-4 py-2 text-sm text-[#18120E] outline-none focus:border-[#C07B1A]"
                type="password"
                placeholder="至少 6 位"
              />
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-[#18120E]">角色</span>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                className="w-full rounded-lg border border-[rgba(24,18,14,0.15)] px-4 py-2 text-sm text-[#18120E] outline-none focus:border-[#C07B1A]"
              >
                <option value="student">学生</option>
                <option value="teacher">教师</option>
                <option value="admin">管理员</option>
              </select>
            </label>
          </div>
          <div className="mt-4 flex gap-3">
            <button
              type="button"
              onClick={createUser}
              disabled={creating}
              className="rounded-lg bg-[#C07B1A] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#A66A15] disabled:opacity-50"
            >
              {creating ? "创建中" : "确认创建"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCreateModal(false);
                setNewUsername("");
                setNewDisplayName("");
                setNewPassword("");
                setNewRole("student");
              }}
              className="rounded-lg border border-[rgba(24,18,14,0.15)] px-5 py-2 text-sm text-[#7A6E64] transition-colors hover:text-[#18120E]"
            >
              取消
            </button>
          </div>
        </div>
      ) : null}

      {message ? (
        <div className="mb-5 rounded-lg border border-[rgba(24,18,14,0.08)] bg-white px-4 py-3 text-sm text-[#C07B1A]">
          {message}
        </div>
      ) : null}

      {/* 用户列表 */}
      <section className="rounded-xl border border-[rgba(24,18,14,0.08)] bg-white p-4 shadow-sm">
        {loading ? (
          <p className="p-4 text-sm text-[#7A6E64]">正在加载用户列表...</p>
        ) : (
          <div className="divide-y divide-[rgba(24,18,14,0.08)]">
            {users.map((user) => (
              <article key={user.id} className="grid gap-4 py-5 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-end">
                <div>
                  <div className="mb-2 text-xs text-[#7A6E64]">账号</div>
                  <div className="text-lg font-semibold text-[#18120E]">{user.username}</div>
                  <div className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs ${roleBadgeClass(user.role)}`}>
                    {roleText(user.role)}
                  </div>
                </div>

                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-[#18120E]">显示名称</span>
                  <input
                    value={user.displayName}
                    onChange={(event) => updateName(user.id, event.target.value)}
                    className="w-full rounded-lg border border-[rgba(24,18,14,0.15)] px-4 py-2 text-sm text-[#18120E] outline-none focus:border-[#C07B1A]"
                  />
                </label>

                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-[#18120E]">新密码</span>
                  <input
                    value={passwords[user.id] ?? ""}
                    onChange={(event) => setPasswords((current) => ({ ...current, [user.id]: event.target.value }))}
                    className="w-full rounded-lg border border-[rgba(24,18,14,0.15)] px-4 py-2 text-sm text-[#18120E] outline-none focus:border-[#C07B1A]"
                    placeholder="留空则不修改"
                    type="password"
                  />
                </label>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="text-xs leading-5 text-[#7A6E64]">
                    答题 {user.questionsAnswered} 次
                    <br />
                    总分 {user.totalScore}
                  </div>
                  <button
                    type="button"
                    onClick={() => saveUser(user)}
                    disabled={savingId === user.id}
                    className="rounded-lg bg-[#C07B1A] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#A66A15] disabled:opacity-50"
                  >
                    {savingId === user.id ? "保存中" : "保存"}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteUser(user)}
                    disabled={user.role === "admin"}
                    className="rounded-lg border border-red-300 px-4 py-2 text-sm text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:border-gray-200 disabled:text-gray-400 disabled:hover:bg-transparent"
                  >
                    删除
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";

/**
 * 系统设置页面
 *
 * 功能：
 * 1. 注册开关（控制用户注册功能）
 * 2. 网站公告（显示在首页顶部横幅）
 */
export default function SystemSettingsPage() {
  const [registrationEnabled, setRegistrationEnabled] = useState(true);
  const [announcement, setAnnouncement] = useState("");
  const [announcementEnabled, setAnnouncementEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    fetchSettings();
  }, []);

  async function fetchSettings() {
    try {
      const res = await fetch("/api/admin/settings");
      const data = await res.json();
      if (data.code === 200) {
        setRegistrationEnabled(data.data.settings.registrationEnabled);
        setAnnouncement(data.data.settings.siteAnnouncement);
        setAnnouncementEnabled(data.data.settings.announcementEnabled);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registrationEnabled,
          siteAnnouncement: announcement,
          announcementEnabled,
        }),
      });
      const data = await res.json();
      if (data.code === 200) {
        setMessage({ type: "success", text: "设置已保存" });
      } else {
        setMessage({ type: "error", text: data.error?.message || "保存失败" });
      }
    } catch {
      setMessage({ type: "error", text: "网络错误，保存失败" });
    } finally {
      setSaving(false);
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
      <h1 className="mb-2 text-2xl font-bold text-[#18120E]">系统设置</h1>
      <p className="mb-8 text-sm text-[#7A6E64]">管理平台全局配置</p>

      <div className="max-w-2xl space-y-8">
        {/* 注册开关 */}
        <div className="rounded-xl border border-[rgba(24,18,14,0.08)] bg-white p-6">
          <h2 className="mb-2 text-base font-medium text-[#18120E]">用户注册</h2>
          <p className="mb-4 text-sm text-[#7A6E64]">控制是否允许新用户注册账号</p>
          <div className="flex items-center gap-3">
            <button
              role="switch"
              aria-checked={registrationEnabled}
              onClick={() => setRegistrationEnabled(!registrationEnabled)}
              className={`relative h-7 w-12 rounded-full transition-colors ${
                registrationEnabled ? "bg-[#1A6B5A]" : "bg-[rgba(24,18,14,0.15)]"
              }`}
            >
              <span
                className={`absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow-sm transition-transform duration-300 ${
                  registrationEnabled ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
            <span className="text-sm text-[#18120E]">
              {registrationEnabled ? "已开启" : "已关闭"}
            </span>
          </div>
        </div>

        {/* 网站公告 */}
        <div className="rounded-xl border border-[rgba(24,18,14,0.08)] bg-white p-6">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-base font-medium text-[#18120E]">网站公告</h2>
            <div className="flex items-center gap-3">
              <button
                role="switch"
                aria-checked={announcementEnabled}
                onClick={() => setAnnouncementEnabled(!announcementEnabled)}
                className={`relative h-7 w-12 rounded-full transition-colors ${
                  announcementEnabled ? "bg-[#1A6B5A]" : "bg-[rgba(24,18,14,0.15)]"
                }`}
              >
                <span
                  className={`absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow-sm transition-transform duration-300 ${
                    announcementEnabled ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
              <span className="text-sm text-[#18120E]">
                {announcementEnabled ? "已开启" : "已关闭"}
              </span>
            </div>
          </div>
          <p className="mb-4 text-sm text-[#7A6E64]">显示在首页顶部横幅，留空则不显示</p>
          <textarea
            value={announcement}
            onChange={(e) => setAnnouncement(e.target.value)}
            rows={4}
            maxLength={500}
            placeholder="输入公告内容，例如：欢迎来到寻迹非遗文化平台！"
            className="w-full rounded-lg border border-[rgba(24,18,14,0.15)] px-4 py-2 text-sm text-[#18120E] outline-none focus:border-[#C07B1A]"
          />
          <p className="mt-1 text-right text-xs text-[#7A6E64]">{announcement.length}/500</p>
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

        {/* 保存按钮 */}
        <button
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-[#18120E] px-8 py-3 text-sm font-medium text-white shadow-sm transition-all duration-200 hover:bg-[#2A1F18] hover:shadow-md disabled:opacity-50"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            className="shrink-0"
          >
            <path
              d="M3 3.5A1.5 1.5 0 0 1 4.5 2H11a1 1 0 0 1 .7.3l1.5 1.5a1 1 0 0 1 .3.7V12.5A1.5 1.5 0 0 1 12 14H4.5A1.5 1.5 0 0 1 3 12.5v-9Z"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <path
              d="M5.5 2v2.5a.5.5 0 0 0 .5.5h3.5a.5.5 0 0 0 .5-.5V2M5.5 14v-3.8a.5.5 0 0 1 .5-.5h4a.5.5 0 0 1 .5.5V14"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          {saving ? "保存中..." : "保存设置"}
        </button>
      </div>
    </div>
  );
}

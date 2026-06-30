"use client";

import { useEffect, useState } from "react";

/**
 * 首页公告横幅组件
 *
 * 从 /api/settings 获取公告内容，非空时显示在首页顶部。
 * 用户可点击关闭按钮隐藏公告（本次会话有效）。
 */
export default function AnnouncementBanner() {
  const [announcement, setAnnouncement] = useState("");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (data.code === 200 && data.data.announcementEnabled && data.data.siteAnnouncement) {
          setAnnouncement(data.data.siteAnnouncement);
          setVisible(true);
        }
      })
      .catch(() => {});
  }, []);

  if (!visible || !announcement) return null;

  return (
    <div className="relative bg-[rgba(192,123,26,0.1)] px-4 py-2.5 text-center text-sm text-[#C07B1A]">
      <span className="inline-block">{announcement}</span>
      <button
        onClick={() => setVisible(false)}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#C07B1A] hover:opacity-70"
        aria-label="关闭公告"
      >
        ✕
      </button>
    </div>
  );
}

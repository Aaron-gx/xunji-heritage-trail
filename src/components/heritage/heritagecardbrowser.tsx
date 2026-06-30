/**
 * 非遗翻卡浏览器组件
 * 功能：展示非遗项目的卡片式浏览器，支持 3D 翻转、触摸滑动、键盘导航
 * 设计说明：
 *   - 使用 CSS 3D transform 实现卡片翻转动画
 *   - 触摸事件支持移动端滑动切换
 *   - 键盘左右箭头支持桌面端导航
 *   - 按类别动态配色，增强视觉区分度
 */

"use client";

import { useState, useCallback, useEffect } from "react";

/** 非遗项目数据类型 */
type HeritageProject = {
  source_id: string; // 数据源 ID
  source_url: string; // 数据源链接
  title: string; // 项目名称
  category: string; // 类别（如"传统技艺"、"民俗"）
  project_type: string; // 项目类型
  batch: string; // 批次（如"第一批"）
  project_number: string; // 项目编号
  province_text: string; // 省份
  protect_unit: string; // 保护单位
  content_text: string; // 项目内容描述
  raw?: {
    address?: string; // 地址（可选）
  };
};

const categoryColors: Record<string, { bg: string; text: string; accent: string }> = {
  "民间文学": { bg: "#FEF3C7", text: "#92400E", accent: "#C07B1A" },
  "传统音乐": { bg: "#D1FAE5", text: "#065F46", accent: "#1A6B5A" },
  "传统舞蹈": { bg: "#FEE2E2", text: "#991B1B", accent: "#B33A3A" },
  "传统戏剧": { bg: "#FEF3C7", text: "#92400E", accent: "#8C5510" },
  "曲艺": { bg: "#D1FAE5", text: "#065F46", accent: "#1A6B5A" },
  "传统美术": { bg: "#FEE2E2", text: "#991B1B", accent: "#B33A3A" },
  "传统技艺": { bg: "#FEF3C7", text: "#92400E", accent: "#C07B1A" },
  "传统医药": { bg: "#D1FAE5", text: "#065F46", accent: "#1A6B5A" },
  "传统体育、游艺与杂技": { bg: "#FEE2E2", text: "#991B1B", accent: "#B33A3A" },
  "民俗": { bg: "#FEF3C7", text: "#92400E", accent: "#C07B1A" },
};

// 未匹配类别的默认配色
const defaultColor = { bg: "#F3F4F6", text: "#374151", accent: "#6B7280" };

/**
 * HeritageCardBrowser 组件
 * 功能：非遗项目的翻卡式浏览器
 * 交互方式：
 *   1. 点击卡片：翻转查看详情
 *   2. 触摸滑动：左右切换卡片
 *   3. 键盘导航：左右箭头切换，空格/回车翻转
 *   4. 按钮控制：上一个/下一个/翻转
 */
export default function HeritageCardBrowser({ projects }: { projects: HeritageProject[] }) {
  const [currentIndex, setCurrentIndex] = useState(0); // 当前卡片索引
  const [isFlipped, setIsFlipped] = useState(false); // 是否翻转到背面
  const [touchStart, setTouchStart] = useState<number | null>(null); // 触摸起始 X 坐标

  const project = projects[currentIndex];
  const colors = categoryColors[project?.category] ?? defaultColor;

  /**
   * 切换到下一张卡片
   * 设计说明：先翻回正面再切换，避免背面状态残留
   */
  const goNext = useCallback(() => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev + 1) % projects.length);
  }, [projects.length]);

  /**
   * 切换到上一张卡片
   * 设计说明：使用 + projects.length 确保负数索引正确取模
   */
  const goPrev = useCallback(() => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev - 1 + projects.length) % projects.length);
  }, [projects.length]);

  /** 触摸开始：记录起始 X 坐标 */
  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStart(e.touches[0].clientX);
  };

  /**
   * 触摸结束：计算滑动距离，超过 50px 则切换卡片
   * 设计说明：diff > 0 表示左滑（下一张），diff < 0 表示右滑（上一张）
   */
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStart === null) return;
    const diff = touchStart - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 50) {
      if (diff > 0) goNext();
      else goPrev();
    }
    setTouchStart(null);
  };

  /**
   * 键盘导航
   * 设计说明：监听全局键盘事件，支持左右箭头切换、空格/回车翻转
   */
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") goPrev();
      if (e.key === "ArrowRight") goNext();
      if (e.key === " " || e.key === "Enter") setIsFlipped((prev) => !prev);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [goNext, goPrev]);

  if (!project) return null;

  const contentText = project.content_text.replace(/\s+/g, " ").trim();
  const summary = contentText.length > 200 ? `${contentText.slice(0, 200)}...` : contentText;

  return (
    <div className="mx-auto w-full max-w-lg">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-sm text-[#7A6E64]">
          {currentIndex + 1} / {projects.length}
        </span>
        <div className="flex gap-2">
          <button
            onClick={goPrev}
            className="rounded-full bg-white px-3 py-1 text-sm text-[#18120E] shadow-sm transition hover:bg-[#F9F5EF]"
          >
            上一个
          </button>
          <button
            onClick={() => setIsFlipped(!isFlipped)}
            className="rounded-full px-3 py-1 text-sm text-white shadow-sm transition"
            style={{ backgroundColor: colors.accent }}
          >
            {isFlipped ? "翻回正面" : "查看详情"}
          </button>
          <button
            onClick={goNext}
            className="rounded-full bg-white px-3 py-1 text-sm text-[#18120E] shadow-sm transition hover:bg-[#F9F5EF]"
          >
            下一个
          </button>
        </div>
      </div>

      <div
        className="relative h-[400px] cursor-pointer overflow-hidden rounded-xl shadow-lg transition-transform duration-300 hover:scale-[1.02]"
        onClick={() => setIsFlipped(!isFlipped)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        style={{ perspective: "1000px" }}
      >
        {/* Front of card */}
        <div
          className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center transition-all duration-500"
          style={{
            backgroundColor: colors.bg,
            transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
            backfaceVisibility: "hidden",
            opacity: isFlipped ? 0 : 1,
          }}
        >
          <div
            className="mb-4 inline-block rounded-full px-4 py-1 text-sm font-medium"
            style={{ backgroundColor: `${colors.accent}20`, color: colors.text }}
          >
            {project.category}
          </div>
          <h2 className="mb-4 font-serif text-3xl font-bold" style={{ color: colors.text }}>
            {project.title}
          </h2>
          <p className="text-sm" style={{ color: `${colors.text}CC` }}>
            {project.province_text}
          </p>
          <div className="mt-6 text-xs" style={{ color: `${colors.text}80` }}>
            点击卡片查看详情
          </div>
        </div>

        {/* Back of card */}
        <div
          className="absolute inset-0 flex flex-col p-6 transition-all duration-500"
          style={{
            backgroundColor: "#FFFFFF",
            transform: isFlipped ? "rotateY(0deg)" : "rotateY(-180deg)",
            backfaceVisibility: "hidden",
            opacity: isFlipped ? 1 : 0,
          }}
        >
          <div className="mb-3 flex flex-wrap gap-2">
            <span
              className="inline-block rounded-full px-3 py-1 text-xs font-medium"
              style={{ backgroundColor: colors.bg, color: colors.text }}
            >
              {project.category}
            </span>
            <span className="inline-block rounded-full bg-[#E3EDE9] px-3 py-1 text-xs font-medium text-[#1A6B5A]">
              {project.project_type}
            </span>
            <span className="inline-block rounded-full bg-[#F9F5EF] px-3 py-1 text-xs text-[#7A6E64]">
              {project.batch}
            </span>
          </div>
          <h3 className="mb-3 font-serif text-xl font-bold text-[#18120E]">{project.title}</h3>
          <p className="flex-1 overflow-y-auto text-sm leading-6 text-[#7A6E64]">{summary}</p>
          <div className="mt-4 border-t border-[rgba(24,18,14,0.08)] pt-3">
            <div className="flex items-center gap-2 text-xs text-[#7A6E64]">
              <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ backgroundColor: colors.accent }}></span>
              {project.province_text}
            </div>
            <div className="mt-1 flex items-center gap-2 text-xs text-[#7A6E64]">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#1A6B5A]"></span>
              {project.protect_unit || "未标注保护单位"}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 flex justify-center gap-2">
        {projects.slice(Math.max(0, currentIndex - 3), currentIndex + 4).map((_, i) => {
          const idx = Math.max(0, currentIndex - 3) + i;
          return (
            <button
              key={idx}
              onClick={() => {
                setIsFlipped(false);
                setCurrentIndex(idx);
              }}
              className={`h-2 w-2 rounded-full transition ${
                idx === currentIndex ? "scale-125" : "opacity-50"
              }`}
              style={{ backgroundColor: idx === currentIndex ? colors.accent : "#7A6E64" }}
            />
          );
        })}
      </div>
    </div>
  );
}

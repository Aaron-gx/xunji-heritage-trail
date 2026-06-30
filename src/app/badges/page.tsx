/**
 * 成就徽章画廊页面 - 四大类成就系统 + 灯箱预览
 *
 * 功能：
 * 1. 顶部进度栏：总成就完成度 + 四个分类完成数
 * 2. 分类筛选：全部 / 答题 / 工坊 / 社区 / 探索
 * 3. 徽章卡片：已解锁（彩色 + 六边形边框 + 获得日期）/ 未解锁（灰度 + 锁图标 + 解锁条件）
 * 4. 点击徽章图片可打开灯箱大图预览
 * 5. 灯箱支持 ESC 关闭、焦点陷阱（键盘 Tab 循环）和背景点击关闭
 * 6. 无障碍支持：ARIA 角色、标签和键盘交互
 *
 * 使用客户端组件（"use client"），因为灯箱需要键盘事件监听和 DOM 焦点管理。
 */

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Navbar from "@/components/layout/navbar";
import { badges, BADGE_CATEGORIES, type BadgeCategory } from "@/lib/data/badges";

/** 筛选类型：全部或具体分类 */
type FilterCategory = "全部" | BadgeCategory;

/** 锁图标 SVG */
const IconLock = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

/** 关闭图标 SVG */
const IconClose = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 6L6 18M6 6l12 12" />
  </svg>
);

/**
 * 成就徽章画廊页面组件
 */
export default function BadgesPage() {
  /** 当前筛选分类 */
  const [filter, setFilter] = useState<FilterCategory>("全部");
  /** 灯箱预览状态：null 表示关闭，有值时表示当前预览的图片信息 */
  const [preview, setPreview] = useState<{ src: string; alt: string } | null>(null);
  /** 关闭按钮的 ref，用于灯箱打开时自动聚焦（无障碍要求） */
  const closeRef = useRef<HTMLButtonElement>(null);
  /** 灯箱容器的 ref，用于实现焦点陷阱（Tab 键循环） */
  const overlayRef = useRef<HTMLDivElement>(null);

  /** 已解锁徽章数 */
  const unlockedCount = badges.filter((b) => b.isUnlocked).length;
  /** 徽章总数 */
  const totalCount = badges.length;
  /** 完成百分比 */
  const progressPercent = Math.round((unlockedCount / totalCount) * 100);

  /** 各分类完成统计 */
  const categoryStats = BADGE_CATEGORIES.map((cat) => ({
    category: cat,
    unlocked: badges.filter((b) => b.category === cat && b.isUnlocked).length,
    total: badges.filter((b) => b.category === cat).length,
  }));

  /** 筛选后的徽章列表 */
  const filteredBadges =
    filter === "全部" ? badges : badges.filter((b) => b.category === filter);

  /** 筛选选项列表 */
  const filterOptions: FilterCategory[] = ["全部", ...BADGE_CATEGORIES];

  /**
   * 灯箱的键盘交互和滚动锁定
   * - ESC 键关闭灯箱
   * - Tab 键焦点陷阱：确保焦点不离开灯箱范围
   * - 打开时锁定 body 滚动，关闭时恢复
   */
  useEffect(() => {
    if (!preview) return;

    // 灯箱打开时自动聚焦到关闭按钮
    closeRef.current?.focus();

    // 锁定背景页面滚动
    document.body.style.overflow = "hidden";

    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setPreview(null);
      }

      // 焦点陷阱：Tab 键在灯箱内的可聚焦元素间循环
      if (e.key === "Tab" && overlayRef.current) {
        const focusable = overlayRef.current.querySelectorAll<HTMLElement>(
          'button, [href], [tabindex]:not([tabindex="-1"])',
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
    };
  }, [preview]);

  /** 关闭灯箱的回调 */
  const closePreview = useCallback(() => setPreview(null), []);

  return (
    <div className="app-shell">
      <Navbar />
      <main className="app-main">
        {/* ── 页面标题 ── */}
        <section className="app-page-head">
          <div>
            <h1 className="app-title">成就徽章</h1>
            <p className="app-subtitle">探索非遗世界，解锁专属成就徽章</p>
          </div>
        </section>

        {/* ── 总进度栏 ── */}
        <section className="mb-6 rounded-xl border border-[rgba(24,18,14,0.08)] bg-white p-5 shadow-[0_8px_24px_rgba(24,18,14,0.04)]">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-serif text-sm font-bold text-ink">
              总成就进度
            </span>
            <span className="text-sm text-muted">
              <span className="font-serif text-lg font-bold text-amber">
                {unlockedCount}
              </span>
              <span className="mx-0.5">/</span>
              {totalCount}
            </span>
          </div>
          {/* 进度条 */}
          <div className="h-2.5 overflow-hidden rounded-full bg-[rgba(24,18,14,0.06)]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber to-[#1A6B5A] transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          {/* 四个分类完成数 */}
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {categoryStats.map((stat) => (
              <div
                key={stat.category}
                className="flex items-center justify-between rounded-lg border border-[rgba(24,18,14,0.06)] bg-[#F9F5EF] px-3 py-2"
              >
                <span className="text-xs font-medium text-ink">
                  {stat.category}
                </span>
                <span className="text-xs text-muted">
                  <span className="font-bold text-ink">{stat.unlocked}</span>
                  /{stat.total}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* ── 分类筛选 ── */}
        <div className="mb-6 flex flex-wrap gap-2">
          {filterOptions.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                filter === cat
                  ? "bg-ink text-paper"
                  : "border border-[rgba(24,18,14,0.12)] bg-white text-muted hover:border-ink hover:text-ink"
              }`}
            >
              {cat}
              {cat !== "全部" && (
                <span className="ml-1 text-xs opacity-60">
                  {categoryStats.find((s) => s.category === cat)?.unlocked}/
                  {categoryStats.find((s) => s.category === cat)?.total}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* ── 徽章网格 ── */}
        <section
          className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
          role="list"
          aria-label="成就徽章列表"
        >
          {filteredBadges.map((badge) => (
            <article
              key={badge.id}
              role="listitem"
              className="group overflow-hidden rounded-lg border border-[rgba(24,18,14,0.08)] bg-white shadow-[0_4px_12px_rgba(24,18,14,0.03)] transition duration-300 hover:-translate-y-1 hover:shadow-lg"
            >
              {/* 徽章图片区域 - 点击打开灯箱 */}
              <button
                type="button"
                className="relative block aspect-square w-full cursor-zoom-in bg-[#F2ECE2]"
                onClick={() =>
                  setPreview({ src: badge.image, alt: `${badge.title}徽章` })
                }
                aria-label={`查看${badge.title}徽章大图`}
              >
                {/* 六边形边框 SVG */}
                <svg
                  className="pointer-events-none absolute inset-0 z-10 h-full w-full"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="xMidYMid meet"
                  aria-hidden="true"
                >
                  <polygon
                    points="50,3 95,27 95,73 50,97 5,73 5,27"
                    fill="none"
                    stroke={
                      badge.isUnlocked ? "#C07B1A" : "rgba(122,110,100,0.25)"
                    }
                    strokeWidth="1"
                    opacity="0.7"
                  />
                </svg>

                {/* 徽章图片 */}
                <Image
                  src={badge.image}
                  alt={`${badge.title}徽章`}
                  fill
                  sizes="(min-width: 1024px) 20vw, (min-width: 768px) 25vw, (min-width: 640px) 33vw, 50vw"
                  className={`object-contain p-5 transition duration-300 ${
                    badge.isUnlocked
                      ? "group-hover:scale-105"
                      : "grayscale opacity-50"
                  }`}
                  quality={75}
                />

                {/* 未解锁：锁图标覆盖 */}
                {!badge.isUnlocked && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/80 shadow-sm">
                      <IconLock className="text-[#7A6E64]" />
                    </div>
                  </div>
                )}

                {/* 已解锁：获得标记 */}
                {badge.isUnlocked && (
                  <div className="absolute right-2 top-2 rounded-full bg-[#1A6B5A] px-2 py-0.5 text-xs font-semibold text-white shadow-md">
                    已获得
                  </div>
                )}
              </button>

              {/* 徽章信息 */}
              <div className="p-3">
                <h2 className="mb-1 truncate font-serif text-sm font-semibold text-ink">
                  {badge.title}
                </h2>
                {badge.isUnlocked ? (
                  <p className="text-xs text-muted">
                    获得于 {badge.unlockedDate}
                  </p>
                ) : (
                  <p className="line-clamp-2 text-xs text-muted">
                    {badge.unlockCondition}
                  </p>
                )}
                {/* 分类标签 */}
                <span className="mt-1.5 inline-block rounded bg-[rgba(24,18,14,0.04)] px-1.5 py-0.5 text-xs text-muted">
                  {badge.category}
                  {badge.province ? ` · ${badge.province}` : ""}
                </span>
              </div>
            </article>
          ))}
        </section>
      </main>

      {/* ── 灯箱：全屏遮罩层 ── */}
      {preview && (
        <div
          ref={overlayRef}
          className="fixed inset-0 z-[999] flex items-center justify-center bg-black/70 p-8 backdrop-blur-sm"
          onClick={closePreview}
          role="dialog"
          aria-modal="true"
          aria-label={`${preview.alt}预览`}
        >
          <div
            className="relative h-[80vmin] w-[80vmin] max-w-[500px] max-h-[500px]"
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={preview.src}
              alt={preview.alt}
              fill
              className="object-contain"
            />
          </div>
          <button
            ref={closeRef}
            type="button"
            className="absolute right-6 top-6 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white/70 transition hover:bg-white/20 hover:text-white focus:outline-none focus:ring-2 focus:ring-white/50"
            onClick={closePreview}
            aria-label="关闭预览"
          >
            <IconClose />
          </button>
        </div>
      )}
    </div>
  );
}

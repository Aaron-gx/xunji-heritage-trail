/**
 * SolarTermTimeline — 底部节气时间轴组件
 *
 * 功能：
 * 1. 水平滚动条，24 节气按顺序排列
 * 2. 四季分区色带背景（春绿、夏金、秋橙、冬蓝）
 * 3. 每个节气为圆形按钮，显示节气名首字
 * 4. 当前选中节气：放大 1.3x + 脉冲光晕 + 主题色边框
 * 5. 自动滚动让当前节气居中
 * 6. 响应式：移动端横向滚动，桌面端居中显示
 */

"use client";

import { useEffect, useRef } from "react";
import type { SolarTerm } from "@/lib/data/solar-terms";
import { getSeasonByTermId, SEASON_COLORS } from "@/lib/data/solar-term-heritage";

/** 组件 Props */
interface SolarTermTimelineProps {
  terms: SolarTerm[];
  currentTermId: string;
  onSelectTerm: (id: string) => void;
}

export default function SolarTermTimeline({
  terms,
  currentTermId,
  onSelectTerm,
}: SolarTermTimelineProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  /** 自动滚动让当前节气居中 */
  useEffect(() => {
    const button = buttonRefs.current[currentTermId];
    const container = scrollRef.current;
    if (!button || !container) return;

    const containerRect = container.getBoundingClientRect();
    const buttonRect = button.getBoundingClientRect();
    const scrollLeft =
      container.scrollLeft +
      (buttonRect.left - containerRect.left) -
      (containerRect.width / 2 - buttonRect.width / 2);

    container.scrollTo({
      left: scrollLeft,
      behavior: "smooth",
    });
  }, [currentTermId]);

  /**
   * 滚轮方向转换：将垂直滚轮（deltaY）转为水平滚动
   * 使用原生 addEventListener + { passive: false } 以确保 preventDefault 生效
   * （React 的 onWheel 默认是 passive listener，无法阻止页面默认滚动）
   */
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      // 仅当垂直滚动量大于水平滚动量时，才将垂直滚动转换为水平滚动
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollBy({ left: e.deltaY, behavior: "auto" });
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  return (
    <div className="relative">
      {/* 水平滚动容器 */}
      <div
        ref={scrollRef}
        className="flex items-center gap-1 overflow-x-auto px-4 py-4 scrollbar-thin"
        style={{ scrollbarWidth: "thin" }}
      >
        {terms.map((term, index) => {
          const season = getSeasonByTermId(term.id);
          const seasonColor = SEASON_COLORS[season];
          const isCurrent = term.id === currentTermId;
          const prevSeason = index > 0 ? getSeasonByTermId(terms[index - 1].id) : null;
          const isSeasonStart = prevSeason !== season;

          return (
            <div key={term.id} className="flex items-center">
              {/* 季节分隔标签 */}
              {isSeasonStart && (
                <div
                  className="mr-2 flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
                  style={{
                    backgroundColor: seasonColor.light,
                    color: seasonColor.primary,
                  }}
                >
                  <span
                    className="inline-block h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: seasonColor.primary }}
                  />
                  {seasonColor.label}
                </div>
              )}

              {/* 节气圆形按钮 */}
              <button
                ref={(el) => {
                  buttonRefs.current[term.id] = el;
                }}
                type="button"
                onClick={() => onSelectTerm(term.id)}
                className="group relative flex shrink-0 flex-col items-center"
                aria-label={`${term.name} ${term.period}`}
                aria-pressed={isCurrent}
              >
                {/* 脉冲光晕（仅当前节气） */}
                {isCurrent && (
                  <span
                    className="absolute top-1 h-12 w-12 animate-ping rounded-full opacity-30"
                    style={{ backgroundColor: term.color }}
                  />
                )}

                {/* 圆形按钮主体 */}
                <span
                  className="relative flex h-12 w-12 items-center justify-center rounded-full font-serif text-lg font-semibold transition-all duration-300"
                  style={{
                    backgroundColor: isCurrent ? term.color : "#FFFFFF",
                    color: isCurrent ? "#FFFFFF" : term.color,
                    border: `2px solid ${term.color}`,
                    transform: isCurrent ? "scale(1.3)" : "scale(1)",
                    boxShadow: isCurrent
                      ? `0 4px 16px ${term.color}40`
                      : "0 2px 8px rgba(24,18,14,0.06)",
                  }}
                >
                  {term.name.charAt(0)}
                </span>

                {/* 节气全名（悬停显示） */}
                <span
                  className="pointer-events-none absolute -bottom-6 whitespace-nowrap rounded-md bg-[#18120E] px-2 py-0.5 text-xs text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                >
                  {term.name}
                </span>
              </button>

              {/* 连接线（最后一个不显示） */}
              {index < terms.length - 1 && (
                <div
                  className="h-0.5 w-4 shrink-0"
                  style={{ backgroundColor: `${seasonColor.primary}30` }}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* 滚动提示阴影 */}
      <div className="pointer-events-none absolute right-0 top-0 h-full w-12 bg-gradient-to-l from-white/90 to-transparent" />
      <div className="pointer-events-none absolute left-0 top-0 h-full w-12 bg-gradient-to-r from-white/90 to-transparent" />
    </div>
  );
}

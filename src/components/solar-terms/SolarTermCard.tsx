/**
 * 节气卡片组件
 * 功能：展示单个节气信息，支持折叠/展开交互
 * 设计说明：
 *   - 默认折叠状态，显示节气名称、图标、日期
 *   - 点击展开后显示简介、时令习俗、关联非遗项目、时令活动
 *   - 当令节气有特殊高亮边框和脉动动画
 *   - 配色使用 term.color 主题色
 */

"use client";

import { useState } from "react";
import type { SolarTerm } from "@/lib/data/solar-terms";

/** 关联非遗项目的精简数据类型 */
export interface HeritageProjectInfo {
  /** 项目名称 */
  title: string;
  /** 项目类别 */
  category: string;
  /** 申报省份 */
  province_text: string;
  /** 项目内容描述 */
  content_text: string;
}

/** SolarTermCard 组件的 props 类型 */
interface SolarTermCardProps {
  /** 节气数据 */
  term: SolarTerm;
  /** 关联的非遗项目列表 */
  heritageProjects: HeritageProjectInfo[];
  /** 是否为当令节气 */
  isCurrent: boolean;
}

/**
 * SolarTermCard 组件
 * 交互方式：点击卡片头部切换折叠/展开状态
 * 视觉效果：当令节气有脉动动画和高亮边框
 */
export default function SolarTermCard({ term, heritageProjects, isCurrent }: SolarTermCardProps) {
  const [expanded, setIsExpanded] = useState(false); // 是否展开详情

  /**
   * 生成非遗项目内容摘要
   * 超过 80 字符时截断并添加省略号
   */
  function summarizeContent(text: string): string {
    const cleaned = text.replace(/\s+/g, " ").trim();
    return cleaned.length > 80 ? `${cleaned.slice(0, 80)}...` : cleaned;
  }

  return (
    <article
      className={`relative overflow-hidden rounded-xl bg-white transition-all duration-300 ${
        isCurrent
          ? "ring-2 shadow-[0_12px_36px_rgba(24,18,14,0.12)]"
          : "shadow-[0_8px_24px_rgba(24,18,14,0.04)] hover:shadow-[0_12px_36px_rgba(24,18,14,0.08)] hover:-translate-y-0.5"
      }`}
      style={{
        borderColor: isCurrent ? term.color : "rgba(24,18,14,0.1)",
        borderWidth: isCurrent ? 0 : 1,
        borderStyle: "solid",
        // 当令节气使用主题色作为 ring 颜色
        ...(isCurrent ? { ["--tw-ring-color" as string]: term.color } : {}),
      }}
    >
      {/* 当令节气脉动动画指示器 */}
      {isCurrent && (
        <div
          className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-white"
          style={{ backgroundColor: term.color }}
        >
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75" style={{ backgroundColor: "#ffffff" }}></span>
            <span className="relative inline-flex h-2 w-2 rounded-full bg-white"></span>
          </span>
          当令
        </div>
      )}

      {/* 顶部色条，使用节气主题色 */}
      <div className="h-1.5 w-full" style={{ backgroundColor: term.color }} />

      {/* 卡片头部（可点击展开/折叠） */}
      <button
        type="button"
        onClick={() => setIsExpanded(!expanded)}
        className="flex w-full items-center gap-4 p-5 text-left transition hover:bg-[rgba(24,18,14,0.02)]"
        aria-expanded={expanded}
      >
        {/* 节气图标 */}
        <div
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-2xl"
          style={{ backgroundColor: `${term.color}15` }}
        >
          {term.icon}
        </div>

        {/* 节气名称和日期 */}
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <h3 className="font-serif text-lg font-semibold text-ink">{term.name}</h3>
            <span className="text-xs text-muted">{term.englishName}</span>
          </div>
          <p className="mt-0.5 text-xs text-muted">{term.period}</p>
        </div>

        {/* 展开/折叠箭头 */}
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          className={`shrink-0 text-muted transition-transform duration-300 ${expanded ? "rotate-180" : ""}`}
        >
          <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {/* 展开后的详情区域 */}
      {expanded && (
        <div className="border-t border-[rgba(24,18,14,0.06)] px-5 pb-5 pt-4">
          {/* 节气简介 */}
          <section className="mb-4">
            <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted">节气简介</h4>
            <p className="text-sm leading-6 text-ink/80">{term.summary}</p>
          </section>

          {/* 时令习俗 */}
          {term.customs.length > 0 && (
            <section className="mb-4">
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">时令习俗</h4>
              <div className="flex flex-wrap gap-2">
                {term.customs.map((custom) => (
                  <span
                    key={custom}
                    className="rounded-full px-3 py-1 text-xs font-medium"
                    style={{
                      backgroundColor: `${term.color}12`,
                      color: term.color,
                    }}
                  >
                    {custom}
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* 关联非遗项目 */}
          {heritageProjects.length > 0 && (
            <section className="mb-4">
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
                关联非遗项目 <span className="text-muted/60">({heritageProjects.length})</span>
              </h4>
              <div className="space-y-2">
                {heritageProjects.map((project, index) => (
                  <div
                    key={`${project.title}-${index}`}
                    className="rounded-lg border border-[rgba(24,18,14,0.06)] bg-[#F9F5EF]/50 p-3"
                  >
                    <div className="mb-1 flex items-center gap-2">
                      <span
                        className="inline-block h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: term.color }}
                      />
                      <span className="text-sm font-medium text-ink">{project.title}</span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-xs text-muted">
                        {project.category}
                      </span>
                    </div>
                    <p className="text-xs leading-5 text-muted">{summarizeContent(project.content_text)}</p>
                    <p className="mt-1 text-xs text-muted/70">{project.province_text}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 时令活动 */}
          {term.activities.length > 0 && (
            <section>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">时令活动</h4>
              <ul className="space-y-1.5">
                {term.activities.map((activity) => (
                  <li key={activity} className="flex items-start gap-2 text-sm text-ink/80">
                    <span
                      className="mt-1.5 inline-block h-1 w-1 shrink-0 rounded-full"
                      style={{ backgroundColor: term.color }}
                    />
                    {activity}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </article>
  );
}

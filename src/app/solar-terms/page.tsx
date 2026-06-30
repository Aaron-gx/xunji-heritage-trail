/**
 * 节气/节日沉浸式专题页面
 *
 * 功能：
 * 1. 全屏粒子动效展示当前选中节气（四季粒子：花瓣/萤火虫/枫叶/雪花）
 * 2. 底部时间轴：24 节气按顺序排列，四季分区色带
 * 3. 详情展开区：物候三候、习俗标签云、时令活动、关联非遗、节气诗词
 * 4. 节气小测：3 道趣味选择题，教育场景互动
 *
 * 本页面为客户端组件，管理选中节气状态。
 * 初始加载时显示当前节气（使用 getCurrentSolarTerm 函数）。
 */

"use client";

import { useState, useEffect, useMemo } from "react";
import Navbar from "@/components/layout/navbar";
import SolarTermCanvas from "@/components/solar-terms/SolarTermCanvas";
import SolarTermTimeline from "@/components/solar-terms/SolarTermTimeline";
import SolarTermDetail from "@/components/solar-terms/SolarTermDetail";
import SolarTermQuiz from "@/components/solar-terms/SolarTermQuiz";
import { SOLAR_TERMS, getCurrentSolarTerm } from "@/lib/data/solar-terms";
import { getHeritageItems, getSeasonByTermId } from "@/lib/data/solar-term-heritage";

export default function SolarTermsPage() {
  // 初始化为第一个节气，客户端挂载后更新为当令节气（避免 SSR 水合不匹配）
  const [selectedTermId, setSelectedTermId] = useState<string>(SOLAR_TERMS[0].id);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setSelectedTermId(getCurrentSolarTerm());
  }, []);

  // 当前选中的节气对象
  const selectedTerm = useMemo(
    () => SOLAR_TERMS.find((t) => t.id === selectedTermId) ?? SOLAR_TERMS[0],
    [selectedTermId]
  );

  // 当前节气对应的季节
  const season = useMemo(
    () => getSeasonByTermId(selectedTermId),
    [selectedTermId]
  );

  // 当前节气关联的非遗项目
  const heritageItems = useMemo(
    () => getHeritageItems(selectedTerm.heritageIds),
    [selectedTerm]
  );

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#F9F5EF]">
      <Navbar />

      {/* Hero 区域 — 全屏粒子动效 */}
      <section className="relative h-[70vh] min-h-[500px] w-full">
        <SolarTermCanvas
          season={season}
          termId={selectedTermId}
          termName={selectedTerm.name}
          termPeriod={selectedTerm.period}
          termSummary={selectedTerm.summary}
        />

        {/* 滚动提示 */}
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 animate-bounce">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 5v14M5 12l7 7 7-7"
              stroke="#7A6E64"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </section>

      {/* 时间轴 — sticky 吸顶 */}
      <section className="sticky top-16 z-20 border-y border-[rgba(24,18,14,0.08)] bg-white/90 backdrop-blur">
        <SolarTermTimeline
          terms={SOLAR_TERMS}
          currentTermId={selectedTermId}
          onSelectTerm={setSelectedTermId}
        />
      </section>

      {/* 详情展开区 */}
      <section className="mx-auto max-w-6xl px-4 py-8">
        <SolarTermDetail term={selectedTerm} heritageItems={heritageItems} />
      </section>

      {/* 节气小测 */}
      <section className="mx-auto max-w-4xl px-4 py-8">
        <SolarTermQuiz termId={selectedTermId} />
      </section>

      {/* 底部说明 */}
      <section className="mx-auto max-w-4xl px-4 pb-12">
        <div className="rounded-xl bg-white p-5 text-sm leading-7 text-[#7A6E64] border border-[rgba(24,18,14,0.06)]">
          <p>
            二十四节气是中国古代农耕文明的智慧结晶，2016 年被列入联合国教科文组织人类非物质文化遗产代表作名录。
            每个节气都承载着丰富的民俗活动和传统技艺，是理解中华文化的独特视角。
          </p>
          <p className="mt-2 text-xs text-[#7A6E64]/70">
            数据来源：中国非物质文化遗产网国家级非遗代表性项目名录。点击时间轴切换节气，体验四季流转的物候之美。
          </p>
        </div>
      </section>

      {/* 隐藏标记：mounted 状态用于避免水合警告 */}
      <span className="sr-only" aria-hidden="true">
        {mounted ? "loaded" : "loading"}
      </span>
    </div>
  );
}

/**
 * 省份印章墙地图页面 - 34 省份进度展示
 *
 * 功能：
 * 1. 以网格形式展示 34 个省份的闯关进度
 * 2. 每个省份卡片显示名称、文化印章、进度条和答题数
 * 3. 已解锁/未解锁状态通过颜色区分（绿色/灰色圆点）
 * 4. 点击省份卡片可直接进入该省份的答题
 * 5. 底部按大区（华北/华东/华南等）分组展示省份列表
 * 6. 顶部统计已解锁数、已通过题数和题库总题量
 *
 * 服务端组件，数据从 SQLite 查询用户省份进度。
 */

import type { CSSProperties } from "react";
import Link from "next/link";
import Navbar from "@/components/layout/navbar";
import { getCurrentUser } from "@/lib/auth";
import { provinces, regions } from "@/lib/data/provinces";
import { DEMO_USER_ID, getDb } from "@/lib/db/sqlite";

/** 强制动态渲染，用户进度数据需要实时获取 */
export default function ProvinceTrailPage() {
  const currentUser = getCurrentUser();
  const userId = currentUser?.id ?? DEMO_USER_ID;
  // 查询用户在所有省份的闯关进度
  const rows = getDb()
    .prepare("SELECT * FROM province_progress WHERE user_id = ?")
    .all(userId) as Array<Record<string, unknown>>;
  // 将进度数据按省份 code 建立索引，便于 O(1) 查找
  const progressByCode = new Map(rows.map((row) => [row.province_code, row]));

  return (
    <div className="app-shell">
      <Navbar />
      <main className="app-main">
        <section className="app-page-head">
          <h1 className="app-title">34 省闯关与印章墙</h1>
        </section>

        {/* 全国印章地图：6列/4列/3列/2列响应式网格，展示所有34个省份 */}
        <section className="app-card mb-10">
          <h2 className="app-card-title">全国印章地图</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {provinces.map((province) => {
              // 从进度索引中查找该省份的闯关数据
              const progress = progressByCode.get(province.code);
              const passed = Number(progress?.questions_passed ?? 0);
              const totalQuestions = Number(progress?.total_questions ?? 0);
              const isUnlocked = Boolean(progress?.is_unlocked);
              return (
                <Link
                  key={province.code}
                  href={`/play?topic=all&province=${province.code}`}
                  className={
                    isUnlocked
                      ? "group relative block rounded-lg border-l-4 bg-white p-4 shadow-sm transition-all duration-300 ease-out hover:-translate-y-2 hover:scale-100 hover:shadow-[0_12px_32px_rgba(24,18,14,0.15)] [border-left-color:var(--pc)]"
                      : "group relative block scale-95 rounded-lg border-l-4 bg-[#F9F5EF] p-4 transition-all duration-300 ease-out hover:-translate-y-2 hover:scale-100 [border-left-color:var(--pc-light)] hover:[border-left-color:var(--pc)]"
                  }
                  style={{ "--pc": province.color, "--pc-light": `${province.color}33` } as CSSProperties}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="font-semibold text-[#18120E]">{province.name}</span>
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: isUnlocked ? province.color : "#D7CEC4" }}
                    />
                  </div>
                  <div className="mb-3 text-2xl text-[#7A6E64] transition-transform duration-300 group-hover:scale-110">{province.stamp}</div>
                  {/* 进度条：宽度百分比 = 已通过题数 / 总题数，最大 100% */}
                  <div className="h-2 overflow-hidden rounded-full bg-[rgba(24,18,14,0.08)]">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${totalQuestions ? Math.min(100, (passed / totalQuestions) * 100) : 0}%`,
                        backgroundColor: province.color,
                      }}
                    />
                  </div>
                  <div className="mt-2 text-xs text-[#7A6E64]">{passed}/{totalQuestions || 1} 题</div>
                  {/* 开始答题按钮：默认半透明，悬停时高亮（卡片整体作为 Link 可点击） */}
                  <div className="mt-3 flex items-center justify-center gap-1.5 rounded-md bg-[rgba(24,18,14,0.04)] py-2 text-xs font-medium text-[#7A6E64] transition-colors duration-300 group-hover:bg-[#18120E] group-hover:text-[#F9F5EF]">
                    <span>开始答题</span>
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 12 12"
                      fill="none"
                      className="transition-transform group-hover:translate-x-0.5"
                    >
                      <path d="M3 6h6m0 0L6 3m3 3L6 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* 大区分组展示：按华北/华东/华南等大区将省份分组，三列布局 */}
        <section className="grid gap-6 lg:grid-cols-3">
          {regions.map((region) => (
            <div key={region} className="app-card">
              <h3 className="mb-4 font-serif text-xl font-semibold text-[#18120E]">{region}</h3>
              <div className="space-y-3">
                {provinces.filter((province) => province.region === region).map((province) => (
                  <div key={province.code} className="flex items-center justify-between text-sm">
                    <span className="text-[#7A6E64]">{province.name}</span>
                    <span className="text-[#C07B1A]">{province.stamp}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}

/**
 * 题库浏览页 - 按分类列出所有已审核题目
 *
 * 功能：
 * 1. 从数据库查询所有已审核通过（status = 'approved'）的题目
 * 2. 按省份编码和分类排序展示
 * 3. 每张题目卡片显示分类标签、难度星级、非遗名称、题目描述和地点
 * 4. 提供"随机开始"快速入口和分类标签展示
 * 5. 点击"挑战"可直接进入该省份的答题模式
 *
 * 服务端组件，数据从 SQLite 数据库查询。
 */

import Link from "next/link";
import Navbar from "@/components/layout/navbar";
import { getDb, mapQuestion } from "@/lib/db/sqlite";

/** 强制动态渲染，题库数据会随用户出题实时更新 */
export default function QuizPage() {
  // 查询所有已审核通过的题目，按省份和分类排序（便于用户按地区浏览）
  const rows = getDb()
    .prepare("SELECT * FROM questions WHERE status = 'approved' ORDER BY province_code, category")
    .all()
    .map((row) => mapQuestion(row as Record<string, unknown>));

  // 提取不重复的分类列表，用于顶部分类标签展示
  const categories = Array.from(new Set(rows.map((question) => question.category)));

  return (
    <div className="app-shell">
      <Navbar />
      <main className="app-main">
        <section className="app-page-head">
          <h1 className="app-title">非遗题库</h1>
        </section>

        {/* 快捷操作 + 分类标签：随机开始按钮突出显示，分类标签为纯展示（未实现筛选功能） */}
        <section className="mb-8 flex flex-wrap gap-3">
          <Link href="/play" className="app-primary">随机开始</Link>
          {categories.map((category) => (
            <span key={category} className="rounded-full border border-[rgba(24,18,14,0.1)] bg-white px-4 py-2 text-sm text-[#7A6E64]">
              {category}
            </span>
          ))}
        </section>

        <section className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {rows.map((question) => (
            <article key={question.id} className="app-card transition hover:-translate-y-0.5 hover:border-[#18120E]">
              <div className="mb-4 flex items-center justify-between">
                <span className="rounded-full bg-[#C07B1A]/10 px-3 py-1 text-xs font-medium text-[#8C5510]">{question.category}</span>
                {/* 难度星级：用重复的星号字符表示 1-3 星难度 */}
                <span className="text-sm text-[#7A6E64]">{"★".repeat(question.difficulty)}</span>
              </div>
              <h2 className="mb-3 font-serif text-xl font-semibold text-[#18120E]">{question.heritageName}</h2>
              <p className="mb-5 line-clamp-3 text-sm leading-relaxed text-[#7A6E64]">{question.title}</p>
              <div className="flex items-center justify-between">
                <span className="text-sm text-[#7A6E64]">{question.province} · {question.city}</span>
                <Link href={`/play?province=${question.provinceCode}`} className="text-sm font-semibold text-[#C07B1A]">挑战</Link>
              </div>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}

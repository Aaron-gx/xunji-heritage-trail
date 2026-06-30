/**
 * 排行榜页面 - 总分排名 + 分类统计
 *
 * 功能：
 * 1. 全国排行榜：按总分降序展示前 20 名用户，显示答题数、出题数和创作者等级
 * 2. 分类表现：按非遗类别统计答题数量和平均分
 * 3. 每周挑战展示卡片
 *
 * 服务端组件，数据从 SQLite 数据库直接查询。
 * 排序优先级：总分 > 答题数（同分时答题多的排前面）。
 */

import Navbar from "@/components/layout/navbar";
import { getDb } from "@/lib/db/sqlite";

/** 强制动态渲染，排行榜数据需要实时更新 */
export const dynamic = "force-dynamic";

/**
 * 排行榜用户数据结构
 * - creator_level: 创作者等级，根据出题数量和质量提升
 */
interface LeaderboardUser {
  username: string;
  display_name: string;
  avatar_url: string | null;
  total_score: number;
  questions_answered: number;
  questions_created: number;
  creator_level: number;
}

/**
 * 分类统计数据结构
 * - count: 该分类下的答题总数
 * - avg_score: 该分类的平均分（可能为 null，当无答题记录时）
 */
interface CategoryStat {
  category: string;
  count: number;
  avg_score: number | null;
}

export default function LeaderboardPage() {
  // 查询排行榜前 20 名：按总分降序，同分时按答题数降序
  const rows = getDb()
    .prepare(`
      SELECT username, display_name, avatar_url, total_score, questions_answered, questions_created, creator_level
      FROM users
      ORDER BY total_score DESC, questions_answered DESC
      LIMIT 20
    `)
    .all() as LeaderboardUser[];

  // 查询各分类的答题统计：联表计算每个分类的答题次数和平均分
  const categories = getDb()
    .prepare(`
      SELECT questions.category, COUNT(*) as count, ROUND(AVG(answers.score), 1) as avg_score
      FROM answers
      JOIN questions ON questions.id = answers.question_id
      GROUP BY questions.category
      ORDER BY count DESC
    `)
    .all() as CategoryStat[];

  return (
    <div className="app-shell">
      <Navbar />
      <main className="app-main max-w-6xl">
        <section className="app-page-head">
          <h1 className="app-title">他们的足迹</h1>
        </section>

        {/* 双栏布局：左侧排行榜主体（占 1.4 份），右侧分类统计和挑战卡片（占 0.6 份） */}
        <div className="grid gap-8 lg:grid-cols-[1.4fr_0.6fr]">
          {/* 全国排行榜：展示排名、用户信息和总分 */}
          <section className="app-card">
            <h2 className="app-card-title">全国榜</h2>
            <div className="space-y-3" role="list" aria-label="排行榜列表">
              {rows.map((user, index) => (
                <div
                  key={user.username}
                  role="listitem"
                  className="grid grid-cols-[48px_1fr_auto] items-center gap-3 rounded-lg border border-[var(--border)] p-4 sm:grid-cols-[56px_1fr_auto] sm:gap-4"
                >
                  <div className="text-center text-xl font-bold text-ink sm:text-2xl">#{index + 1}</div>
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-ink">{user.display_name}</div>
                    <div className="text-xs text-muted sm:text-sm">
                      答题 {user.questions_answered} · 出题 {user.questions_created} · Lv.{user.creator_level}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xl font-bold text-amber sm:text-2xl">{user.total_score}</div>
                    <div className="text-xs text-muted">分</div>
                  </div>
                </div>
              ))}
              {rows.length === 0 && (
                <p className="py-8 text-center text-sm text-muted">暂无排行榜数据。</p>
              )}
            </div>
          </section>

          {/* 右侧边栏：分类统计 + 每周挑战卡片 */}
          <aside className="space-y-6">
            {/* 分类表现：展示每个非遗类别的平均答题分数 */}
            <div className="app-card">
              <h2 className="app-card-title">分类表现</h2>
              <div className="space-y-3">
                {categories.length ? categories.map((item) => (
                  <div key={item.category} className="flex items-center justify-between text-sm">
                    <span className="text-muted">{item.category}</span>
                    <span className="font-semibold text-ink">{item.avg_score ?? 0} 分</span>
                  </div>
                )) : <p className="text-sm text-muted">完成第一题后这里会出现分类统计。</p>}
              </div>
            </div>
            <div className="rounded-lg border border-amber/25 bg-ink p-6 text-paper shadow-card">
              <h2 className="mb-2 font-serif text-2xl font-semibold">每周挑战</h2>
              <p className="text-sm leading-relaxed text-paper/75">
                排行榜汇总全站积分表现，可用于查看近期答题活跃度与文化探索成果。
              </p>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

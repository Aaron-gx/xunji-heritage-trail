/**
 * 个人答题记录页面 - 统计汇总 + 答题列表
 *
 * 功能：
 * 1. 显示答题次数、平均分、最高分、平均误差距离等统计指标
 * 2. 以列表形式展示最近 100 条答题记录
 * 3. 每条记录显示非遗名称、分类、地点、分数、距离和省份是否正确
 * 4. 点击记录可跳转到对应的答题结果详情页
 *
 * 服务端组件，数据从 SQLite 数据库直接查询。
 */

import Link from "next/link";
import Navbar from "@/components/layout/navbar";
import { getCurrentUser } from "@/lib/auth";
import { DEMO_USER_ID, getDb } from "@/lib/db/sqlite";

/** 强制动态渲染，确保每次请求获取最新记录 */
export const dynamic = "force-dynamic";

/**
 * 答题记录数据结构
 * 通过 JOIN questions 表获取题目相关信息（名称、分类、地点）
 */
interface AnswerRecord {
  id: string;
  heritage_name: string;  // 非遗项目名称
  title: string;          // 题目描述
  category: string;       // 非遗分类
  province: string;       // 所属省份
  city: string;           // 所属城市
  score: number;          // 得分
  distance_km: number;    // 标注点与正确位置的距离（公里）
  is_province_correct: number;  // 省份是否正确（0/1）
  created_at: string;     // 答题时间
}

/**
 * 格式化日期为中文友好格式（月/日 时:分）
 * 注意：数据库存储的是 UTC 时间，追加 "Z" 后缀让 Date 构造函数按 UTC 解析，
 * 再通过 toLocaleString 转换为本地时区显示
 */
function formatDate(value: string) {
  return new Date(`${value.replace(" ", "T")}Z`).toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * 答题记录页面组件
 * 未登录用户使用 DEMO_USER_ID（游客模式）
 */
export default function RecordsPage() {
  const currentUser = getCurrentUser();
  const userId = currentUser?.id ?? DEMO_USER_ID;
  // 联表查询：answers JOIN questions，获取答题记录和对应题目信息
  // 按创建时间倒序排列，限制 100 条避免页面过长
  const rows = getDb()
    .prepare(`
      SELECT
        answers.*,
        questions.heritage_name,
        questions.title,
        questions.category,
        questions.province,
        questions.city
      FROM answers
      JOIN questions ON questions.id = answers.question_id
      WHERE answers.user_id = ?
      ORDER BY answers.created_at DESC
      LIMIT 100
    `)
    .all(userId) as AnswerRecord[];

  // 计算统计指标：总分、平均分、最高分、平均误差距离
  const totalScore = rows.reduce((sum, row) => sum + Number(row.score), 0);
  const averageScore = rows.length ? Math.round(totalScore / rows.length) : 0;
  const bestScore = rows.reduce((best, row) => Math.max(best, Number(row.score)), 0);
  // 平均距离保留一位小数，用于展示
  const averageDistance = rows.length
    ? Math.round((rows.reduce((sum, row) => sum + Number(row.distance_km), 0) / rows.length) * 10) / 10
    : 0;

  return (
    <div className="app-shell">
      <Navbar />
      <main className="app-main max-w-6xl">
        <section className="app-page-head">
          <h1 className="app-title">我的寻迹记录</h1>
          <div className="flex flex-wrap gap-3">
            <Link href="/play" className="app-primary">
              继续答题
            </Link>
            <Link href="/profile" className="app-secondary">
              返回个人中心
            </Link>
          </div>
        </section>

        <section className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-4">
          <div className="app-stat">
            <div className="text-3xl font-bold text-amber">{rows.length}</div>
            <div className="mt-1 text-sm text-muted">答题次数</div>
          </div>
          <div className="app-stat">
            <div className="text-3xl font-bold text-amber">{averageScore}</div>
            <div className="mt-1 text-sm text-muted">平均分</div>
          </div>
          <div className="app-stat">
            <div className="text-3xl font-bold text-teal">{bestScore}</div>
            <div className="mt-1 text-sm text-muted">最高分</div>
          </div>
          <div className="app-stat">
            <div className="text-3xl font-bold text-ink">{averageDistance}</div>
            <div className="mt-1 text-sm text-muted">平均误差公里</div>
          </div>
        </section>

        <section className="app-card">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 className="font-serif text-2xl font-semibold text-[#18120E]">全部记录</h2>
            <span className="text-sm text-[#7A6E64]">最近 100 条</span>
          </div>

          {rows.length ? (
            <div className="divide-y divide-[rgba(24,18,14,0.08)]">
              {rows.map((answer) => (
                <Link
                  key={answer.id}
                  href={`/result?id=${answer.id}`}
                  className="grid gap-3 py-4 transition hover:bg-[#F9F5EF] md:grid-cols-[1fr_auto] md:items-center"
                >
                  <div className="min-w-0">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <h3 className="font-serif text-xl font-semibold text-[#18120E]">{answer.heritage_name}</h3>
                      <span className="rounded-full bg-[#C07B1A]/10 px-3 py-1 text-xs text-[#8C5510]">
                        {answer.category}
                      </span>
                    </div>
                    <p className="line-clamp-1 text-sm text-[#7A6E64]">{answer.title}</p>
                    <p className="mt-2 text-sm text-[#7A6E64]">
                      {answer.province} · {answer.city} · {formatDate(answer.created_at)}
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center md:w-72">
                    <div className="rounded-lg bg-[#F2ECE2] px-3 py-2">
                      <div className="font-bold text-[#C07B1A]">{answer.score}</div>
                      <div className="text-xs text-[#7A6E64]">分</div>
                    </div>
                    <div className="rounded-lg bg-[#F9F5EF] px-3 py-2">
                      <div className="font-bold text-[#18120E]">{answer.distance_km}</div>
                      <div className="text-xs text-[#7A6E64]">公里</div>
                    </div>
                    <div className="rounded-lg bg-[#E3EDE9] px-3 py-2">
                      <div className="font-bold text-[#1A6B5A]">{answer.is_province_correct ? "是" : "否"}</div>
                      <div className="text-xs text-[#7A6E64]">省份</div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="rounded-lg bg-[#F9F5EF] p-8 text-center">
              {/* 空状态：引导用户开始答题 */}
              <p className="mb-5 text-sm text-[#7A6E64]">还没有答题记录，完成一次地图标点后这里会自动保存。</p>
              <Link href="/play" className="app-primary">
                开始答题
              </Link>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

/**
 * 个人中心页面 - 头像 + 统计 + 热力图 + 印章墙 + 最近答题 + 出题
 *
 * 功能模块：
 * 1. 用户信息卡片：头像、昵称、账号、创作者等级
 * 2. 统计概览：总积分、答题数、出题数、印章数
 * 3. 答题热力图：类似 GitHub 贡献图，展示答题时间分布
 * 4. 省份印章墙：已解锁的文化印章展示
 * 5. 最近答题：最近 8 条答题记录快捷入口
 * 6. 我的出题：最近 5 条出题记录及审核状态
 *
 * 服务端组件，所有数据从 SQLite 数据库直接查询。
 * 未登录用户使用 DEMO_USER_ID 显示游客数据。
 */

import Image from "next/image";
import Link from "next/link";
import Navbar from "@/components/layout/navbar";
import AnswerHeatmap from "@/components/profile/answerheatmap";
import { getCurrentUser } from "@/lib/auth";
import { DEMO_USER_ID, getDb } from "@/lib/db/sqlite";

/** 强制动态渲染，个人数据需要每次请求实时获取 */
export const dynamic = "force-dynamic";

/**
 * 用户资料数据结构
 * - creator_level: 创作者等级，根据出题贡献提升
 * - avatar_url: 头像地址，为 null 时使用默认头像
 */
interface UserProfile {
  id: string;
  display_name: string;
  username: string;
  avatar_url: string | null;
  creator_level: number;
  total_score: number;
  questions_answered: number;
  questions_created: number;
}

/**
 * 答题记录摘要（用于最近答题列表）
 * 只取展示需要的字段，避免查询不必要的列
 */
interface AnswerRecord {
  id: string;
  heritage_name: string;
  province: string;
  distance_km: number;
  score: number;
}

/**
 * 已解锁的省份印章记录
 * - stamp_name: 印章的名称（如"黔山贵水"）
 */
interface StampRecord {
  province_code: string;
  province_name: string;
  stamp_name: string;
}

/**
 * 用户出题记录
 * - status: 审核状态（"approved" 已入题库 / "pending" 待审核）
 */
interface CreatedQuestion {
  id: string;
  heritage_name: string;
  province: string;
  city: string;
  category: string;
  status: string;
}

export default function ProfilePage() {
  const db = getDb();
  const currentUser = getCurrentUser();
  const userId = currentUser?.id ?? DEMO_USER_ID;
  const isLoggedIn = !!currentUser;

  // 查询用户基本资料
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as UserProfile | undefined;
  // 查询最近 8 条答题记录（含题目信息），用于"最近答题"卡片
  const answers = db
    .prepare(`
      SELECT answers.*, questions.heritage_name, questions.province
      FROM answers
      JOIN questions ON questions.id = answers.question_id
      WHERE answers.user_id = ?
      ORDER BY answers.created_at DESC
      LIMIT 8
    `)
    .all(userId) as AnswerRecord[];
  // 查询全部答题记录的时间和分数，用于热力图渲染
  const allAnswers = db
    .prepare(`
      SELECT created_at, score
      FROM answers
      WHERE user_id = ?
      ORDER BY created_at DESC
    `)
    .all(userId) as { created_at: string; score: number }[];
  // 查询已解锁的省份印章，按获得时间倒序
  const stamps = db
    .prepare("SELECT * FROM province_progress WHERE user_id = ? AND is_unlocked = 1 ORDER BY stamp_earned_at DESC")
    .all(userId) as StampRecord[];
  // 查询用户出题记录，最近 5 条
  const createdQuestions = db
    .prepare("SELECT * FROM questions WHERE creator_id = ? ORDER BY created_at DESC LIMIT 5")
    .all(userId) as CreatedQuestion[];

  if (!user) {
    return (
      <div className="app-shell">
        <Navbar />
        <main className="app-main max-w-3xl text-center">
          <h1 className="app-title mb-4">用户信息加载失败</h1>
          <p className="mb-8 text-muted">请先登录后再访问个人中心。</p>
          <Link href="/login" className="app-primary">前往登录</Link>
        </main>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <Navbar />
      <main className="app-main max-w-6xl">
        {/* 用户信息卡片：头像 + 昵称 + 账号 + 等级，桌面端水平排列，移动端垂直排列 */}
        <section className="app-card mb-8 p-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-5">
              <Image
                src={user.avatar_url ?? "/avatar.svg"}
                alt={user.display_name}
                width={88}
                height={88}
                className="rounded-2xl"
              />
              <div>
                <h1 className="app-title">{user.display_name}</h1>
                <p className="mt-2 text-sm text-muted">
                  账号 {user.username} · 创作者等级 {user.creator_level}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              {!isLoggedIn && (
                <Link href="/login" className="app-secondary text-center">登录</Link>
              )}
              <Link href="/records" className="app-secondary text-center">答题记录</Link>
              <Link href="/create" className="app-primary text-center">贡献题目</Link>
            </div>
          </div>
        </section>

        {/* 统计概览：四宫格展示核心指标，使用 as const 断言确保类型推断正确 */}
        <section className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-4">
          {([
            ["总积分", user.total_score],
            ["答题数", user.questions_answered],
            ["出题数", user.questions_created],
            ["印章数", stamps.length],
          ] as const).map(([label, value]) => (
            <div key={label} className="app-stat">
              <div className="text-3xl font-bold text-amber">{value}</div>
              <div className="mt-1 text-sm text-muted">{label}</div>
            </div>
          ))}
        </section>

        {/* 答题热力图：类似 GitHub 贡献日历，展示答题时间分布和活跃度 */}
        <section className="app-card mb-8">
          <AnswerHeatmap answers={allAnswers} />
        </section>

        {/* 双栏布局：左侧印章墙 + 右侧最近答题 */}
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
          {/* 省份印章墙：展示通过省份题包后获得的文化印章 */}
          <section className="app-card">
            <h2 className="app-card-title">省份印章墙</h2>
            {stamps.length ? (
              <div className="grid grid-cols-2 gap-3">
                {stamps.map((stamp) => (
                  <div key={stamp.province_code} className="rounded-lg border border-amber/25 bg-amber/10 p-4">
                    <div className="font-semibold text-ink">{stamp.stamp_name}</div>
                    <div className="mt-1 text-sm text-muted">{stamp.province_name}</div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted">通过省份题包后会点亮印章。</p>
            )}
          </section>

          <section className="app-card">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 className="font-serif text-2xl font-semibold text-ink">最近答题</h2>
              <Link href="/records" className="text-sm font-semibold text-amber">查看全部</Link>
            </div>
            <div className="space-y-3">
              {answers.length ? answers.map((answer) => (
                <Link
                  key={answer.id}
                  href={`/result?id=${answer.id}`}
                  className="grid grid-cols-[1fr_auto] rounded-lg border border-[var(--border)] p-4 transition hover:border-ink"
                >
                  <div>
                    <div className="font-medium text-ink">{answer.heritage_name}</div>
                    <div className="text-sm text-muted">{answer.province} · 误差 {answer.distance_km} 公里</div>
                  </div>
                  <div className="text-2xl font-bold text-amber">{answer.score}</div>
                </Link>
              )) : <p className="text-sm text-muted">还没有答题记录，先去完成第一题吧。</p>}
            </div>
          </section>
        </div>

        {/* 我的出题：展示用户提交的题目及审核状态 */}
        <section className="app-card mt-8">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 className="font-serif text-2xl font-semibold text-ink">我的出题</h2>
            <Link href="/create" className="text-sm font-semibold text-amber">继续出题</Link>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {createdQuestions.length ? createdQuestions.map((question) => (
              <Link
                key={question.id}
                href={`/heritage?slug=${encodeURIComponent(question.id)}`}
                className="rounded-lg border border-[var(--border)] p-4 transition hover:border-ink"
              >
                <div className="mb-2 flex items-center justify-between gap-3">
                  <div className="font-medium text-ink">{question.heritage_name}</div>
                  <span className="rounded-full bg-teal/10 px-3 py-1 text-xs text-teal">
                    {question.status === "approved" ? "已入题库" : "待审核"}
                  </span>
                </div>
                <div className="text-sm text-muted">{question.province} · {question.city} · {question.category}</div>
              </Link>
            )) : <p className="text-sm text-muted">还没有贡献题目，可以先补充一条家乡线索。</p>}
          </div>
        </section>
      </main>
    </div>
  );
}

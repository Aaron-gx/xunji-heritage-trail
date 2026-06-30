/**
 * 答题结果页 - 地图对比 + 分数 + 距离
 *
 * 功能：
 * 1. 根据 URL 参数 id 从数据库查询答题记录
 * 2. 展示用户标注点与正确位置的地图对比
 * 3. 显示评分、距离误差、用时、省份是否正确等详细数据
 * 4. 展示半正矢公式的评分算法说明
 * 5. 展示该题的文化背景介绍
 * 6. 提供"下一题"、"省份闯关"、"排行榜"等导航入口
 *
 * 服务端组件，直接从 SQLite 数据库读取数据。
 */

import Link from "next/link";
import Navbar from "@/components/layout/navbar";
import ResultMapClient from "@/components/map/resultmapclient";
import { getDb, mapAnswer, mapQuestion } from "@/lib/db/sqlite";

/** 强制动态渲染，确保每次请求都获取最新的答题数据 */
export const dynamic = "force-dynamic";

/** 将经纬度格式化为 4 位小数，兼顾精度和可读性 */
function formatCoord(value: number) {
  return value.toFixed(4);
}

/**
 * 根据分数生成评价标题
 * - 80 分以上：精准标注（用户对地理位置有准确认知）
 * - 50-79 分：方向不错（大方向正确但有偏差）
 * - 50 分以下：继续寻迹（需要更多了解）
 */
function resultTitle(score: number) {
  if (score >= 80) return "精准标注";
  if (score >= 50) return "方向不错";
  return "继续寻迹";
}

/**
 * 答题结果页面组件
 * 通过 URL ?id=xxx 查询答题记录，找不到时显示友好提示
 */
export default function ResultPage({ searchParams }: { searchParams: { id?: string } }) {
  const db = getDb();
  const answerId = searchParams.id ?? "";
  // 查询答题记录，不存在时返回空（触发"未找到"提示）
  const answerRow = answerId ? db.prepare("SELECT * FROM answers WHERE id = ?").get(answerId) : null;

  if (!answerRow) {
    return (
      <div className="app-shell">
        <Navbar />
        <main className="mx-auto max-w-3xl px-6 py-20 text-center">
          <h1 className="app-title mb-4">没有找到这次答题记录</h1>
          <p className="mb-8 text-[#7A6E64]">请先完成一次答题，再查看对应结果。</p>
          <Link href="/play" className="app-primary inline-block">
            返回答题
          </Link>
        </main>
      </div>
    );
  }

  // 将数据库行转换为类型安全的对象，mapAnswer/mapQuestion 负责字段映射
  const answer = mapAnswer(answerRow as Record<string, unknown>);
  // 根据答题记录中的 questionId 查询对应的题目数据
  const question = mapQuestion(
    db.prepare("SELECT * FROM questions WHERE id = ?").get(answer.questionId) as Record<string, unknown>,
  );

  return (
    <div className="app-shell">
      <Navbar />
      <main className="app-main max-w-6xl">
        <section className="app-page-head">
          <h1 className="app-title">{resultTitle(answer.score)}</h1>
          <div className="rounded-lg border border-[#C07B1A]/25 bg-white px-6 py-4 text-right shadow-[0_8px_24px_rgba(24,18,14,0.04)]">
            <div className="text-4xl font-bold text-[#C07B1A]">{answer.score}</div>
            <div className="text-xs text-[#7A6E64]">分 · 误差 {answer.distanceKm} 公里</div>
          </div>
        </section>

        {/* 答案揭晓卡片：地图对比 + 标注点信息 + 详细数据 */}
        <section className="app-card mb-8">
          <h2 className="app-card-title">答案揭晓</h2>
          {/* 地图对比组件：同时标注用户提交点和正确位置，直观展示误差 */}
          <div className="mb-4 overflow-hidden rounded-lg">
            <ResultMapClient
              selected={{ lat: answer.submittedLat, lng: answer.submittedLng }}
              correct={{ lat: question.correctLat, lng: question.correctLng }}
            />
          </div>

          {/* 标注点信息对比：左侧深色为用户标注，右侧绿色为正确位置 */}
          <div className="mb-6 grid gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-[rgba(24,18,14,0.1)] bg-[#F9F5EF] p-4">
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#18120E]">
                <span className="h-3 w-3 rounded-full bg-[#18120E]" />
                你的标注点
              </div>
              <p className="text-sm text-[#7A6E64]">
                纬度 {formatCoord(answer.submittedLat)}，经度 {formatCoord(answer.submittedLng)}
              </p>
            </div>
            <div className="rounded-lg border border-[#1A6B5A]/20 bg-[#E3EDE9] p-4">
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#1A6B5A]">
                <span className="h-3 w-3 rounded-full bg-[#1A6B5A]" />
                正确位置
              </div>
              <p className="text-sm text-[#3F514B]">
                {question.province} · {question.city}，纬度 {formatCoord(question.correctLat)}，经度 {formatCoord(question.correctLng)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <div className="rounded-lg bg-[#E3EDE9] p-4 text-center">
              <div className="mb-1 text-2xl font-bold text-[#1A6B5A]">{answer.isProvinceCorrect ? "是" : "否"}</div>
              <div className="text-sm text-[#7A6E64]">省份接近</div>
            </div>
            <div className="rounded-lg bg-[#F2ECE2] p-4 text-center">
              <div className="mb-1 text-2xl font-bold text-[#C07B1A]">{answer.distanceKm} 公里</div>
              <div className="text-sm text-[#7A6E64]">两点距离</div>
            </div>
            <div className="rounded-lg bg-white p-4 text-center ring-1 ring-[rgba(24,18,14,0.08)]">
              <div className="mb-1 text-2xl font-bold text-[#18120E]">{answer.timeTakenSec ?? 0} 秒</div>
              <div className="text-sm text-[#7A6E64]">答题用时</div>
            </div>
            <div className="rounded-lg bg-white p-4 text-center ring-1 ring-[rgba(24,18,14,0.08)]">
              <div className="mb-1 text-2xl font-bold text-[#18120E]">{question.city}</div>
              <div className="text-sm text-[#7A6E64]">正确地点</div>
            </div>
          </div>
        </section>

        {/* 评分算法说明：向用户透明展示评分逻辑，增加信任感 */}
        <section className="app-card mb-8">
          <h2 className="app-card-title">距离与评分依据</h2>
          <p className="mb-4 leading-relaxed text-[#7A6E64]">
            系统保存你点击地图时得到的经纬度，再与题库中的正确经纬度计算球面距离。当前距离为
            <strong> {answer.distanceKm} 公里</strong>。
          </p>
          <div className="rounded-lg border-l-4 border-[#C07B1A] bg-[#C07B1A]/10 p-4 text-sm leading-6 text-[#6B5A48]">
            <p className="font-semibold text-[#8C5510]">计算方法</p>
            <p>
              使用半正矢公式计算两点在地球球面上的大圆距离，地球半径取 6371 公里。分数再按距离分段换算：
              50 公里内接近满分，200 公里内高分，500 公里内中等分，超过 500 公里后按距离递减。
            </p>
          </div>
        </section>

        {/* 文化背景介绍：答题后展示非遗知识，体现"以题促学"的产品理念 */}
        <section className="app-card mb-8">
          <h2 className="app-card-title">文化背景 · {question.heritageName}</h2>
          <p className="mb-6 text-base leading-8 text-[#7A6E64]">{question.cultureContent}</p>
          <div className="rounded-lg border-l-4 border-[#C07B1A] bg-[#F2ECE2] p-4 text-sm text-[#6B5A48]">
            <p>
              <strong>线索：</strong>
              {question.province} · {question.city} · {question.category}
            </p>
            <p className="mt-2">
              <strong>配图说明：</strong>
              根据题目文化背景生成对应的非遗场景配图。
            </p>
          </div>
        </section>

        <div className="flex flex-col justify-center gap-4 sm:flex-row">
          <Link href="/play" className="app-primary text-center">
            下一题
          </Link>
          <Link href="/map" className="app-secondary text-center">
            查看省份闯关
          </Link>
          <Link href="/leaderboard" className="app-secondary text-center">
            排行榜
          </Link>
        </div>
      </main>
    </div>
  );
}

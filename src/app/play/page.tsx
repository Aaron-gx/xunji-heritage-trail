/**
 * 核心答题页面 —— 寻迹（拾迹）的主游戏入口
 *
 * 本文件承担以下职责：
 * 1. 专题选择：未指定 topic 时展示"专题书架"，用户可选择不同非遗主题
 * 2. 全屏地图答题：选择专题后进入沉浸式地图答题界面，用户在中国地图上标注答案位置
 * 3. 多人房间支持：通过 room 参数接入多人对战，包含倒计时、对手答案对比、观战模式
 * 4. 连续模式：单人答题时可开启连续模式，答完自动倒计时进入下一题
 * 5. 分数汇总：所有题目答完后展示详细的成绩报告，包括总分、平均分、省份命中率等
 * 6. 每日挑战：支持 daily 专题，追踪连续答题天数（streak）
 *
 * 页面路由结构：
 * - /play              → 显示专题选择书架
 * - /play?topic=xxx    → 进入对应专题的答题界面
 * - /play?room=CODE    → 进入多人对战答题（自动 topic=all）
 */

"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Navbar from "@/components/layout/navbar";
import { useAuth } from "@/components/auth-context";
import { topicByCode, topics, type Topic } from "@/lib/data/topics";

/**
 * 地图组件采用动态导入（dynamic import），因为地图渲染涉及大量 DOM 操作和样式计算，
 * SSR 环境下无法正确渲染，必须仅在客户端加载
 */
const ClickMap = dynamic(() => import("@/components/map/clickmap"), { ssr: false });

/** 地理坐标点，用于表示用户点击位置和正确答案位置 */
type Point = { lat: number; lng: number };

/**
 * 题目数据结构
 * 从 /api/questions 接口获取，包含题目描述、非遗名称、所属省份城市、难度等信息
 */
type Question = {
  id: string;            // 题目唯一标识
  title: string;         // 题目描述文本（线索内容）
  heritageName: string;  // 非遗项目名称（用于展示标题）
  category: string;      // 非遗类别，如"传统技艺"、"民俗"等
  province: string;      // 所属省份
  city: string;          // 所属城市
  difficulty: number;    // 难度等级（1-5），对应星数展示
  hint?: string;         // 可选提示信息
  aiImageUrl?: string;   // AI 生成的配图 URL
};

/**
 * 答题结果
 * 从 /api/answers 接口返回，包含得分、误差距离、正确位置、文化知识内容等
 * 在多人模式下还包含所有玩家的答题数据
 */
type AnswerResult = {
  score: number;                // 本题得分（0-100）
  distanceKm: number;          // 用户标注点与正确位置的距离（公里）
  correctLat: number;          // 正确位置的纬度
  correctLng: number;          // 正确位置的经度
  correctProvince: string;     // 正确的省份
  correctCity: string;         // 正确的城市
  cultureContent: string;      // 文化知识解析文本，答对后展示
  isProvinceCorrect: boolean;  // 用户是否猜对了省份（用于统计省份命中率）
  isRegionCorrect: boolean;    // 用户是否猜对了大致区域
  multiplayerAnswers?: MultiplayerAnswer[]; // 多人模式下其他玩家的答案
};

/**
 * 答题记录 = 答题结果 + 题目元信息
 * 用于在分数汇总页展示每道题的详细答题情况
 */
type AnswerRecord = AnswerResult & {
  questionId: string;     // 对应的题目 ID
  heritageName: string;   // 非遗项目名称
  title: string;          // 题目描述
};

/** 当前登录用户信息（仅需 id 和显示名称） */
type CurrentUser = {
  id: string;
  displayName: string;
};

/**
 * 多人模式中单个玩家的答题数据
 * 用于在答题结果中展示对手的标点位置、得分和用时
 */
type MultiplayerAnswer = {
  id: string;              // 答题记录 ID
  userId: string;          // 玩家用户 ID
  displayName: string;     // 玩家显示名称
  submittedLat: number;    // 玩家提交的纬度
  submittedLng: number;    // 玩家提交的经度
  score: number;           // 该玩家的得分
  distanceKm: number;      // 该玩家的误差距离
  timeTakenSec: number | null; // 该玩家的答题用时（秒）
};

/**
 * 房间状态信息
 * 从 /api/rooms 接口获取，用于多人对战时同步房间配置
 */
type RoomState = {
  roomCode: string;         // 房间邀请码
  roundTimeSec?: number;    // 每题限时（秒）
  isSpectator?: boolean;    // 当前用户是否为观战者
};

/**
 * 统一的 API 响应格式
 * 所有后端接口返回此结构，通过 code/success 判断请求是否成功
 */
type ApiResponse<T> = {
  code?: number;      // HTTP 状态码
  success: boolean;   // 请求是否成功
  data?: T;           // 响应数据
  message?: string;   // 错误信息
};

/**
 * 页面主题色变量 —— 作为 CSS 自定义属性注入
 * 统一管理整个页面的配色方案：墨色文字、宣纸底色、琥珀色强调等
 * 使用 as React.CSSProperties 断言，让 TypeScript 允许 CSS 自定义属性
 */
const pageStyle = {
  "--ink": "#18120E",                // 主文字色（深墨色）
  "--paper": "#F9F5EF",             // 页面底色（宣纸色）
  "--amber": "#C07B1A",             // 主强调色（琥珀色）
  "--amber-dark": "#8C5510",        // 深琥珀色，用于 hover 状态
  "--amber-glow": "rgba(192,123,26,0.15)", // 琥珀色半透明背景
  "--muted": "#7A6E64",             // 辅助文字色（灰褐色）
  "--border": "rgba(24,18,14,0.1)", // 边框颜色
} as React.CSSProperties;

/**
 * 专题卡片组件 —— 专题选择页面中的单个卡片
 * 每个专题（如"饮食与技艺"、"节庆习俗"）对应一张卡片，
 * 点击后跳转到该专题的答题界面（/play?topic=xxx）
 *
 * 设计要点：
 * - 顶部彩色条纹使用 topic.accent 色，每个专题有独立的视觉标识
 * - 悬停时轻微上浮 + 阴影增强，提供交互反馈
 * - 卡片内容包括专题编号、标题、副标题和描述
 */
function TopicCard({ topic, index }: { topic: Topic; index: number }) {
  return (
    <Link
      href={`/play?topic=${topic.code}`}
      aria-label={`选择${topic.title}`}
      className="group relative flex min-h-[220px] flex-col rounded-lg border border-[rgba(24,18,14,0.1)] bg-white p-6 text-left shadow-[0_8px_24px_rgba(24,18,14,0.04)] transition duration-300 hover:-translate-y-0.5 hover:border-[rgba(192,123,26,0.35)] hover:shadow-[0_12px_32px_rgba(24,18,14,0.08)]"
    >
      <div className="absolute inset-x-0 top-0 h-1 opacity-90" style={{ backgroundColor: topic.accent }} />

      <div className="flex h-full flex-col">
        <span className="mb-5 text-xs font-medium tracking-[0.18em] text-[var(--amber-dark)]">
          专题 {String(index + 1).padStart(2, "0")}
        </span>
        <h2 className="mb-2 font-serif text-2xl font-semibold leading-tight text-[var(--ink)]">{topic.title}</h2>
        <p className="mb-4 text-sm tracking-[0.16em] text-[var(--muted)]">{topic.subtitle}</p>
        <p className="text-sm leading-7 text-[var(--muted)]">{topic.description}</p>
        <span className="mt-6 inline-flex h-10 w-fit items-center rounded-full bg-[var(--ink)] px-5 text-sm text-[var(--paper)] transition group-hover:bg-[var(--amber)]">
          进入答题
        </span>
      </div>
    </Link>
  );
}

/**
 * 专题选择书架 —— 当 URL 中没有 topic 参数时展示此组件
 * 以网格卡片形式展示所有可用的非遗专题，用户选择后进入答题
 *
 * 布局说明：
 * - 移动端 1 列 → sm 2 列 → xl 5 列响应式网格
 * - 页面标题"选择一本专题书"使用衬线字体，呼应非遗文化主题
 */
function TopicShelf() {
  return (
    <>
      <Navbar />
      <main className="min-h-[calc(100vh-64px)] bg-[var(--paper)] px-5 py-8 text-[var(--ink)] sm:px-8 lg:px-12" style={pageStyle}>
        <h1 className="mx-auto mb-6 max-w-6xl font-serif text-3xl font-semibold text-[var(--ink)]">选择一本专题书</h1>

        <section className="mx-auto grid max-w-6xl gap-4 pb-16 md:grid-cols-2 xl:grid-cols-5">
          {topics.map((topic, index) => (
            <TopicCard key={topic.code} topic={topic} index={index} />
          ))}
        </section>
      </main>
    </>
  );
}

/* ── 骨架屏组件 ── */

/**
 * 基础骨架屏单元 —— 用于加载状态的占位动画
 * 使用 Tailwind 的 animate-pulse 实现脉冲动画效果
 * 通过 className 控制不同尺寸，以适配各种布局场景
 */
function Skeleton({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-[rgba(24,18,14,0.06)] ${className ?? ""}`} />;
}

/**
 * 答题区域骨架屏 —— 在题目数据加载期间显示
 * 模拟答题区域的三栏布局（题目信息 + 线索描述 + 操作按钮）
 * 让用户感知页面正在加载，减少等待焦虑感
 */
function QuizSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-[0.75fr_1fr_auto] lg:items-center">
      <div className="space-y-3">
        <Skeleton className="h-3 w-36" />
        <Skeleton className="h-7 w-64" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-4/5" />
      </div>
      <Skeleton className="h-11 w-32 rounded-full" />
    </div>
  );
}

/**
 * 分数汇总页面 —— 所有题目答完后展示的详细成绩报告
 *
 * 包含以下内容：
 * 1. 统计卡片：平均分、总分、省份命中数、平均误差公里数
 * 2. 答题明细：每道题的得分、误差、省份命中情况，多人模式下展示对手数据
 * 3. 操作按钮：重选专题 / 再来一轮
 *
 * 特殊逻辑：
 * - 每日挑战（topic.code === "daily"）会追踪连续答题天数（streak），
 *   通过 localStorage 记录上次答题日期，判断是否连续
 * - 多人模式下，每题会额外展示所有对手的答题详情
 */
function ScoreSummary({
  topic,
  records,
  totalQuestions,
  onRestart,
}: {
  topic: Topic;
  records: AnswerRecord[];
  totalQuestions: number;
  onRestart: () => void;
}) {
  const totalScore = records.reduce((sum, record) => sum + record.score, 0);
  const averageScore = records.length ? Math.round(totalScore / records.length) : 0;
  const averageDistance = records.length
    ? Math.round((records.reduce((sum, record) => sum + record.distanceKm, 0) / records.length) * 10) / 10
    : 0;
  const provinceHits = records.filter((record) => record.isProvinceCorrect).length;

  /**
   * 每日挑战连续天数追踪逻辑
   *
   * 设计思路：
   * - 使用 localStorage 持久化记录，不依赖后端
   * - 通过比较"上次答题日期"和"今天"的差值判断是否连续
   * - 差值为 1 天 → 连续天数 +1（正常连续）
   * - 差值 > 1 天 → 重置为 1（断签了，今天是新的一天）
   * - 无历史记录 → 从 1 开始（首次答题）
   * - 差值为 0 天 → 不做任何操作（今天已经打过卡）
   *
   * 注意：这段逻辑在渲染阶段执行（非 useEffect），因为组件此时已经渲染完毕，
   * 且仅在 records.length > 0 时执行，不会导致额外重渲染
   */
  if (topic.code === "daily" && records.length > 0) {
    const today = new Date().toISOString().split('T')[0];
    const lastDate = localStorage.getItem('xunji_last_daily_date');
    let streak = parseInt(localStorage.getItem('xunji_daily_streak') || '0');

    if (lastDate !== today) {
      const last = lastDate ? new Date(lastDate) : null;
      const now = new Date(today);
      const diffDays = last ? Math.floor((now.getTime() - last.getTime()) / (1000 * 60 * 60 * 24)) : 0;

      if (diffDays === 1 || !last) {
        streak += 1;  // 昨天答过（连续）或首次答题
      } else if (diffDays > 1) {
        streak = 1;   // 断签了，重新开始计数
      }

      localStorage.setItem('xunji_daily_streak', streak.toString());
      localStorage.setItem('xunji_last_daily_date', today);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--paper)] px-5 py-8 text-[var(--ink)] sm:px-8 lg:px-12" style={pageStyle}>
      <main className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[rgba(24,18,14,0.1)] pb-5">
          <div className="flex gap-3">
            <Link
              href="/play"
              className="rounded-full border border-[rgba(24,18,14,0.15)] px-5 py-2 text-sm text-[var(--ink)] transition hover:border-[var(--ink)]"
            >
              重选专题
            </Link>
            <button
              type="button"
              onClick={onRestart}
              className="rounded-full bg-[var(--ink)] px-5 py-2 text-sm text-[var(--paper)] transition hover:bg-[var(--amber)]"
            >
              再来一轮
            </button>
          </div>
        </div>

        <section className="mb-6 grid gap-4 md:grid-cols-4">
          <div className="rounded-lg bg-white p-5 shadow-[0_8px_24px_rgba(24,18,14,0.04)]">
            <div className="text-3xl font-bold text-[var(--amber)]">{averageScore}</div>
            <div className="mt-2 text-sm text-[var(--muted)]">平均分</div>
          </div>
          <div className="rounded-lg bg-white p-5 shadow-[0_8px_24px_rgba(24,18,14,0.04)]">
            <div className="text-3xl font-bold text-[var(--ink)]">{totalScore}</div>
            <div className="mt-2 text-sm text-[var(--muted)]">总分</div>
          </div>
          <div className="rounded-lg bg-white p-5 shadow-[0_8px_24px_rgba(24,18,14,0.04)]">
            <div className="text-3xl font-bold text-[#1A6B5A]">
              {provinceHits}/{totalQuestions}
            </div>
            <div className="mt-2 text-sm text-[var(--muted)]">省份接近</div>
          </div>
          <div className="rounded-lg bg-white p-5 shadow-[0_8px_24px_rgba(24,18,14,0.04)]">
            <div className="text-3xl font-bold text-[var(--ink)]">{averageDistance}</div>
            <div className="mt-2 text-sm text-[var(--muted)]">平均误差公里</div>
          </div>
        </section>

        <section className="rounded-lg border border-[rgba(24,18,14,0.1)] bg-white p-4 shadow-[0_10px_28px_rgba(24,18,14,0.05)]">
          <div className="mb-3 flex items-center justify-between gap-3 px-1">
            <h2 className="font-serif text-xl font-semibold text-[var(--ink)]">答题明细</h2>
            <span className="text-sm text-[var(--muted)]">已完成 {records.length} / {totalQuestions} 题</span>
          </div>
          <div className="divide-y divide-[rgba(24,18,14,0.08)]">
            {records.map((record, index) => (
              <article key={`${record.questionId}-${index}`} className="grid gap-3 py-4 md:grid-cols-[auto_1fr_auto] md:items-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--amber-glow)] text-sm font-semibold text-[var(--amber-dark)]">
                  {index + 1}
                </div>
                <div className="min-w-0">
                  <h3 className="font-serif text-lg font-semibold text-[var(--ink)]">{record.heritageName}</h3>
                  <p className="mt-1 line-clamp-1 text-sm text-[var(--muted)]">{record.title}</p>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-sm md:w-72">
                  <div className="rounded-lg bg-[#F2ECE2] px-3 py-2">
                    <div className="font-bold text-[var(--amber)]">{record.score}</div>
                    <div className="text-xs text-[var(--muted)]">分</div>
                  </div>
                  <div className="rounded-lg bg-[#F9F5EF] px-3 py-2">
                    <div className="font-bold text-[var(--ink)]">{record.distanceKm}</div>
                    <div className="text-xs text-[var(--muted)]">公里</div>
                  </div>
                  <div className="rounded-lg bg-[#E3EDE9] px-3 py-2">
                    <div className="font-bold text-[#1A6B5A]">{record.isProvinceCorrect ? "是" : "否"}</div>
                    <div className="text-xs text-[var(--muted)]">省份</div>
                  </div>
                </div>
                {record.multiplayerAnswers?.length ? (
                  <div className="md:col-span-3">
                    <div className="mt-1 grid gap-2 rounded-lg bg-[#F9F5EF] p-3 text-xs text-[var(--muted)] sm:grid-cols-2">
                      {record.multiplayerAnswers.map((answer) => (
                        <div key={answer.id} className="rounded border border-[rgba(24,18,14,0.08)] bg-white px-3 py-2">
                          <div className="font-semibold text-[var(--ink)]">{answer.displayName}</div>
                          <div>
                            得分 {answer.score} · 误差 {answer.distanceKm} 公里 · 用时 {answer.timeTakenSec ?? 0} 秒
                          </div>
                          <div>
                            标点 {answer.submittedLat.toFixed(4)}，{answer.submittedLng.toFixed(4)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

/**
 * 答题视图 —— 核心游戏界面，承载整个答题流程
 *
 * 这是页面中最复杂的组件，管理以下状态和逻辑：
 *
 * 状态管理：
 * - questions / questionIndex：题库列表和当前题号
 * - selectedPoint：用户在地图上标注的坐标点
 * - answerResult：当前题的答题结果（含得分、正确位置、解析）
 * - multiplayerAnswers：多人模式下其他玩家的答案
 * - answerRecords：所有已完成题目的答题记录（用于最终汇总）
 * - completed：是否所有题目已答完
 * - roomState：多人房间状态（倒计时、观战标记等）
 * - continuousMode：连续模式开关（单人模式下可用）
 *
 * 核心流程：
 * 1. 加载题目 → 2. 用户在地图标点 → 3. 提交答案获取结果
 * 4. 展示解析 → 5. 进入下一题或显示分数汇总
 *
 * 多人模式额外逻辑：
 * - 倒计时：通过 setInterval 实现每秒递减，归零时自动提交
 * - 对手答案轮询：答完后每 1.5 秒查询一次对手答案
 * - 观战模式：仅展示，不允许标点和提交
 */
function QuizView({ topic, roomCode, province }: { topic: Topic; roomCode?: string; province?: string }) {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedPoint, setSelectedPoint] = useState<Point | null>(null);
  const [answerResult, setAnswerResult] = useState<AnswerResult | null>(null);
  const [multiplayerAnswers, setMultiplayerAnswers] = useState<MultiplayerAnswer[]>([]);
  const [answerRecords, setAnswerRecords] = useState<AnswerRecord[]>([]);
  const [completed, setCompleted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const { user: currentUser } = useAuth();
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [remainingSec, setRemainingSec] = useState(0);
  const [continuousMode, setContinuousMode] = useState(false);
  const [autoNextCountdown, setAutoNextCountdown] = useState(0);

  /** 当前正在作答的题目对象 */
  const currentQuestion = questions[questionIndex];
  /** 当前题目的开始时间戳，用于计算答题用时；每当切换题目时重新计算 */
  const startedAt = useMemo(() => Date.now(), [questionIndex]);
  /** 每题限时秒数，多人模式取房间配置，默认 60 秒 */
  const roundTimeSec = roomState?.roundTimeSec ?? 60;
  /** 过滤出对手（排除当前用户）的答案列表 */
  const opponentAnswers = multiplayerAnswers.filter((answer) => answer.userId !== currentUser?.id);
  /**
   * 将对手答案转换为地图标注点格式
   * 每个标注点包含坐标、玩家名称和颜色（统一使用琥珀色）
   * useMemo 缓存以避免每次渲染都重新计算
   */
  const opponentPoints = useMemo(
    () =>
      opponentAnswers.map((answer) => ({
        point: { lat: answer.submittedLat, lng: answer.submittedLng },
        label: answer.displayName,
        color: "#C07B1A",
      })),
    [opponentAnswers],
  );
  /**
   * 正确答案的坐标点
   * 仅在获得答题结果后才有值，用于在地图上标记正确位置
   */
  const correctPoint = useMemo(
    () => (answerResult ? { lat: answerResult.correctLat, lng: answerResult.correctLng } : null),
    [answerResult?.correctLat, answerResult?.correctLng],
  );

  /**
   * 题目加载 effect
   *
   * 根据不同场景请求不同的接口：
   * - 多人模式（有 roomCode）：从房间接口获取题目，确保所有玩家答同一套题
   * - 每日挑战（topic.code === "daily"）：使用专门的 daily 接口，每天返回一道题
   * - 普通专题：批量获取 12 道题
   *
   * alive 变量用于防止组件卸载后的状态更新（竞态条件防护）
   * daily 接口返回单个对象而非数组，需要特殊处理转换为数组
   */
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");

    const questionUrl = roomCode
      ? `/api/questions?room=${encodeURIComponent(roomCode)}`
      : topic.code === "daily"
        ? `/api/questions/daily`
        : `/api/questions?limit=12&topic=${topic.code}` + (province ? `&province=${encodeURIComponent(province)}` : "");

    fetch(questionUrl)
      .then((response) => response.json())
      .then((payload: ApiResponse<Question[] | Question>) => {
        if (!alive) return;
        // Daily API 返回单个题目对象而非数组，需要包装成数组统一处理
        const nextQuestions = topic.code === "daily" && payload.data && !Array.isArray(payload.data)
          ? [payload.data as Question]
          : (payload.data as Question[]) ?? [];
        setQuestions(nextQuestions);
        setQuestionIndex(0);
        setSelectedPoint(null);
        setAnswerResult(null);
        setMultiplayerAnswers([]);
        setAnswerRecords([]);
        setCompleted(false);
        if ((payload.success === false || payload.code !== 200) || nextQuestions.length === 0) {
          setError("当前专题暂时没有可用题目，请先选择其他专题。");
        }
      })
      .catch(() => {
        if (alive) setError("题目加载失败，请稍后重试。");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false; // 组件卸载时标记为无效，避免内存泄漏
    };
  }, [roomCode, topic.code]);

  /**
   * 房间状态获取 effect
   * 仅在多人模式（有 roomCode）时执行
   * 获取房间的倒计时配置、观战标记等信息
   * 一次性获取，不需要轮询（房间状态在答题页不会频繁变化）
   */
  useEffect(() => {
    let alive = true;

    if (roomCode) {
      fetch(`/api/rooms?code=${encodeURIComponent(roomCode)}`)
        .then((response) => response.json())
        .then((payload) => {
          if (alive && payload.data) setRoomState(payload.data);
        })
        .catch(() => undefined);
    }

    return () => {
      alive = false;
    };
  }, [roomCode]);

  /**
   * 倒计时重置 effect
   * 每当切换题目（questionIndex 变化）或房间配置变更时，重置为满额时间
   */
  useEffect(() => {
    setRemainingSec(roundTimeSec);
  }, [questionIndex, roundTimeSec]);

  /**
   * 多人模式倒计时 effect
   *
   * 仅在多人模式下生效，实现每秒递减的倒计时逻辑：
   * - 如果已提交答案、正在提交中、或已完成所有题目，则不启动计时
   * - 倒计时归零时自动提交（标记为超时，得分可能为 0）
   * - 使用 setTimeout 递归实现，而非 setInterval，以确保精确的 1 秒间隔
   * - 每次 effect 重新执行时清除上一个 timer，防止多个定时器并存
   */
  useEffect(() => {
    if (!roomCode || !currentQuestion || answerResult || submitting || completed) return;
    if (remainingSec <= 0) {
      void submitAnswer(true);  // 超时自动提交
      return;
    }

    const timer = window.setTimeout(() => setRemainingSec((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [answerResult, completed, currentQuestion, remainingSec, roomCode, submitting]);

  /**
   * 多人模式对手答案轮询 effect
   *
   * 仅在多人模式且已提交答案后执行：
   * - 每 1.5 秒查询一次当前题目所有玩家的答案
   * - 用于实时展示对手的标点位置和得分
   * - 使用 1.5 秒间隔而非更短时间，平衡实时性和服务器压力
   * - 组件卸载或切换题目时清除轮询定时器
   */
  useEffect(() => {
    if (!roomCode || !currentQuestion || !answerResult) return;

    let alive = true;
    const loadComparison = async () => {
      const response = await fetch(`/api/answers?roomId=${encodeURIComponent(roomCode)}&questionId=${encodeURIComponent(currentQuestion.id)}`);
      if (!response.ok) return;
      const payload = await response.json();
      if (alive) setMultiplayerAnswers(payload.data ?? []);
    };

    void loadComparison();
    const timer = window.setInterval(loadComparison, 1500);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [answerResult, currentQuestion, roomCode]);

  /**
   * 连续模式自动跳转 effect
   *
   * 设计目的：单人答题时，用户可能希望连续快速答题而不需要手动点击"下一题"
   *
   * 逻辑：
   * - 仅在连续模式开启、已获得结果、且非多人模式时生效
   * - 答完后启动 3 秒倒计时，倒计时结束自动跳转下一题
   * - 用户可以随时手动点击"下一题"提前跳转（会清除 countdown）
   * - 多人模式不支持连续模式，因为需要等待对手
   */
  useEffect(() => {
    if (!continuousMode || !answerResult || roomCode) return;
    setAutoNextCountdown(3);

    const timer = window.setInterval(() => {
      setAutoNextCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          goNextQuestion();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [answerResult, continuousMode, roomCode]);

  /**
   * 提交答案函数
   *
   * 参数说明：
   * - isTimeout：是否为超时自动提交（倒计时归零触发）
   *
   * 防重复提交机制：
   * - submitting 标记防止快速双击
   * - answerResult 检查防止已提交后重复提交
   * - 观战模式直接跳过
   *
   * 超时处理：
   * - 如果用户未标点且超时，使用一个位于南海的默认坐标 (18.1, 73.1)
   * - 这样既不会被判为"未提交"，又会因为远离正确位置而得低分
   *
   * 用时计算：
   * - 超时提交直接使用 roundTimeSec 作为用时
   * - 正常提交通过 Date.now() - startedAt 计算实际用时（秒），最小为 1
   *
   * 提交后：
   * - 将结果记录到 answerRecords 中，用于最终的分数汇总
   * - 使用 slice() 创建新数组而非直接修改，确保 React 能正确检测状态变化
   */
  async function submitAnswer(isTimeout = false) {
    if (!currentQuestion || submitting || answerResult || roomState?.isSpectator) return;
    const point = selectedPoint ?? (isTimeout ? { lat: 18.1, lng: 73.1 } : null);
    if (!point) return;
    setSubmitting(true);
    setError("");

    try {
      const response = await fetch("/api/answers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: currentQuestion.id,
          lat: point.lat,
          lng: point.lng,
          timeTakenSec: isTimeout ? roundTimeSec : Math.max(1, Math.round((Date.now() - startedAt) / 1000)),
          gameMode: roomCode ? "multi" : topic.questionTopic,
          roomId: roomCode,
        }),
      });
      const payload = (await response.json()) as ApiResponse<{ resultUrl: string }>;
      if (!response.ok || !payload.data) {
        throw new Error(payload.message || "submit failed");
      }
      const result = payload.data as unknown as AnswerResult;
      if (isTimeout && !selectedPoint) {
        setSelectedPoint(point); // 超时未标点时，设置默认点以在地图上展示
      }
      setAnswerResult(result);
      setMultiplayerAnswers(result.multiplayerAnswers ?? []);
      setAnswerRecords((records) => {
        const nextRecords = records.slice();
        nextRecords[questionIndex] = {
          ...result,
          questionId: currentQuestion.id,
          heritageName: currentQuestion.heritageName,
          title: currentQuestion.title,
        };
        return nextRecords;
      });
    } catch {
      setError("提交失败，请重新选择标点后再试。");
    } finally {
      setSubmitting(false);
    }
  }

  /**
   * 进入下一题
   * 如果已经是最后一题，标记为已完成（触发分数汇总页面）
   * 否则递增题号并重置所有答题相关状态
   */
  function goNextQuestion() {
    if (questionIndex >= questions.length - 1) {
      setCompleted(true);
      return;
    }
    setQuestionIndex((current) => current + 1);
    setSelectedPoint(null);
    setAnswerResult(null);
    setMultiplayerAnswers([]);
    setError("");
  }

  /**
   * 重新开始当前专题的所有题目
   * 重置所有状态到初始值，但保留已加载的题库（questions 不清空）
   */
  function restartQuiz() {
    setQuestionIndex(0);
    setSelectedPoint(null);
    setAnswerResult(null);
    setMultiplayerAnswers([]);
    setAnswerRecords([]);
    setCompleted(false);
    setError("");
  }

  if (completed) {
    return (
      <ScoreSummary
        topic={topic}
        records={answerRecords.filter(Boolean)}
        totalQuestions={questions.length}
        onRestart={restartQuiz}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)]" style={pageStyle}>
      <main className="relative h-screen w-screen overflow-hidden">
        <ClickMap
          selected={selectedPoint}
          correct={correctPoint}
          extraPoints={answerResult ? opponentPoints : []}
          onSelect={answerResult || roomState?.isSpectator ? undefined : setSelectedPoint}
          heightClass="h-screen min-h-screen"
          showHint={false}
        />

        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[430] h-[30vh] bg-[linear-gradient(0deg,rgba(249,245,239,0.86)_0%,rgba(249,245,239,0.46)_50%,rgba(249,245,239,0)_100%)]" />

        <div className="absolute left-4 top-4 z-[460] flex items-center gap-3">
          <Link
            href="/play"
            className="rounded-full border border-white/75 bg-white/90 px-4 py-2 text-sm text-[var(--ink)] shadow-[0_8px_24px_rgba(24,18,14,0.1)] backdrop-blur transition hover:border-[var(--ink)]"
          >
            重选专题
          </Link>
          {roomCode ? (
            <Link
              href="/multi"
              className="rounded-full border border-white/75 bg-white/90 px-4 py-2 text-sm text-[var(--ink)] shadow-[0_8px_24px_rgba(24,18,14,0.1)] backdrop-blur transition hover:border-[var(--ink)]"
            >
              返回房间
            </Link>
          ) : null}
          <span className="hidden rounded-full border border-white/75 bg-white/85 px-4 py-2 text-sm text-[var(--muted)] shadow-[0_8px_24px_rgba(24,18,14,0.08)] backdrop-blur sm:inline-flex">
            {roomCode ? `多人对战 · ${roomCode}` : topic.title}
          </span>
          {roomState?.isSpectator && (
            <span className="rounded-full border border-[#E6F1FB] bg-[#185FA5] px-4 py-2 text-sm text-white shadow-[0_8px_24px_rgba(24,18,14,0.08)] backdrop-blur">
              观战模式
            </span>
          )}
          {!roomCode && (
            <button
              type="button"
              onClick={() => setContinuousMode(!continuousMode)}
              className={`rounded-full border px-4 py-2 text-sm shadow-[0_8px_24px_rgba(24,18,14,0.08)] backdrop-blur transition ${
                continuousMode
                  ? "border-[var(--amber)] bg-[var(--amber)] text-white"
                  : "border-white/75 bg-white/90 text-[var(--muted)] hover:border-[var(--amber)]"
              }`}
            >
              {continuousMode ? "连续模式 ON" : "连续模式"}
            </button>
          )}
          {roomCode ? (
            <span className={`rounded-full border border-white/75 bg-white/90 px-4 py-2 text-sm font-semibold shadow-[0_8px_24px_rgba(24,18,14,0.08)] backdrop-blur ${remainingSec <= 10 ? "text-[#B33A3A]" : "text-[var(--amber-dark)]"}`}>
              剩余 {remainingSec} 秒
            </span>
          ) : null}
        </div>

        <section className="absolute inset-x-3 bottom-3 z-[460] max-h-[38vh] overflow-y-auto rounded-lg border border-white/75 bg-white/92 p-3 shadow-[0_18px_50px_rgba(24,18,14,0.16)] backdrop-blur sm:inset-x-6 sm:bottom-5 sm:p-4 lg:left-1/2 lg:w-[min(1120px,calc(100vw-48px))] lg:-translate-x-1/2">
          {loading ? (
            <QuizSkeleton />
          ) : currentQuestion ? (
            <>
              <div className="grid gap-3 lg:grid-cols-[0.58fr_1fr_auto] lg:items-center">
                <div className="min-w-0">
                  <div className="mb-2 flex items-center gap-3 text-xs">
                    <span className="tracking-[0.16em] text-[var(--amber)]">
                      第 {questionIndex + 1} 题 / 共 {questions.length} 题
                    </span>
                    <span className="text-[var(--muted)]">{currentQuestion.city}</span>
                  </div>

                  <h1 className="font-serif text-xl font-semibold leading-tight text-[var(--ink)] sm:text-2xl">
                    {currentQuestion.heritageName}
                  </h1>

                  <div className="mt-2 flex flex-wrap gap-2 text-xs">
                    <span className="rounded-full bg-[var(--amber-glow)] px-3 py-1 text-[var(--amber-dark)]">
                      {currentQuestion.category}
                    </span>
                    <span className="rounded-full border border-[rgba(24,18,14,0.1)] px-3 py-1 text-[var(--muted)]">
                      难度 {"★".repeat(currentQuestion.difficulty || 1)}
                    </span>
                  </div>
                </div>

                <div className="min-w-0">
                  <p className="line-clamp-2 text-sm leading-6 text-[var(--muted)] sm:text-base">{currentQuestion.title}</p>
                  {currentQuestion.hint ? (
                    <p className="mt-2 line-clamp-2 border-l-[3px] border-[var(--amber)] pl-3 text-sm leading-6 text-[var(--muted)]">
                      <span className="font-medium text-[var(--amber-dark)]">线索：</span>
                      {currentQuestion.hint}
                    </p>
                  ) : null}
                </div>

                <div className="min-w-[170px]">
                  <div className="mb-2 h-0.5 w-full overflow-hidden rounded-full bg-[rgba(24,18,14,0.08)]">
                    <div
                      className="h-full rounded-full bg-[var(--amber)] transition-all duration-500"
                      style={{ width: `${((questionIndex + 1) / questions.length) * 100}%` }}
                    />
                  </div>
                  <p className="mb-2 text-xs leading-5 text-[var(--muted)]">
                    {roomState?.isSpectator
                      ? "观战模式 — 你正在观看其他玩家答题"
                      : answerResult
                      ? roomCode && opponentAnswers.length === 0
                        ? `正确位置：${answerResult.correctProvince} · ${answerResult.correctCity}，等待对方`
                        : `正确位置：${answerResult.correctProvince} · ${answerResult.correctCity}`
                      : selectedPoint
                      ? `已标点：${selectedPoint.lat.toFixed(4)}，${selectedPoint.lng.toFixed(4)}`
                      : "点击地图选择答案点"}
                  </p>
                  {answerResult ? (
                    <div className="space-y-2">
                      {continuousMode && autoNextCountdown > 0 && !roomCode && (
                        <p className="text-center text-xs text-[var(--amber-dark)]">
                          {autoNextCountdown} 秒后自动进入下一题...
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setAutoNextCountdown(0);
                          goNextQuestion();
                        }}
                        className="h-11 w-full rounded-full bg-[var(--ink)] px-5 text-sm font-medium text-[var(--paper)] transition hover:bg-[var(--amber)]"
                      >
                        {questionIndex >= questions.length - 1 ? "查看成绩" : "下一题"}
                      </button>
                    </div>
                  ) : roomState?.isSpectator ? (
                    <div className="rounded-lg bg-[#E6F1FB] p-3 text-center">
                      <p className="text-sm text-[#185FA5]">你正在观战，无法提交答案</p>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!selectedPoint || submitting}
                      onClick={() => submitAnswer(false)}
                      className={`h-11 w-full rounded-full px-5 text-sm font-medium transition ${
                        selectedPoint && !submitting
                          ? "bg-[var(--ink)] text-[var(--paper)] hover:bg-[var(--amber)]"
                          : "border border-[rgba(24,18,14,0.15)] bg-transparent text-[var(--muted)]"
                      } disabled:cursor-not-allowed`}
                    >
                      {submitting ? "提交中..." : "提交答案"}
                    </button>
                  )}
                </div>
              </div>

              {answerResult ? (
                <div className="mt-3 grid gap-3 border-t border-[rgba(24,18,14,0.08)] pt-3 lg:grid-cols-[260px_1fr]">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className={`rounded-lg p-2 ${
                      answerResult.score >= 80 ? "bg-[#E3EDE9]" : answerResult.score >= 60 ? "bg-[#F2ECE2]" : "bg-[#FCEBEB]"
                    }`}>
                      <div className={`text-xl font-bold ${
                        answerResult.score >= 80 ? "text-[#1A6B5A]" : answerResult.score >= 60 ? "text-[var(--amber)]" : "text-[#B33A3A]"
                      }`}>{answerResult.score}</div>
                      <div className="mt-1 text-xs text-[var(--muted)]">得分</div>
                    </div>
                    <div className="rounded-lg bg-[#F9F5EF] p-2">
                      <div className="text-xl font-bold text-[var(--ink)]">{answerResult.distanceKm}</div>
                      <div className="mt-1 text-xs text-[var(--muted)]">公里</div>
                    </div>
                    <div className="rounded-lg bg-[#E3EDE9] p-2">
                      <div className="text-xl font-bold text-[#1A6B5A]">{answerResult.isProvinceCorrect ? "是" : "否"}</div>
                      <div className="mt-1 text-xs text-[var(--muted)]">省份接近</div>
                    </div>
                  </div>

                  <div className="rounded-lg border-l-[3px] border-[var(--amber)] bg-[#F9F5EF]/80 p-3">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-[var(--ink)]">答案解析</p>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        answerResult.score >= 80 ? "bg-[#E3EDE9] text-[#1A6B5A]" : answerResult.score >= 60 ? "bg-[#F2ECE2] text-[var(--amber-dark)]" : "bg-[#FCEBEB] text-[#B33A3A]"
                      }`}>
                        {answerResult.score >= 80 ? "优秀" : answerResult.score >= 60 ? "良好" : "继续加油"}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                      正确位置在 <span className="font-medium text-[var(--ink)]">{answerResult.correctProvince} · {answerResult.correctCity}</span>。本次误差为 <span className="font-medium text-[var(--amber-dark)]">{answerResult.distanceKm} 公里</span>。
                    </p>
                    {answerResult.cultureContent && (
                      <div className="mt-3 rounded-lg bg-white/60 p-3">
                        <p className="text-xs font-medium text-[var(--amber-dark)] mb-1">文化知识</p>
                        <p className="text-sm leading-6 text-[var(--muted)]">{answerResult.cultureContent}</p>
                      </div>
                    )}
                    {roomCode && opponentAnswers.length === 0 ? (
                      <p className="mt-2 text-xs text-[var(--amber-dark)]">对方还没提交本题，你可以先进入下一题。</p>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-[var(--muted)]">没有找到题目。</p>
          )}

          {error ? (
            <div className="mt-5 rounded-lg bg-red-50 p-4">
              <p className="text-sm leading-6 text-[#B33A3A]">{error}</p>
            </div>
          ) : null}
        </section>

      </main>
    </div>
  );
}

/**
 * 页面主入口组件（默认导出）
 *
 * 路由逻辑：
 * - 无 topic 参数 → 展示专题选择书架（TopicShelf）
 * - 有 topic 参数 → 进入答题视图（QuizView）
 * - room 参数：如果存在则进入多人对战模式
 *
 * searchParams 由 Next.js 服务端传入，包含 URL 查询参数
 * topicByCode 根据 topic 代码查找对应的专题配置，未找到则返回 undefined
 */
export default function PlayPage({ searchParams }: { searchParams?: { topic?: string; room?: string; province?: string } }) {
  const selectedTopic = topicByCode(searchParams?.topic);

  if (!selectedTopic) {
    return <TopicShelf />;
  }

  return <QuizView topic={selectedTopic} roomCode={searchParams?.room} province={searchParams?.province} />;
}

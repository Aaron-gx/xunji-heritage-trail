/**
 * SolarTermQuiz — 节气小测互动组件
 *
 * 功能：
 * 1. 3 道趣味选择题（根据节气 ID 动态生成）
 * 2. 每题 4 个选项
 * 3. 答对：绿色高亮 + CSS confetti 庆祝动效
 * 4. 答错：温和提示 + 正确答案高亮
 * 5. 完成后显示得分和"再试一次"按钮
 *
 * 面向教育场景：题目设计有趣且有知识性
 */

"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import { SOLAR_TERMS } from "@/lib/data/solar-terms";
import type { SolarTerm } from "@/lib/data/solar-terms";
import { getSeasonByTermId, SEASON_COLORS } from "@/lib/data/solar-term-heritage";

// ── 类型定义 ──

/** 单道题目 */
interface QuizQuestion {
  /** 题目文本 */
  question: string;
  /** 选项列表 */
  options: string[];
  /** 正确答案的索引 */
  correctIndex: number;
  /** 答案解析 */
  explanation: string;
}

/** 组件 Props */
interface SolarTermQuizProps {
  termId: string;
}

// ── 题目生成逻辑 ──

/** 打乱数组顺序（Fisher-Yates 洗牌） */
function shuffle<T>(arr: T[]): T[] {
  const result = [...arr];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * 根据节气数据生成 3 道题目
 * 题目类型：
 * 1. "以下哪个不是{节气名}的习俗？"
 * 2. "{节气名}通常在公历几月？"
 * 3. "{节气名}属于哪个季节？"
 */
function generateQuestions(term: SolarTerm): QuizQuestion[] {
  const questions: QuizQuestion[] = [];

  // ── Q1: 以下哪个不是该节气的习俗 ──
  if (term.customs.length >= 3) {
    // 从其他节气中找一个不在当前节气习俗中的选项
    const otherCustoms = SOLAR_TERMS
      .filter((t) => t.id !== term.id)
      .flatMap((t) => t.customs)
      .filter((c) => !term.customs.includes(c));
    const wrongCustom = otherCustoms[Math.floor(Math.random() * otherCustoms.length)];

    if (wrongCustom) {
      const correctCustoms = term.customs.slice(0, 3);
      const options = shuffle([...correctCustoms, wrongCustom]);
      questions.push({
        question: `以下哪个不是「${term.name}」的习俗？`,
        options,
        correctIndex: options.indexOf(wrongCustom),
        explanation: `「${wrongCustom}」不是${term.name}的习俗。${term.name}的习俗包括：${term.customs.join("、")}。`,
      });
    }
  }

  // ── Q2: 该节气通常在公历几月 ──
  const correctMonth = term.monthIndex + 1; // monthIndex 0-11 → 月份 1-12
  const monthOptions = [correctMonth];
  while (monthOptions.length < 4) {
    const randomMonth = Math.floor(Math.random() * 12) + 1;
    if (!monthOptions.includes(randomMonth)) {
      monthOptions.push(randomMonth);
    }
  }
  const shuffledMonths = shuffle(monthOptions);
  questions.push({
    question: `「${term.name}」通常在公历几月？`,
    options: shuffledMonths.map((m) => `${m}月`),
    correctIndex: shuffledMonths.indexOf(correctMonth),
    explanation: `「${term.name}」通常在公历${correctMonth}月，日期区间为${term.period}。`,
  });

  // ── Q3: 该节气属于哪个季节 ──
  const season = getSeasonByTermId(term.id);
  const seasonOptions = ["spring", "summer", "autumn", "winter"] as const;
  const seasonLabels = seasonOptions.map((s) => SEASON_COLORS[s].label);
  questions.push({
    question: `「${term.name}」属于哪个季节？`,
    options: seasonLabels,
    correctIndex: seasonOptions.indexOf(season),
    explanation: `「${term.name}」属于${SEASON_COLORS[season].label}季。`,
  });

  return questions;
}

// ── Confetti 庆祝动效 ──

/** Confetti 粒子数据 */
interface ConfettiPiece {
  id: number;
  left: number;
  delay: number;
  duration: number;
  color: string;
}

/** 生成 confetti 粒子 */
function generateConfetti(): ConfettiPiece[] {
  const colors = ["#5B8C5A", "#C07B1A", "#9F3E2F", "#4A6FA5", "#FFB7C5", "#FFD580"];
  return Array.from({ length: 30 }, (_, i) => ({
    id: i,
    left: Math.random() * 100,
    delay: Math.random() * 0.3,
    duration: 1 + Math.random() * 0.8,
    color: colors[Math.floor(Math.random() * colors.length)],
  }));
}

// ── 主组件 ──

export default function SolarTermQuiz({ termId }: SolarTermQuizProps) {
  const term = useMemo(
    () => SOLAR_TERMS.find((t) => t.id === termId),
    [termId]
  );

  // 延迟到客户端挂载后再生成题目，避免 SSR/CSR 水合不匹配
  const [mounted, setMounted] = useState(false);
  // 使用 key 强制重新生成题目（用于"再试一次"和切换节气）
  const [quizKey, setQuizKey] = useState(0);
  const questions = useMemo(() => {
    if (!term || !mounted) return [];
    return generateQuestions(term);
  }, [term, quizKey, mounted]);

  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<(number | null)[]>([]);
  const [showResult, setShowResult] = useState(false);
  const [confetti, setConfetti] = useState<ConfettiPiece[]>([]);

  /** 重置测验状态 */
  const resetQuiz = useCallback(() => {
    setCurrentQuestion(0);
    setSelectedAnswers([]);
    setShowResult(false);
    setConfetti([]);
    setQuizKey((k) => k + 1);
  }, []);

  // 客户端挂载后生成题目
  useEffect(() => {
    setMounted(true);
  }, []);

  // 切换节气时重置
  useEffect(() => {
    if (mounted) resetQuiz();
  }, [termId, resetQuiz, mounted]);

  if (!term || questions.length === 0) {
    return (
      <div className="rounded-2xl bg-white p-6 shadow-[0_8px_32px_rgba(24,18,14,0.06)] md:p-8">
        <div className="animate-pulse text-center text-sm text-[#7A6E64]">
          加载小测中...
        </div>
      </div>
    );
  }

  /** 处理选项点击 */
  function handleAnswer(optionIndex: number) {
    // 使用 != null（宽松比较）同时拦截 null 和 undefined，
    // 因为 selectedAnswers 初始化为 []，访问未设置的索引返回 undefined 而非 null
    if (selectedAnswers[currentQuestion] != null) return; // 已答过

    const newAnswers = [...selectedAnswers];
    newAnswers[currentQuestion] = optionIndex;
    setSelectedAnswers(newAnswers);

    // 答对时触发 confetti
    if (optionIndex === questions[currentQuestion].correctIndex) {
      setConfetti(generateConfetti());
      setTimeout(() => setConfetti([]), 2000);
    }
  }

  /** 下一题 */
  function handleNext() {
    if (currentQuestion < questions.length - 1) {
      setCurrentQuestion(currentQuestion + 1);
    } else {
      setShowResult(true);
    }
  }

  /** 计算得分 */
  const score = selectedAnswers.filter(
    (answer, i) => answer === questions[i]?.correctIndex
  ).length;

  const isAnswered = selectedAnswers[currentQuestion] !== null &&
    selectedAnswers[currentQuestion] !== undefined;
  const isCorrect = isAnswered &&
    selectedAnswers[currentQuestion] === questions[currentQuestion].correctIndex;

  return (
    <div className="relative overflow-hidden rounded-2xl bg-white p-6 shadow-[0_8px_32px_rgba(24,18,14,0.06)] md:p-8">
      {/* Confetti 庆祝动效 */}
      {confetti.length > 0 && (
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          {confetti.map((piece) => (
            <div
              key={piece.id}
              className="absolute top-0 h-2 w-2 rounded-sm"
              style={{
                left: `${piece.left}%`,
                backgroundColor: piece.color,
                animation: `confettiFall ${piece.duration}s ease-in ${piece.delay}s forwards`,
              }}
            />
          ))}
          <style>{`
            @keyframes confettiFall {
              0% { transform: translateY(-10px) rotate(0deg); opacity: 1; }
              100% { transform: translateY(400px) rotate(720deg); opacity: 0; }
            }
          `}</style>
        </div>
      )}

      {/* 标题 */}
      <div className="mb-6 flex items-center gap-3">
        <div
          className="flex h-10 w-10 items-center justify-center rounded-full"
          style={{ backgroundColor: `${term.color}15` }}
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path
              d="M10 2l2 5h5l-4 3 1.5 5L10 12l-4.5 3L7 10 3 7h5l2-5z"
              fill={term.color}
              fillOpacity="0.3"
              stroke={term.color}
              strokeWidth="1.2"
            />
          </svg>
        </div>
        <div>
          <h3 className="font-serif text-xl font-bold text-[#18120E]">
            {term.name}小测
          </h3>
          <p className="text-xs text-[#7A6E64]">
            来测测你对{term.name}的了解吧
          </p>
        </div>
      </div>

      {/* 进度指示器 */}
      {!showResult && (
        <div className="mb-6 flex gap-2">
          {questions.map((_, i) => (
            <div
              key={i}
              className="h-1.5 flex-1 rounded-full transition-all duration-300"
              style={{
                backgroundColor:
                  i < currentQuestion
                    ? "#5B8C5A"
                    : i === currentQuestion
                    ? term.color
                    : "rgba(24,18,14,0.08)",
              }}
            />
          ))}
        </div>
      )}

      {/* 结果展示 */}
      {showResult ? (
        <div className="py-8 text-center">
          <div
            className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full"
            style={{ backgroundColor: `${term.color}15` }}
          >
            <span
              className="font-serif text-3xl font-bold"
              style={{ color: term.color }}
            >
              {score}/{questions.length}
            </span>
          </div>
          <p className="mb-1 font-serif text-lg font-semibold text-[#18120E]">
            {score === questions.length
              ? "全部答对，太棒了！"
              : score >= 2
              ? "不错的成绩！"
              : "继续加油！"}
          </p>
          <p className="mb-6 text-sm text-[#7A6E64]">
            你答对了 {score} 道题，共 {questions.length} 道
          </p>
          <button
            type="button"
            onClick={resetQuiz}
            className="inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
            style={{ backgroundColor: term.color }}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path
                d="M2 8a6 6 0 1 1 1.76 4.24M2 8V4m0 4h4"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            再试一次
          </button>
        </div>
      ) : (
        /* 题目展示 */
        <div>
          <p className="mb-1 text-xs font-medium text-[#7A6E64]">
            第 {currentQuestion + 1} 题 / 共 {questions.length} 题
          </p>
          <h4 className="mb-5 font-serif text-lg font-semibold text-[#18120E]">
            {questions[currentQuestion].question}
          </h4>

          {/* 选项列表 */}
          <div className="space-y-3">
            {questions[currentQuestion].options.map((option, i) => {
              const isSelected = selectedAnswers[currentQuestion] === i;
              const isCorrectAnswer =
                i === questions[currentQuestion].correctIndex;
              const showCorrect = isAnswered && isCorrectAnswer;
              const showWrong = isAnswered && isSelected && !isCorrectAnswer;

              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleAnswer(i)}
                  disabled={isAnswered}
                  className="flex w-full items-center gap-3 rounded-xl border-2 px-4 py-3 text-left transition-all duration-200"
                  style={{
                    borderColor: showCorrect
                      ? "#5B8C5A"
                      : showWrong
                      ? "#9F3E2F"
                      : isSelected
                      ? term.color
                      : "rgba(24,18,14,0.08)",
                    backgroundColor: showCorrect
                      ? "rgba(91,140,90,0.08)"
                      : showWrong
                      ? "rgba(159,62,47,0.08)"
                      : "transparent",
                    cursor: isAnswered ? "default" : "pointer",
                  }}
                >
                  {/* 选项序号 */}
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-medium"
                    style={{
                      backgroundColor: showCorrect
                        ? "#5B8C5A"
                        : showWrong
                        ? "#9F3E2F"
                        : `${term.color}15`,
                      color: showCorrect || showWrong ? "#FFFFFF" : term.color,
                    }}
                  >
                    {showCorrect ? (
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                        <path
                          d="M3 7l3 3 5-6"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : showWrong ? (
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                        <path
                          d="M3 3l8 8M11 3l-8 8"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </svg>
                    ) : (
                      String.fromCharCode(65 + i)
                    )}
                  </span>
                  <span className="text-sm text-[#18120E]">{option}</span>
                </button>
              );
            })}
          </div>

          {/* 答题反馈 + 下一题按钮 */}
          {isAnswered && (
            <div className="mt-5">
              {/* 反馈信息 */}
              <div
                className="mb-4 rounded-lg p-4"
                style={{
                  backgroundColor: isCorrect
                    ? "rgba(91,140,90,0.08)"
                    : "rgba(159,62,47,0.06)",
                }}
              >
                <p
                  className="mb-1 flex items-center gap-2 text-sm font-semibold"
                  style={{
                    color: isCorrect ? "#5B8C5A" : "#9F3E2F",
                  }}
                >
                  {isCorrect ? "回答正确！" : "答错了，没关系"}
                </p>
                <p className="text-sm leading-6 text-[#3D352E]">
                  {questions[currentQuestion].explanation}
                </p>
              </div>

              {/* 下一题按钮 */}
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
                style={{ backgroundColor: term.color }}
              >
                {currentQuestion < questions.length - 1 ? "下一题" : "查看结果"}
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path
                    d="M3 7h8m0 0L7 3m4 4L7 11"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

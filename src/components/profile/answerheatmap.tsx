/**
 * 答题热力图组件
 * 功能：GitHub 风格的 365 天答题活跃度网格图
 * 设计说明：
 *   - 参考 GitHub 贡献图的视觉风格，降低学习成本
 *   - 使用 useMemo 缓存热力图数据计算，避免每次渲染重复计算
 *   - 5 级颜色深度表示答题活跃度（从灰到深绿）
 */

"use client";

import { useMemo } from "react";

/** 答题记录类型 */
type AnswerRecord = {
  created_at: string; // 答题时间（ISO 格式）
  score: number; // 本次答题得分
};

/** 每日统计数据 */
type DayData = {
  date: string; // 日期字符串 YYYY-MM-DD
  count: number; // 当日答题次数
  totalScore: number; // 当日总得分
};

/** 获取星期几（0=周日，6=周六） */
function getWeekDay(date: Date): number {
  return date.getDay();
}

/** 格式化日期为 YYYY-MM-DD 字符串 */
function formatDate(date: Date): string {
  return date.toISOString().split("T")[0];
}

/**
 * 根据答题次数计算颜色强度等级（0-4）
 * 设计说明：采用非线性分级，低活跃度区间更敏感
 */
function getIntensity(count: number): number {
  if (count === 0) return 0; // 无答题：灰色
  if (count <= 2) return 1; // 1-2 次：浅绿
  if (count <= 5) return 2; // 3-5 次：中绿
  if (count <= 10) return 3; // 6-10 次：深绿
  return 4; // 10+ 次：最深绿
}

// 5 级颜色深度，从低到高
const intensityColors = [
  "#EBEDF0", // 无活动
  "#9BE9A8", // 低活跃
  "#40C463", // 中等活跃
  "#30A14E", // 高活跃
  "#216E39", // 极高活跃
];

// 星期标签（仅显示奇数日避免拥挤）
const dayLabels = ["日", "一", "二", "三", "四", "五", "六"];

/**
 * AnswerHeatmap 组件
 * 功能：展示用户最近一年的答题活跃度热力图
 * 数据处理流程：
 *   1. 计算 365 天的日期范围（对齐到周日）
 *   2. 将答题记录聚合到每日
 *   3. 按周分组用于网格渲染
 */
export default function AnswerHeatmap({ answers }: { answers: AnswerRecord[] }) {
  /**
   * 计算热力图数据
   * 设计说明：
   *   - 起始日期往前推 364 天，再对齐到周日（与 GitHub 贡献图对齐方式一致）
   *   - 使用 Map 存储每日数据，O(1) 查找
   *   - 最终按周分组，每周 7 天，对应网格的 7 行
   */
  const heatmapData = useMemo(() => {
    const today = new Date();
    const startDate = new Date(today);
    startDate.setDate(startDate.getDate() - 364);
    // 对齐到周日，确保热力图从周日开始
    startDate.setDate(startDate.getDate() - getWeekDay(startDate));

    const dayMap = new Map<string, DayData>();
    const current = new Date(startDate);

    while (current <= today) {
      const dateStr = formatDate(current);
      dayMap.set(dateStr, { date: dateStr, count: 0, totalScore: 0 });
      current.setDate(current.getDate() + 1);
    }

    answers.forEach((answer) => {
      const dateStr = answer.created_at.split("T")[0];
      const existing = dayMap.get(dateStr);
      if (existing) {
        existing.count += 1;
        existing.totalScore += answer.score;
      }
    });

    const weeks: DayData[][] = [];
    let currentWeek: DayData[] = [];
    const iterDate = new Date(startDate);

    while (iterDate <= today) {
      const dateStr = formatDate(iterDate);
      const dayData = dayMap.get(dateStr) || { date: dateStr, count: 0, totalScore: 0 };
      currentWeek.push(dayData);

      if (getWeekDay(iterDate) === 6) {
        weeks.push(currentWeek);
        currentWeek = [];
      }
      iterDate.setDate(iterDate.getDate() + 1);
    }

    if (currentWeek.length > 0) {
      weeks.push(currentWeek);
    }

    return weeks;
  }, [answers]);

  /**
   * 计算活跃天数
   * 设计说明：使用 Set 去重统计有答题记录的天数
   */
  const totalDays = answers.length > 0
    ? new Set(answers.map((a) => a.created_at.split("T")[0])).size
    : 0;

  /**
   * 计算连续打卡天数
   * 设计说明：从今天往前逐日检查是否有答题记录，遇到中断则停止
   */
  const currentStreak = useMemo(() => {
    let streak = 0;
    const today = new Date();
    const current = new Date(today);

    while (true) {
      const dateStr = formatDate(current);
      const hasAnswer = answers.some((a) => a.created_at.startsWith(dateStr));
      if (!hasAnswer) break;
      streak++;
      current.setDate(current.getDate() - 1);
    }

    return streak;
  }, [answers]);

  /**
   * 计算月份标签位置
   * 设计说明：只在月份变化时添加标签，避免标签重叠
   * weekIndex 用于定位标签在网格中的水平位置
   */
  const monthLabels = useMemo(() => {
    const labels: { label: string; weekIndex: number }[] = [];
    let lastMonth = -1;

    heatmapData.forEach((week, weekIndex) => {
      if (week.length > 0) {
        const firstDay = new Date(week[0].date);
        const month = firstDay.getMonth();
        if (month !== lastMonth) {
          const monthNames = ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"];
          labels.push({ label: monthNames[month], weekIndex });
          lastMonth = month;
        }
      }
    });

    return labels;
  }, [heatmapData]);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="font-serif text-lg font-semibold text-[#18120E]">答题活跃度</h3>
          <p className="mt-1 text-sm text-[#7A6E64]">
            最近一年答题 {answers.length} 次，活跃 {totalDays} 天
            {currentStreak > 0 && `，连续打卡 ${currentStreak} 天`}
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-[#7A6E64]">
          <span>少</span>
          {intensityColors.map((color, i) => (
            <div
              key={i}
              className="h-3 w-3 rounded-sm"
              style={{ backgroundColor: color }}
            />
          ))}
          <span>多</span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <div className="inline-block">
          <div className="flex gap-0.5 mb-1">
            <div className="w-8" />
            {monthLabels.map(({ label, weekIndex }) => (
              <div
                key={`${label}-${weekIndex}`}
                className="text-xs text-[#7A6E64]"
                style={{ marginLeft: weekIndex === 0 ? 0 : undefined }}
              >
                {label}
              </div>
            ))}
          </div>

          <div className="flex gap-0.5">
            <div className="flex flex-col gap-0.5 mr-1">
              {dayLabels.map((label, i) => (
                <div
                  key={i}
                  className="flex h-3 items-center text-xs text-[#7A6E64]"
                >
                  {i % 2 === 1 ? label : ""}
                </div>
              ))}
            </div>

            {heatmapData.map((week, weekIndex) => (
              <div key={weekIndex} className="flex flex-col gap-0.5">
                {Array.from({ length: 7 }, (_, dayIndex) => {
                  const day = week.find((d) => getWeekDay(new Date(d.date)) === dayIndex);
                  if (!day) {
                    return <div key={dayIndex} className="h-3 w-3" />;
                  }

                  const intensity = getIntensity(day.count);
                  const tooltip = day.count > 0
                    ? `${day.date}: ${day.count}次答题，${day.totalScore}分`
                    : `${day.date}: 无答题`;

                  return (
                    <div
                      key={dayIndex}
                      className="h-3 w-3 rounded-sm cursor-pointer transition-transform hover:scale-125"
                      style={{ backgroundColor: intensityColors[intensity] }}
                      title={tooltip}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-4 text-center">
        <div className="rounded-lg bg-[#F9F5EF] p-3">
          <div className="text-xl font-bold text-[#C07B1A]">{answers.length}</div>
          <div className="text-xs text-[#7A6E64]">总答题次数</div>
        </div>
        <div className="rounded-lg bg-[#E3EDE9] p-3">
          <div className="text-xl font-bold text-[#1A6B5A]">{totalDays}</div>
          <div className="text-xs text-[#7A6E64]">活跃天数</div>
        </div>
        <div className="rounded-lg bg-[#F2ECE2] p-3">
          <div className="text-xl font-bold text-[#8C5510]">{currentStreak}</div>
          <div className="text-xs text-[#7A6E64]">连续打卡</div>
        </div>
      </div>
    </div>
  );
}

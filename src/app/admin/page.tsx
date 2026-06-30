import Link from "next/link";
import { getDb } from "@/lib/db/sqlite";
import { getAIConfigForDisplay } from "@/lib/admin-settings";
import { getSetting } from "@/lib/settings";

/**
 * 管理后台仪表盘页面
 *
 * 展示平台核心数据指标，服务端组件直接查询数据库。
 */
export default function AdminDashboardPage() {
  const db = getDb();

  const userCount = (db.prepare("SELECT COUNT(*) as count FROM users").get() as { count: number }).count;
  const todayAnswers = (db.prepare("SELECT COUNT(*) as count FROM answers WHERE date(created_at) = date('now')").get() as { count: number }).count;
  const questionCount = (db.prepare("SELECT COUNT(*) as count FROM questions").get() as { count: number }).count;
  const workCount = (db.prepare("SELECT COUNT(*) as count FROM workshop_works").get() as { count: number }).count;

  // 非遗项目数从 JSON 数据文件获取
  const projectCount = 3610; // data/ihchina/projects.json 中的项目数

  const aiConfig = getAIConfigForDisplay();
  const announcement = getSetting("site_announcement", "");

  const stats = [
    { label: "注册用户", value: userCount, icon: "👥", color: "text-[#1A6B5A]" },
    { label: "今日答题", value: todayAnswers, icon: "📝", color: "text-[#C07B1A]" },
    { label: "非遗项目", value: projectCount.toLocaleString(), icon: "📚", color: "text-[#8B4513]" },
    { label: "题目总数", value: questionCount, icon: "❓", color: "text-[#1A6B5A]" },
    { label: "工坊作品", value: workCount, icon: "🎨", color: "text-[#C07B1A]" },
    {
      label: "AI 配置",
      value: aiConfig.apiKeyIsSet ? "已配置" : "未配置",
      icon: "🤖",
      color: aiConfig.apiKeyIsSet ? "text-[#1A6B5A]" : "text-red-500",
    },
  ];

  return (
    <div className="p-8">
      <h1 className="mb-2 text-2xl font-bold text-[#18120E]">仪表盘</h1>
      <p className="mb-8 text-sm text-[#7A6E64]">平台数据概览</p>

      {/* 统计卡片网格 */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-[rgba(24,18,14,0.08)] bg-white p-6 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <span className="text-3xl">{stat.icon}</span>
              <span className={`text-2xl font-bold ${stat.color}`}>{stat.value}</span>
            </div>
            <p className="mt-2 text-sm text-[#7A6E64]">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* 快捷操作 */}
      <div className="mt-8 flex gap-4">
        <Link
          href="/admin/ai-config"
          className="rounded-lg bg-[#C07B1A] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#A66A15]"
        >
          配置 AI 模型
        </Link>
        <Link
          href="/admin/settings"
          className="rounded-lg border border-[rgba(24,18,14,0.15)] px-4 py-2 text-sm font-medium text-[#18120E] transition-colors hover:bg-[rgba(24,18,14,0.04)]"
        >
          {announcement ? "编辑公告" : "设置公告"}
        </Link>
      </div>
    </div>
  );
}

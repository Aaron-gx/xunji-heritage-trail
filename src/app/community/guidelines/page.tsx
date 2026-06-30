/**
 * 社区公约页面
 *
 * 简洁现代的卡片式布局展示社区公约与违规处理说明：
 * 1. 干净的标题区：社区公约 + 副标题 + 引言（无印章装饰）
 * 2. 公约条款（八条，中文序号，两列卡片网格）
 * 3. 违规处理说明（四级渐进式处理，纵向列表）
 * 4. 底部返回社区按钮
 *
 * 配色采用寻迹项目标准色板，全页面无英文文字，图标均为内联 SVG。
 */

import Link from "next/link";
import Navbar from "@/components/layout/navbar";

/* ────────────────────────────  数据  ──────────────────────────── */

/** 公约条款（八条，中文序号） */
const GUIDELINES = [
  { num: "一", title: "友善交流", desc: "尊重每一位社区成员，以礼相待，以诚相交。" },
  { num: "二", title: "内容原创", desc: "坚持原创创作，拒绝抄袭搬运，尊重知识产权。" },
  { num: "三", title: "聚焦非遗", desc: "围绕非物质文化遗产主题，文明理性讨论。" },
  { num: "四", title: "遵守法规", desc: "遵守国家法律法规，不发布违法违规内容。" },
  { num: "五", title: "尊重差异", desc: "包容不同观点，不进行人身攻击或恶意贬低。" },
  { num: "六", title: "禁止广告", desc: "未经许可不发布商业广告或推广内容。" },
  { num: "七", title: "保护隐私", desc: "不泄露他人隐私信息，保护个人数据安全。" },
  { num: "八", title: "积极传承", desc: "鼓励分享非遗知识与技艺，共同传承文化。" },
];

/** 违规处理流程（四级，渐进式配色从琥珀至朱砂） */
const PENALTIES = [
  {
    num: "一",
    level: "提醒整改",
    desc: "首次或情节轻微的违规，管理员将私信提醒并要求作者自行修改。",
    color: "#C07B1A",
    bg: "rgba(192,123,26,0.08)",
  },
  {
    num: "二",
    level: "内容隐藏",
    desc: "对明显违规的内容，管理员有权予以隐藏或删除，并通知作者原因。",
    color: "#B5651D",
    bg: "rgba(181,101,29,0.08)",
  },
  {
    num: "三",
    level: "限制功能",
    desc: "多次违规或情节较重者，将视情况限制发帖、评论等社区功能。",
    color: "#B04335",
    bg: "rgba(176,67,53,0.08)",
  },
  {
    num: "四",
    level: "账号封禁",
    desc: "严重违规或屡教不改者，将予以临时或永久封禁账号处理。",
    color: "#9F3E2F",
    bg: "rgba(159,62,47,0.08)",
  },
];

/* ────────────────────────────  页面组件  ──────────────────────────── */

export default function CommunityGuidelinesPage() {
  return (
    <div className="min-h-screen bg-[#F9F5EF]">
      <Navbar />

      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        {/* ── 标题区 ── */}
        <header className="mb-10 text-center">
          <h1 className="font-serif text-3xl font-bold tracking-wide text-[#18120E] sm:text-4xl">
            社区公约
          </h1>
          <p className="mt-2 font-serif text-sm tracking-[0.2em] text-[#7A6E64]">
            守艺传承 · 共建雅正社区
          </p>
          {/* 琥珀色点缀线 */}
          <div className="mx-auto mt-4 h-0.5 w-12 rounded-full bg-[#C07B1A]" />
          <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-[#7A6E64]">
            寻迹非遗社区，乃同好交流传承之所。凡入此间者，当以雅正为念，以礼敬为本。
            谨立公约八则，愿诸君共守之。
          </p>
        </header>

        {/* ── 公约条款 ── */}
        <section className="mb-12">
          <h2 className="mb-4 font-serif text-xl font-bold text-[#18120E]">
            公约条款
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {GUIDELINES.map((item) => (
              <div
                key={item.num}
                className="rounded-xl border border-[rgba(24,18,14,0.08)] bg-white p-5 transition hover:border-[rgba(192,123,26,0.4)] hover:shadow-sm"
              >
                <div className="mb-2 flex items-baseline gap-2">
                  <span className="font-serif text-2xl font-bold text-[#C07B1A]">
                    {item.num}
                  </span>
                  <span className="font-serif text-base font-bold text-[#18120E]">
                    {item.title}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-[#7A6E64]">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* ── 违规处理 ── */}
        <section className="mb-12">
          <h2 className="mb-2 font-serif text-xl font-bold text-[#18120E]">
            违规处理
          </h2>
          <p className="mb-4 text-sm leading-relaxed text-[#7A6E64]">
            对于违反公约之行径，管理团队将视情节轻重，依次采取以下措施。
          </p>
          <div className="space-y-3">
            {PENALTIES.map((p) => (
              <div
                key={p.level}
                className="flex items-start gap-4 rounded-xl border border-[rgba(24,18,14,0.08)] bg-white p-4"
              >
                {/* 序号圆圈 */}
                <div
                  className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                  style={{ backgroundColor: p.color }}
                >
                  {p.num}
                </div>
                <div className="flex-1">
                  <p
                    className="font-serif text-base font-bold"
                    style={{ color: p.color }}
                  >
                    {p.level}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-[#7A6E64]">
                    {p.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
          {/* 申诉说明 */}
          <p className="mt-5 border-t border-[rgba(24,18,14,0.08)] pt-4 text-xs leading-relaxed text-[#7A6E64]">
            如对处理结果有异议，可通过社区反馈渠道向管理团队申诉，我们将在核实后予以回复。
          </p>
        </section>

        {/* ── 底部 ── */}
        <div className="flex flex-col items-center gap-3 border-t border-[rgba(24,18,14,0.08)] pt-8 text-center">
          <p className="font-serif text-sm text-[#7A6E64]">
            同守雅正之风，共护非遗之魂
          </p>
          <Link
            href="/community"
            prefetch
            className="inline-flex items-center gap-2 rounded-full bg-[#18120E] px-6 py-2.5 text-sm font-medium text-white transition hover:bg-[#2A1F18]"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
            返回社区
          </Link>
        </div>
      </div>
    </div>
  );
}

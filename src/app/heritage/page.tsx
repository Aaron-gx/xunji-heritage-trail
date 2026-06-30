/**
 * 非遗详情页 - 项目信息 + 知识图谱 + 关联链接
 *
 * 功能：
 * 1. 根据 URL slug 查询非遗项目（支持题库 ID 和官方项目 ID 两种来源）
 * 2. 展示非遗项目图片、文化背景、地点信息
 * 3. 提供"挑战相关题目"、"进入知识图谱"、"补充地方线索"等操作入口
 * 4. 如果该项目有知识图谱数据，在页面下方展示图谱关系
 *
 * 数据来源优先级：
 * 1. 题库中的题目数据（用户出题或官方导入）
 * 2. 官方非遗项目数据（ihchina 项目库）
 * 两者通过 officialProjectToQuestion 进行格式统一。
 */

import Image from "next/image";
import Link from "next/link";
import Navbar from "@/components/layout/navbar";
import { getHeritageProjectGraph } from "@/lib/data/heritagegraph";
import { findOfficialProject, officialProjectToQuestion } from "@/lib/data/ihchinaprojects";
import { precisionText } from "@/lib/data/heritagegeocodes";
import { getDb, mapQuestion } from "@/lib/db/sqlite";

/** 强制动态渲染，每次请求重新查询数据 */
export const dynamic = "force-dynamic";

/**
 * 将关系实体的元数据格式化为可读文本
 * 包含坐标精度（区级/市级/省级）和置信度信息
 */
function relationMeta(meta?: Record<string, string | number>) {
  if (!meta) return null;
  const precision = typeof meta.precision === "string" ? precisionText(meta.precision as "district" | "city" | "province") : "";
  const confidence = meta.confidence ? ` · 置信度：${meta.confidence}` : "";
  return `${precision ? `坐标精度：${precision}` : ""}${confidence}`;
}

/**
 * 非遗详情页面组件
 * slug 参数支持两种格式：
 * - "official-xxx"：官方项目 ID，从 ihchina 项目库查找
 * - 普通字符串：题库中的题目 ID 或非遗名称
 */
export default function HeritagePage({ searchParams }: { searchParams: { slug?: string } }) {
  const slug = decodeURIComponent(searchParams.slug ?? "");
  // 判断是否为官方项目链接（以 "official-" 前缀标识）
  const officialSourceId = slug.startsWith("official-") ? slug.replace("official-", "") : "";
  const officialProject = officialSourceId ? findOfficialProject(officialSourceId) : null;
  // 先尝试从题库查找（按 ID 或非遗名称），再尝试官方项目库
  const row = slug
    ? getDb().prepare("SELECT * FROM questions WHERE id = ? OR heritage_name = ? LIMIT 1").get(slug, slug)
    : null;
  // 优先使用题库数据，其次使用官方项目数据（通过转换函数统一格式）
  const question = row
    ? mapQuestion(row as Record<string, unknown>)
    : officialProject
    ? officialProjectToQuestion(officialProject)
    : null;

  if (!question) {
    return (
      <div className="app-shell">
        <Navbar />
        <main className="mx-auto max-w-3xl px-6 py-20 text-center">
          <h1 className="app-title mb-4">未找到词条</h1>
          <p className="mb-8 text-[#7A6E64]">这个非遗词条还没有收录，可以先从题库探索。</p>
          <Link href="/quiz" className="app-primary inline-block">
            返回题库
          </Link>
        </main>
      </div>
    );
  }

  // 获取知识图谱数据：从题目 ID 中提取官方项目 ID，再查询图谱关系
  const graphSourceId = question.id.startsWith("official-") ? question.id.replace("official-", "") : officialSourceId;
  const graph = graphSourceId ? getHeritageProjectGraph(graphSourceId) : null;

  return (
    <div className="app-shell">
      <Navbar />
      <main className="app-main max-w-6xl">
        <div className="mb-6">
          <Link href="/heritagelibrary" className="inline-flex items-center gap-2 text-sm font-semibold text-[#7A6E64] transition hover:text-[#18120E]">
            ← 返回非遗库
          </Link>
        </div>
        {/* 主内容区：左侧配图 + 右侧信息，桌面端水平排列 */}
        <section className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          {/* AI 生成的非遗场景配图 */}
          <div className="overflow-hidden rounded-lg border border-[rgba(24,18,14,0.1)] bg-white shadow-[0_8px_24px_rgba(24,18,14,0.04)]">
            <Image src={question.aiImageUrl} alt={question.heritageName} width={800} height={450} className="w-full h-auto" priority />
          </div>

          <div>
            <h1 className="app-title mb-4 md:text-4xl">{question.heritageName}</h1>
            <p className="mb-6 text-base leading-8 text-[#7A6E64]">{question.cultureContent}</p>
            <div className="mb-8 grid grid-cols-2 gap-3">
              <div className="app-card p-4">
                <div className="text-sm text-[#7A6E64]">地点</div>
                <div className="mt-1 font-semibold text-[#18120E]">
                  {question.province} · {question.city}
                </div>
              </div>
              <div className="app-card p-4">
                <div className="text-sm text-[#7A6E64]">大区</div>
                <div className="mt-1 font-semibold text-[#18120E]">{question.region}</div>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href={`/play?province=${question.provinceCode}`} className="app-primary">
                挑战相关题目
              </Link>
              {graph ? (
                <Link href={`/heritage/graph?sourceId=${graph.project.sourceId}`} className="app-secondary">
                  进入知识图谱
                </Link>
              ) : null}
              <Link href="/create" className="app-secondary">
                补充地方线索
              </Link>
            </div>
          </div>
        </section>

        {/* 知识图谱区域：仅在该项目有图谱数据时显示 */}
        {graph ? (
          <section className="mt-10 border-t border-[rgba(24,18,14,0.1)] pt-8">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-serif text-3xl font-semibold text-[#18120E]">知识图谱</h2>
              </div>
              <Link href={`/heritage/graph?sourceId=${graph.project.sourceId}`} className="app-secondary">
                查看专业图谱
              </Link>
            </div>

            <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
              <div className="rounded-lg border border-[rgba(24,18,14,0.1)] bg-white p-5">
                <div className="text-xs tracking-[0.2em] text-[#C07B1A]">核心项目</div>
                <div className="mt-3 font-serif text-2xl font-semibold text-[#18120E]">{graph.project.title}</div>
                <p className="mt-3 text-sm leading-7 text-[#7A6E64]">{graph.project.summary}</p>
              </div>

              <div className="rounded-lg border border-[rgba(24,18,14,0.1)] bg-white">
                {graph.relations.map((relation, index) => (
                  <div
                    key={`${relation.type}-${relation.target}`}
                    className={`grid gap-3 px-5 py-4 sm:grid-cols-[120px_1fr] ${
                      index > 0 ? "border-t border-[rgba(24,18,14,0.08)]" : ""
                    }`}
                  >
                    <div className="text-sm font-semibold text-[#8C5510]">{relation.type}</div>
                    <div>
                      <div className="font-medium text-[#18120E]">{relation.target}</div>
                      {relation.meta ? <div className="mt-1 text-xs leading-5 text-[#7A6E64]">{relationMeta(relation.meta)}</div> : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}

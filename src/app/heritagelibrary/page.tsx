/**
 * 非遗图鉴页面 - 1557+ 国家级非遗项目搜索/筛选/分页
 *
 * 功能：
 * 1. 从本地 JSON 文件加载全部国家级非遗代表性项目数据
 * 2. 支持关键词搜索（项目名称、保护单位、介绍内容）
 * 3. 支持按类别和地区筛选
 * 4. 支持列表视图和卡片浏览两种展示模式
 * 5. 分页展示，每页 24 项
 *
 * 本页面为服务端组件，数据在构建/请求时从本地文件系统读取。
 */

import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import Navbar from "@/components/layout/navbar";
import HeritageCardBrowser from "@/components/heritage/heritagecardbrowser";
import AIChatWidget from "@/components/heritage/AIChatWidget";

/** 强制动态渲染，每次请求都重新读取数据，保证数据实时性 */
export const dynamic = "force-dynamic";

/**
 * 每个非遗类别对应的主题色配置
 * - bg: 背景色（用于标签底色）
 * - text: 文字颜色
 * - dot: 圆点颜色（标签前的小圆点）
 * 使用 Tailwind 类名，便于直接嵌入 JSX
 */
const categoryColors: Record<string, { bg: string; text: string; dot: string }> = {
  "民间文学": { bg: "bg-amber/10", text: "text-amber-dark", dot: "bg-amber" },
  "传统音乐": { bg: "bg-teal/10", text: "text-teal", dot: "bg-teal" },
  "传统舞蹈": { bg: "bg-vermilion/10", text: "text-vermilion", dot: "bg-vermilion" },
  "传统戏剧": { bg: "bg-amber-dark/10", text: "text-amber-dark", dot: "bg-amber-dark" },
  "曲艺": { bg: "bg-teal/10", text: "text-teal", dot: "bg-teal" },
  "传统美术": { bg: "bg-vermilion/10", text: "text-vermilion", dot: "bg-vermilion" },
  "传统技艺": { bg: "bg-amber/10", text: "text-amber-dark", dot: "bg-amber" },
  "传统医药": { bg: "bg-teal/10", text: "text-teal", dot: "bg-teal" },
  "传统体育、游艺与杂技": { bg: "bg-vermilion/10", text: "text-vermilion", dot: "bg-vermilion" },
  "民俗": { bg: "bg-amber/10", text: "text-amber-dark", dot: "bg-amber" },
};

/** 未匹配到已知类别时使用的默认颜色 */
const defaultColor = { bg: "bg-muted/10", text: "text-muted", dot: "bg-muted" };

/**
 * 非遗项目数据结构，对应 projects.json 中每条记录的字段
 * - source_id: 中国非物质文化遗产网的项目唯一 ID
 * - source_url: 原始项目页面链接
 * - title: 项目名称
 * - category: 官方分类（如"民间文学"、"传统技艺"等）
 * - project_type: 项目类型（如"新增"、"扩展"）
 * - batch: 入选批次（如"第一批"、"第二批"）
 * - project_number: 项目编号
 * - province_text: 省份文本（含行政区划后缀）
 * - protect_unit: 保护单位
 * - content_text: 项目介绍文本
 * - raw.address: 地区行政区划代码，用于精确筛选
 */
type HeritageProject = {
  source_id: string;
  source_url: string;
  title: string;
  category: string;
  project_type: string;
  batch: string;
  project_number: string;
  province_text: string;
  protect_unit: string;
  content_text: string;
  raw?: {
    address?: string;
  };
};

/** 每页展示的项目数量，24 是 4/6/8 的公倍数，适配不同列数的 Grid 布局 */
const pageSize = 24;

/**
 * 从本地文件系统读取非遗项目数据
 * 使用 Node.js fs 模块同步读取，因为这是服务端组件
 * 文件路径基于 process.cwd()（项目根目录），数据存储在 data/ihchina/ 下
 */
function loadProjects() {
  const filePath = path.join(process.cwd(), "data", "ihchina", "projects.json");
  const content = fs.readFileSync(filePath, "utf8");
  return JSON.parse(content) as HeritageProject[];
}

/** 将搜索关键词标准化：去除首尾空白并转小写，确保搜索匹配不受大小写和空格影响 */
function normalize(value: string) {
  return value.trim().toLowerCase();
}

/**
 * 生成项目摘要文本（用于列表卡片展示）
 * - 先将所有空白字符统一为单个空格
 * - 超过 112 字符时截断并添加省略号，保持卡片高度一致
 */
function highlightSummary(project: HeritageProject) {
  const text = project.content_text.replace(/\s+/g, " ").trim();
  return text.length > 112 ? `${text.slice(0, 112)}...` : text;
}

/**
 * 从完整的省份文本中提取标准省份名（含行政区划后缀）
 * 例如："贵州省黔东南苗族侗族自治州" -> "贵州省"
 * 使用正则匹配到第一个"省/市/自治区/特别行政区"结尾
 */
function provinceName(project: HeritageProject) {
  const match = project.province_text.match(/^.*?(省|市|自治区|特别行政区)/);
  return match?.[0] ?? project.province_text;
}

/**
 * 非遗图鉴主页面组件
 * 使用 URL searchParams 驱动搜索/筛选/分页/视图模式
 * 所有状态都在 URL 中，支持分享和浏览器前进后退
 */
export default function HeritageLibraryPage({
  searchParams,
}: {
  searchParams?: { q?: string; category?: string; province?: string; page?: string; view?: string };
}) {
  // 从本地文件加载全部项目数据
  const projects = loadProjects();
  // 解析 URL 参数，为空时使用默认值
  const keyword = normalize(searchParams?.q ?? "");
  const category = searchParams?.category ?? "";
  const province = searchParams?.province ?? "";
  const currentPage = Math.max(1, Number(searchParams?.page ?? 1) || 1);
  const viewMode = searchParams?.view === "cards" ? "cards" : "list";

  // 从所有项目中提取不重复的类别列表，用于筛选下拉框
  const categories = Array.from(new Set(projects.map((project) => project.category))).filter(Boolean);
  // 从所有项目中提取不重复的地区编码-名称映射，用于地区筛选下拉框
  // 使用 Map 去重（同一省份代码只保留第一个匹配项）
  const provinceCodes = Array.from(
    new Map(
      projects
        .map((project): [string, string] => [project.raw?.address ?? "", provinceName(project)])
        .filter(([code]) => code),
    ),
  );

  /**
   * 三重筛选逻辑：关键词 + 类别 + 地区
   * 关键词搜索范围涵盖标题、省份文本、保护单位和内容介绍
   * 所有条件是 AND 关系，必须同时满足
   */
  const filtered = projects.filter((project) => {
    const matchesKeyword = keyword
      ? normalize(`${project.title} ${project.province_text} ${project.protect_unit} ${project.content_text}`).includes(keyword)
      : true;
    const matchesCategory = category ? project.category === category : true;
    const matchesProvince = province ? project.raw?.address === province : true;
    return matchesKeyword && matchesCategory && matchesProvince;
  });

  // 计算总页数并确保当前页不超过总页数
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(currentPage, totalPages);
  // 对筛选结果进行分页切片
  const pageProjects = filtered.slice((page - 1) * pageSize, page * pageSize);

  /**
   * 构建带查询参数的链接地址
   * 保留当前已有的搜索条件（keyword/category/province），
   * 同时合并新的参数变化（如翻页、切换视图）
   * - 值为 undefined 或空字符串时删除该参数
   */
  const makeHref = (next: Record<string, string | number | undefined>) => {
    const params = new URLSearchParams();
    if (keyword) params.set("q", keyword);
    if (category) params.set("category", category);
    if (province) params.set("province", province);
    for (const [key, value] of Object.entries(next)) {
      if (value === undefined || value === "") {
        params.delete(key);
      } else {
        params.set(key, String(value));
      }
    }
    const query = params.toString();
    return query ? `/heritagelibrary?${query}` : "/heritagelibrary";
  };

  return (
    <div className="app-shell">
      <Navbar />
      <main className="app-main max-w-7xl">
        <section className="app-page-head">
          <div>
            <h1 className="app-title">国家级非遗代表性项目</h1>
            <p className="mt-1 text-sm text-muted">探索 {projects.length} 项国家级非物质文化遗产，了解中华文化的深厚底蕴</p>
          </div>
          <div className="flex gap-2">
            <Link
              href={makeHref({ view: "list", page: 1 })}
              className={`rounded-full px-4 py-2 text-sm transition ${
                viewMode === "list"
                  ? "bg-[#18120E] text-white"
                  : "bg-white text-[#18120E] hover:bg-[#F9F5EF]"
              }`}
            >
              列表视图
            </Link>
            <Link
              href={makeHref({ view: "cards", page: 1 })}
              className={`rounded-full px-4 py-2 text-sm transition ${
                viewMode === "cards"
                  ? "bg-[#18120E] text-white"
                  : "bg-white text-[#18120E] hover:bg-[#F9F5EF]"
              }`}
            >
              卡片浏览
            </Link>
          </div>
        </section>

        {/* 搜索表单：action 指向当前页面，提交后通过 URL 参数驱动筛选 */}
        <form className="app-card mb-6 grid gap-4 lg:grid-cols-[1fr_220px_220px_auto]" action="/heritagelibrary">
          <input
            name="q"
            defaultValue={searchParams?.q ?? ""}
            className="app-input w-full"
            placeholder="搜索项目名称、保护单位或介绍内容"
          />
          {/* 类别筛选下拉框：从数据中动态提取所有不重复类别 */}
          <select name="category" defaultValue={category} className="app-input w-full">
            <option value="">全部类别</option>
            {categories.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          {/* 地区筛选下拉框：使用行政区划代码作为 value，显示省份名称 */}
          <select name="province" defaultValue={province} className="app-input w-full">
            <option value="">全部地区</option>
            {provinceCodes.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
          <button type="submit" className="app-primary w-full lg:w-auto">
            检索
          </button>
        </form>

        {/* 数据概览统计卡片：展示总数、当前筛选结果数、类别数和省份数 */}
        <section className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
          <div className="app-stat group">
            <div className="text-3xl font-bold text-amber transition group-hover:scale-105">{projects.length}</div>
            <div className="mt-1 text-sm text-muted">本地项目</div>
          </div>
          <div className="app-stat group">
            <div className="text-3xl font-bold text-teal transition group-hover:scale-105">{filtered.length}</div>
            <div className="mt-1 text-sm text-muted">当前结果</div>
          </div>
          <div className="app-stat group">
            <div className="text-3xl font-bold text-vermilion transition group-hover:scale-105">{categories.length}</div>
            <div className="mt-1 text-sm text-muted">官方类别</div>
          </div>
          <div className="app-stat group">
            <div className="text-3xl font-bold text-ink transition group-hover:scale-105">{provinceCodes.length}</div>
            <div className="mt-1 text-sm text-muted">地区维度</div>
          </div>
        </section>

        {/* 视图模式切换：cards 模式使用卡片浏览器组件（支持横向滚动浏览），list 模式使用网格卡片布局 */}
        {viewMode === "cards" ? (
          <section className="py-8">
            <HeritageCardBrowser projects={filtered} />
          </section>
        ) : (
          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {pageProjects.map((project) => {
              const colors = categoryColors[project.category] ?? defaultColor;
              return (
                <article key={project.source_id} className="app-card flex min-h-[280px] flex-col transition hover:shadow-lg hover:-translate-y-0.5">
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${colors.bg} ${colors.text}`}>
                      <span className={`inline-block h-1.5 w-1.5 rounded-full ${colors.dot}`}></span>
                      {project.category}
                    </span>
                    <span className="rounded-full bg-teal/10 px-3 py-1 text-xs font-medium text-teal">{project.project_type}</span>
                    <span className="text-xs text-muted">{project.batch}</span>
                  </div>
                  <h2 className="font-serif text-lg font-semibold leading-snug text-ink">{project.title}</h2>
                  <p className="mt-2.5 text-sm leading-6 text-muted line-clamp-3">{highlightSummary(project)}</p>
                  <div className="mt-auto pt-4">
                    <div className="mb-3 text-xs leading-5 text-muted/80">
                      <div className="flex items-center gap-1.5">
                        <span className="inline-block h-1 w-1 rounded-full bg-amber/60"></span>
                        {project.province_text}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="inline-block h-1 w-1 rounded-full bg-teal/60"></span>
                        {project.protect_unit || "未标注"}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1">
                      <Link href={`/heritage/graph?sourceId=${project.source_id}`} className="group inline-flex items-center gap-1 text-sm font-semibold text-amber transition hover:text-amber-dark">
                        知识图谱
                        <span className="inline-block transition-transform group-hover:translate-x-0.5">→</span>
                      </Link>
                      <Link href={`/heritage?slug=official-${project.source_id}`} className="group inline-flex items-center gap-1 text-sm font-semibold text-teal transition hover:text-teal/80">
                        项目详情
                        <span className="inline-block transition-transform group-hover:translate-x-0.5">→</span>
                      </Link>
                      <a href={project.source_url} target="_blank" rel="noreferrer" className="group inline-flex items-center gap-1 text-sm font-semibold text-vermilion transition hover:text-vermilion/80">
                        查看原文
                        <span className="inline-block transition-transform group-hover:translate-x-0.5">↗</span>
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}

        {/* 分页导航：首页/末页时禁用对应按钮（通过 pointer-events-none + opacity 实现） */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href={makeHref({ page: page - 1 })}
            className={`app-secondary ${page <= 1 ? "pointer-events-none opacity-45" : ""}`}
          >
            上一页
          </Link>
          <span className="text-sm text-[#7A6E64]">
            第 {page} / {totalPages} 页
          </span>
          <Link
            href={makeHref({ page: page + 1 })}
            className={`app-secondary ${page >= totalPages ? "pointer-events-none opacity-45" : ""}`}
          >
            下一页
          </Link>
        </div>

        {/* AI 非遗问答助手 - 浮动聊天窗口 */}
        <AIChatWidget />
      </main>
    </div>
  );
}

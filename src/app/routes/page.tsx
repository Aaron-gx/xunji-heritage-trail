/**
 * 非遗文旅路线页面 - 12 条非遗主题文旅路线地图与卡片展示
 *
 * 功能：
 * 1. 从本地数据模块加载全部非遗文旅路线
 * 2. 按主题分组展示路线卡片（标题、城市、时长、主题标签、简介）
 * 3. 使用 RouteMap 客户端组件在 Leaflet 地图上展示所有路线
 *
 * 本页面为服务端组件，路线数据在请求时从数据模块读取。
 */

import Navbar from "@/components/layout/navbar";
import RouteMap from "@/components/routes/RouteMap";
import { HERITAGE_ROUTES, type HeritageRoute } from "@/lib/data/routes";

/** 强制动态渲染，每次请求都重新读取数据，保证数据实时性 */
export const dynamic = "force-dynamic";

/**
 * 每个主题对应的配色配置
 * - bg: 背景色（用于标签底色）
 * - text: 文字颜色
 * - dot: 圆点颜色（标签前的小圆点）
 * 使用 Tailwind 类名，便于直接嵌入 JSX
 */
const themeColors: Record<string, { bg: string; text: string; dot: string }> = {
  丝织锦绣: { bg: "bg-amber/10", text: "text-amber-dark", dot: "bg-amber" },
  雕刻塑作: { bg: "bg-vermilion/10", text: "text-vermilion", dot: "bg-vermilion" },
  陶瓷漆艺: { bg: "bg-teal/10", text: "text-teal", dot: "bg-teal" },
  民间演艺: { bg: "bg-amber-dark/10", text: "text-amber-dark", dot: "bg-amber-dark" },
  民俗百艺: { bg: "bg-teal/10", text: "text-teal", dot: "bg-teal" },
};

/** 未匹配到已知主题时使用的默认颜色 */
const defaultThemeColor = { bg: "bg-muted/10", text: "text-muted", dot: "bg-muted" };

/**
 * 将路线按主题分组
 * 设计说明：使用 Map 保持插入顺序，同主题路线聚合在一起便于分组展示
 *
 * @param routes - 全部路线数据
 * @returns 按主题分组的路线数组，每项为 [主题名, 该主题下的路线列表]
 */
function groupByTheme(routes: HeritageRoute[]): [string, HeritageRoute[]][] {
  const groups = new Map<string, HeritageRoute[]>();
  for (const route of routes) {
    const list = groups.get(route.theme);
    if (list) {
      list.push(route);
    } else {
      groups.set(route.theme, [route]);
    }
  }
  return Array.from(groups.entries());
}

export default function RoutesPage() {
  // 从数据模块读取全部路线
  const routes = HERITAGE_ROUTES;
  // 按主题分组
  const themeGroups = groupByTheme(routes);

  return (
    <div className="app-shell">
      <Navbar />
      <main className="app-main max-w-7xl">
        {/* 页面标题区 */}
        <section className="app-page-head">
          <div>
            <h1 className="app-title">非遗文旅路线</h1>
            <p className="mt-1 text-sm text-muted">
              精选 {routes.length} 条非遗主题文旅路线，覆盖 {new Set(routes.map((r) => r.city)).size}{" "}
              座城市，在地图上规划你的非遗探索之旅
            </p>
          </div>
        </section>

        {/* 路线地图：展示所有路线站点，支持按城市/主题筛选 */}
        <section className="app-card mb-8">
          <h2 className="app-card-title">路线地图</h2>
          <RouteMap routes={routes} />
        </section>

        {/* 按主题分组展示路线卡片 */}
        {themeGroups.map(([theme, themeRoutes]) => {
          const colors = themeColors[theme] ?? defaultThemeColor;
          return (
            <section key={theme} className="mb-10">
              {/* 主题分组标题 */}
              <div className="mb-5 flex items-center gap-2">
                <span className={`inline-block h-2 w-2 rounded-full ${colors.dot}`}></span>
                <h2 className="font-serif text-xl font-semibold text-ink">{theme}</h2>
                <span className="text-sm text-muted">{themeRoutes.length} 条路线</span>
              </div>

              {/* 路线卡片网格 */}
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {themeRoutes.map((route) => (
                  <article
                    key={route.id}
                    className="app-card flex min-h-[260px] flex-col transition hover:shadow-lg hover:-translate-y-0.5"
                  >
                    {/* 主题色条 */}
                    <div
                      className="mb-4 h-1.5 w-full rounded-full"
                      style={{ backgroundColor: route.color }}
                    ></div>

                    {/* 标签行：主题 + 城市 + 时长 */}
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${colors.bg} ${colors.text}`}
                      >
                        <span className={`inline-block h-1.5 w-1.5 rounded-full ${colors.dot}`}></span>
                        {route.theme}
                      </span>
                      <span className="rounded-full bg-teal/10 px-3 py-1 text-xs font-medium text-teal">
                        {route.city}
                      </span>
                      <span className="text-xs text-muted">{route.duration}</span>
                    </div>

                    {/* 路线标题 */}
                    <h3 className="font-serif text-lg font-semibold leading-snug text-ink">
                      {route.title}
                    </h3>

                    {/* 路线简介 */}
                    <p className="mt-2.5 text-sm leading-6 text-muted line-clamp-3">
                      {route.description}
                    </p>

                    {/* 站点列表 */}
                    <div className="mt-auto pt-4">
                      <div className="mb-3 space-y-1.5">
                        {route.stops.map((stop) => (
                          <div key={stop.order} className="flex items-center gap-2 text-xs text-muted/80">
                            <span
                              className="inline-flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                              style={{ backgroundColor: route.color }}
                            >
                              {stop.order}
                            </span>
                            <span className="font-medium text-[#18120E]">{stop.heritageName}</span>
                            <span className="text-muted/60">· {stop.duration}</span>
                          </div>
                        ))}
                      </div>

                      {/* 省份信息 */}
                      <div className="flex items-center gap-1.5 border-t border-[rgba(24,18,14,0.06)] pt-3 text-xs text-muted/80">
                        <span className="inline-block h-1 w-1 rounded-full bg-amber/60"></span>
                        {route.province} · {route.stops.length} 个站点
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </main>
    </div>
  );
}

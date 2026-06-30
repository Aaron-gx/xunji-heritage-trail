# 五大新功能设计规格

> 日期：2026-06-23
> 状态：已批准

## 概述

基于非遗数字传播调研报告，为"寻迹"平台新增5个功能模块，补齐深度传播、场景体验、社区参与和知识沉淀能力。

## 技术基线

- Next.js 14 App Router，SQLite（better-sqlite3 原生 SQL），JWT 认证
- 现有数据：3610 个官方非遗项目（`data/ihchina/projects.json`），16 道种子题目
- API 模式：`ok()`/`fail()` 统一响应 + Zod 校验
- 页面模式：Server Component 读数据，Client Component 做交互
- 地图：Leaflet 1.9.4；3D：Three.js 0.184.0

---

## 功能1：节气/节日专题策展 `/solar-terms`

### 目的
解决"去情境化"问题，将非遗项目嵌入时令语境，提升复访率。

### 架构
纯前端 + 数据文件，无需新 API。

### 数据结构
新建 `src/lib/data/solar-terms.ts`，导出 `SOLAR_TERMS` 数组：

```typescript
interface SolarTerm {
  id: string;              // "lichun"
  name: string;            // "立春"
  englishName: string;     // "Beginning of Spring"
  period: string;          // "2月3日—5日"
  monthIndex: number;      // 0-11，用于排序
  orderInMonth: number;    // 1 或 2，月内排序
  summary: string;         // 节气简介 50-80 字
  customs: string[];       // 时令习俗 3-5 条
  heritageIds: string[];   // 关联非遗项目 source_id 列表（3-5 个）
  activities: string[];    // 时令活动建议 2-3 条
  color: string;           // 主题色 hex
  icon: string;            // emoji
}
```

### 页面
- `src/app/solar-terms/page.tsx`（Server Component）：读取节气数据 + 当前日期，高亮当令节气，渲染二十四节气时间轴
- `src/components/solar-terms/SolarTermCard.tsx`（Client Component）：卡片展开/折叠，展开后显示关联非遗项目（从 projects.json 读取）和时令活动

### 导航
navbar.tsx "探索" 菜单新增 `{ href: "/solar-terms", label: "节气专题", icon: "🌿", desc: "时令非遗" }`

---

## 功能2：非遗文旅路线地图 `/routes`

### 目的
提供"非遗+旅游"场景，串联工坊、展馆、节庆活动。

### 架构
前端 Leaflet 地图 + 数据文件。

### 数据结构
新建 `src/lib/data/routes.ts`，导出 `HERITAGE_ROUTES` 数组：

```typescript
interface HeritageRoute {
  id: string;              // "suzhou-one-day"
  title: string;           // "苏州一日：丝绸之旅"
  city: string;            // "苏州"
  province: string;        // "江苏"
  duration: string;        // "1天"
  theme: string;           // "传统技艺"
  description: string;     // 路线简介 80-120 字
  stops: RouteStop[];      // 站点列表
  color: string;           // 路线颜色
}

interface RouteStop {
  order: number;
  name: string;            // "苏州丝绸博物馆"
  heritageName: string;    // "宋锦织造技艺"
  lat: number;
  lng: number;
  description: string;     // 站点简介 30-50 字
  duration: string;        // "1.5小时"
}
```

### 页面
- `src/app/routes/page.tsx`（Server Component）：路线列表页，按城市/主题筛选
- `src/components/routes/RouteMap.tsx`（Client Component）：Leaflet 地图，标记站点、连线、点击弹出详情

### 导航
navbar.tsx "探索" 菜单新增 `{ href: "/routes", label: "文旅路线", icon: "🧭", desc: "非遗旅行" }`

---

## 功能3：工坊作品社区展示 `/gallery`

### 目的
激活用户参与感，形成"创作→展示→互动"闭环。

### 架构
新 DB 表 + API + 前端。

### 数据库
`workshop_works` 表：
```sql
CREATE TABLE IF NOT EXISTS workshop_works (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  work_type TEXT NOT NULL CHECK(work_type IN ('qishan', 'umbrella')),
  title TEXT NOT NULL,
  image_data_url TEXT NOT NULL,   -- PNG dataURL，控制在 500KB 以内
  author_name TEXT NOT NULL,
  likes_count INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);
```

### API
- `GET /api/gallery` — 分页查询作品列表（支持 work_type 筛选），每页 12 条
- `POST /api/gallery` — 上传作品（需登录，Zod 校验 title/work_type/image_data_url）
- `POST /api/gallery/[id]/like` — 点赞（需登录，防重复）

### 前端
- 修改 `umbrella-workshop.tsx`：下载按钮旁增加"发布到画廊"按钮，弹出标题输入框，调用上传 API
- 修改 `qishan-workshop.tsx`：同上
- 新建 `src/app/gallery/page.tsx`（Client Component）：瀑布流展示、按类型筛选、点赞、作者信息

### 导航
navbar.tsx "社区" 菜单新增 `{ href: "/gallery", label: "作品画廊", icon: "🖼️", desc: "工坊作品" }`

---

## 功能4：AI非遗问答助手

### 目的
降低非遗知识门槛，提供通俗化释义。

### 架构
API 路由（本地检索+模板回答）+ 浮动聊天组件。

### API
新建 `src/app/api/heritage/ask/route.ts`：
- 接收 `{ question: string }`
- 从 `data/ihchina/projects.json` 中按关键词检索相关项目
- 基于匹配结果生成通俗解答（模板：项目名称→类别→申报地区→简介→相关推荐）
- 无需外部 API 调用，纯本地数据检索

### 前端
新建 `src/components/heritage/AIChatWidget.tsx`（Client Component）：
- 浮动按钮 + 展开式聊天窗口
- 支持问答历史（本地 state）
- 预设问题快捷按钮（"什么是景泰蓝？""苏绣和蜀绣有什么区别？"）
- 挂载到 `/heritagelibrary` 页面

---

## 功能5：非遗知识图谱深化 `/heritage/graph`

### 目的
构建项目↔传承人↔地域↔器物↔历史事件的多维关联网络。

### 架构
扩展数据 + 增强可视化。

### 数据
新建 `src/lib/data/knowledge-graph.ts`，导出 `KNOWLEDGE_GRAPH` 对象：

```typescript
interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

interface GraphNode {
  id: string;
  label: string;
  type: 'project' | 'inheritor' | 'region' | 'artifact' | 'event';
  properties: Record<string, string>;
}

interface GraphEdge {
  source: string;
  target: string;
  relation: 'located_in' | 'created_by' | 'uses_tool' | 'related_to' | 'originated_in';
}
```

数据来源：从现有 3610 项目中选取 30-50 个代表性项目，手工补充传承人、器物、事件关联。

### API
扩展 `src/app/api/heritage/graph/route.ts`：返回增强后的图数据。

### 前端
重写 `src/app/heritage/graph/page.tsx`（Client Component）：
- Canvas 力导向图布局（自实现，不引入 D3）
- 节点按类型着色，边按关系标注
- 点击节点高亮关联、展开详情面板
- 支持按节点类型筛选

---

## 文件变更总览

| 功能 | 新建文件 | 修改文件 |
|------|---------|---------|
| 节气专题 | solar-terms.ts, page.tsx, SolarTermCard.tsx | navbar.tsx |
| 文旅路线 | routes.ts, page.tsx, RouteMap.tsx | navbar.tsx |
| 社区画廊 | gallery API(3), page.tsx | sqlite.ts, umbrella-workshop.tsx, qishan-workshop.tsx, navbar.tsx |
| AI问答 | ask/route.ts, AIChatWidget.tsx | heritagelibrary/page.tsx |
| 知识图谱 | knowledge-graph.ts | graph/route.ts, graph/page.tsx |

## 测试策略

每个功能完成后在浏览器中验证：
1. 节气专题：页面加载、当令节气高亮、卡片展开折叠、关联非遗项目显示
2. 文旅路线：路线列表、地图标记、站点弹窗、筛选
3. 社区画廊：上传作品、列表展示、点赞、筛选
4. AI问答：提问、回答生成、预设问题、聊天历史
5. 知识图谱：节点渲染、点击高亮、类型筛选、详情面板

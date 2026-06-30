# 五大新功能实现计划

> **面向 AI 代理的工作者：** 5个功能相互独立，可并行实现。使用 dispatching-parallel-agents 技能调度子代理。

**目标：** 为寻迹平台新增节气专题、文旅路线、社区画廊、AI问答、知识图谱深化5个功能

**架构：** Next.js 14 App Router + SQLite + Leaflet + Three.js，遵循现有 Server/Client 组件模式和 ok/fail API 模式

**技术栈：** Next.js 14, better-sqlite3, Zod, Tailwind CSS, Leaflet, Canvas API

---

## 文件结构

### 功能1：节气专题
- 创建：`src/lib/data/solar-terms.ts` — 二十四节气数据定义
- 创建：`src/app/solar-terms/page.tsx` — 节气专题页（Server Component）
- 创建：`src/components/solar-terms/SolarTermCard.tsx` — 节气卡片交互（Client Component）
- 修改：`src/components/layout/navbar.tsx` — 导航入口

### 功能2：文旅路线
- 创建：`src/lib/data/routes.ts` — 路线数据定义
- 创建：`src/app/routes/page.tsx` — 路线列表页（Server Component）
- 创建：`src/components/routes/RouteMap.tsx` — Leaflet 地图组件（Client Component）
- 修改：`src/components/layout/navbar.tsx` — 导航入口

### 功能3：社区画廊
- 创建：`src/app/api/gallery/route.ts` — 作品列表+上传 API
- 创建：`src/app/api/gallery/[id]/like/route.ts` — 点赞 API
- 创建：`src/app/gallery/page.tsx` — 画廊页面（Client Component）
- 修改：`src/lib/db/sqlite.ts` — 新增 workshop_works 表
- 修改：`src/components/umbrella/umbrella-workshop.tsx` — 发布按钮
- 修改：`src/components/qishan/qishan-workshop.tsx` — 发布按钮
- 修改：`src/components/layout/navbar.tsx` — 导航入口

### 功能4：AI问答
- 创建：`src/app/api/heritage/ask/route.ts` — 问答 API
- 创建：`src/components/heritage/AIChatWidget.tsx` — 聊天组件（Client Component）
- 修改：`src/app/heritagelibrary/page.tsx` — 挂载聊天组件

### 功能5：知识图谱深化
- 创建：`src/lib/data/knowledge-graph.ts` — 图谱数据
- 修改：`src/app/api/heritage/graph/route.ts` — 增强图数据
- 修改：`src/app/heritage/graph/page.tsx` — 力导向图可视化

---

## 任务1：节气/节日专题策展

**文件：**
- 创建：`src/lib/data/solar-terms.ts`
- 创建：`src/app/solar-terms/page.tsx`
- 创建：`src/components/solar-terms/SolarTermCard.tsx`
- 修改：`src/components/layout/navbar.tsx`

### 步骤1：创建节气数据文件

创建 `src/lib/data/solar-terms.ts`，定义二十四节气数据接口和完整数据。每个节气包含 id、name、period、monthIndex、orderInMonth、summary、customs、heritageIds（从现有 projects.json 中选取相关项目 source_id）、activities、color、icon。

需要从 `data/ihchina/projects.json` 中为每个节气选取 3-5 个相关非遗项目。例如：
- 立春：春节相关民俗项目
- 清明：风筝制作技艺、清明节民俗
- 端午：龙舟制作、端午节、香囊等

### 步骤2：创建节气专题页

创建 `src/app/solar-terms/page.tsx`（Server Component）：
- 读取 SOLAR_TERMS 数据
- 根据当前日期计算当令节气并高亮
- 渲染二十四节气时间轴（横向滚动或网格布局）
- 每个节气用 SolarTermCard 组件展示
- 从 `data/ihchina/projects.json` 读取关联非遗项目详情

### 步骤3：创建节气卡片组件

创建 `src/components/solar-terms/SolarTermCard.tsx`（Client Component）：
- props: term（节气数据）、heritageProjects（关联非遗项目数组）、isCurrent（是否当令）
- 默认折叠状态，点击展开
- 展开后显示：节气简介、时令习俗、关联非遗项目列表（名称+类别+地区）、时令活动建议
- 当令节气有特殊视觉标记（边框高亮+脉动动画）

### 步骤4：添加导航入口

修改 `src/components/layout/navbar.tsx`，在"探索"下拉菜单中新增节气专题入口。

---

## 任务2：非遗文旅路线地图

**文件：**
- 创建：`src/lib/data/routes.ts`
- 创建：`src/app/routes/page.tsx`
- 创建：`src/components/routes/RouteMap.tsx`
- 修改：`src/components/layout/navbar.tsx`

### 步骤1：创建路线数据文件

创建 `src/lib/data/routes.ts`，定义 10-15 条预设路线。每条路线含 id、title、city、province、duration、theme、description、color、stops 数组。站点含 order、name、heritageName、lat、lng、description、duration。

路线示例：
- 苏州一日：丝绸之旅（宋锦→缂丝→苏绣）
- 北京一日：皇家工艺（景泰蓝→京绣→玉雕）
- 成都一日：蜀地匠心（蜀绣→漆器→银花丝）
- 泉州一日：海丝遗韵（南音→木偶戏→花灯）
- 景德镇一日：瓷都探秘（制瓷→青花→玲珑）

### 步骤2：创建路线列表页

创建 `src/app/routes/page.tsx`（Server Component）：
- 读取 HERITAGE_ROUTES 数据
- 按城市/主题分组展示
- 每条路线卡片显示标题、城市、时长、主题标签、简介
- 点击路线卡片展开 RouteMap 组件

### 步骤3：创建路线地图组件

创建 `src/components/routes/RouteMap.tsx`（Client Component）：
- 使用 Leaflet 地图（动态导入，避免 SSR 问题）
- 标记所有站点（自定义图标，带序号）
- 连接站点形成路线（Polyline，使用路线颜色）
- 点击站点弹出详情弹窗（站点名+非遗项目+简介+时长）
- 自动调整地图视野到包含所有站点

### 步骤4：添加导航入口

修改 navbar.tsx，在"探索"菜单新增文旅路线入口。

---

## 任务3：工坊作品社区展示

**文件：**
- 创建：`src/app/api/gallery/route.ts`
- 创建：`src/app/api/gallery/[id]/like/route.ts`
- 创建：`src/app/gallery/page.tsx`
- 修改：`src/lib/db/sqlite.ts`
- 修改：`src/components/umbrella/umbrella-workshop.tsx`
- 修改：`src/components/qishan/qishan-workshop.tsx`
- 修改：`src/components/layout/navbar.tsx`

### 步骤1：扩展数据库

修改 `src/lib/db/sqlite.ts`，在 initializeDatabase 中新增 workshop_works 表创建语句：
```sql
CREATE TABLE IF NOT EXISTS workshop_works (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  work_type TEXT NOT NULL CHECK(work_type IN ('qishan', 'umbrella')),
  title TEXT NOT NULL,
  image_data_url TEXT NOT NULL,
  author_name TEXT NOT NULL,
  likes_count INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);
```
同时新增 workshop_likes 表防重复点赞：
```sql
CREATE TABLE IF NOT EXISTS workshop_likes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  work_id INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(work_id, user_id)
);
```

### 步骤2：创建画廊 API

创建 `src/app/api/gallery/route.ts`：
- GET：分页查询作品列表，支持 work_type 筛选，每页 12 条，按 created_at DESC 排序
- POST：上传作品，需登录，Zod 校验 { title: string(1-50), work_type: "qishan"|"umbrella", image_data_url: string }, image_data_url 长度限制 1MB

创建 `src/app/api/gallery/[id]/like/route.ts`：
- POST：点赞，需登录，检查 workshop_likes 表防重复，更新 workshop_works.likes_count

### 步骤3：创建画廊页面

创建 `src/app/gallery/page.tsx`（Client Component）：
- 瀑布流布局展示作品
- 顶部筛选栏：全部/漆扇/油纸伞
- 每个作品卡片：图片、标题、作者、点赞数、点赞按钮
- 分页加载更多

### 步骤4：工坊页面增加发布功能

修改 `umbrella-workshop.tsx` 和 `qishan-workshop.tsx`：
- 在下载按钮旁增加"发布到画廊"按钮
- 点击后弹出标题输入对话框
- 调用 get3DCanvas() 获取图片 dataURL
- 调用 POST /api/gallery 上传
- 上传成功后显示提示并可选跳转到画廊

### 步骤5：添加导航入口

修改 navbar.tsx，在"社区"菜单新增作品画廊入口。

---

## 任务4：AI非遗问答助手

**文件：**
- 创建：`src/app/api/heritage/ask/route.ts`
- 创建：`src/components/heritage/AIChatWidget.tsx`
- 修改：`src/app/heritagelibrary/page.tsx`

### 步骤1：创建问答 API

创建 `src/app/api/heritage/ask/route.ts`：
- 接收 { question: string }，Zod 校验
- 从 `data/ihchina/projects.json` 读取项目数据
- 关键词分词：将问题按空格、标点分词
- 检索匹配：在项目 title、category、content_text、province_text 中搜索关键词
- 排序：按匹配关键词数量降序，取前 3 个
- 生成回答模板：
  - 有匹配结果：逐个介绍匹配项目（名称→类别→申报地区→简介摘要）
  - 无匹配结果：返回推荐热门项目
- 预设快捷问题映射：检测问题中的关键词，返回预设回答

### 步骤2：创建聊天组件

创建 `src/components/heritage/AIChatWidget.tsx`（Client Component）：
- 右下角浮动按钮（非遗问答图标）
- 点击展开聊天窗口（400x500px）
- 消息列表区域（用户消息右对齐，AI消息左对齐）
- 底部输入框 + 发送按钮
- 预设问题快捷按钮（3-4个常见问题）
- 加载状态动画
- 聊天历史保存在组件 state 中

### 步骤3：挂载到非遗库页面

修改 `src/app/heritagelibrary/page.tsx`，在页面底部添加 `<AIChatWidget />`。

---

## 任务5：非遗知识图谱深化

**文件：**
- 创建：`src/lib/data/knowledge-graph.ts`
- 修改：`src/app/api/heritage/graph/route.ts`
- 修改：`src/app/heritage/graph/page.tsx`

### 步骤1：创建图谱数据

创建 `src/lib/data/knowledge-graph.ts`：
- 定义 GraphNode 接口：id, label, type('project'|'inheritor'|'region'|'artifact'|'event'), properties
- 定义 GraphEdge 接口：source, target, relation('located_in'|'created_by'|'uses_tool'|'related_to'|'originated_in')
- 从 3610 项目中选取 30-50 个代表性项目作为 project 节点
- 为每个项目添加 region 节点（省份）、artifact 节点（代表器物）
- 为部分项目添加 inheritor 节点（代表性传承人，如苏绣-姚建萍、景泰蓝-张同禄）
- 为部分项目添加 event 节点（历史事件，如"丝绸之路""大运河"）
- 生成 edges 连接相关节点

### 步骤2：增强图谱 API

修改 `src/app/api/heritage/graph/route.ts`：
- 返回 KNOWLEDGE_GRAPH 数据
- 支持查询参数 ?type=project|inheritor|region|artifact|event 筛选节点类型
- 支持查询参数 ?node=id 获取指定节点的关联子图

### 步骤3：重写知识图谱页面

修改 `src/app/heritage/graph/page.tsx`（Client Component）：
- Canvas 力导向图布局（自实现物理引擎：节点斥力 + 边引力 + 阻尼）
- 节点按类型着色：project(蓝)、inheritor(橙)、region(绿)、artifact(紫)、event(红)
- 节点大小按连接数决定
- 鼠标悬停高亮节点及其关联边
- 点击节点：高亮关联节点、淡化无关节点、右侧显示详情面板
- 顶部筛选栏：按节点类型显示/隐藏
- 拖拽节点交互
- 缩放和平移

---

## 测试计划

每个功能完成后在浏览器中验证：
1. 节气专题：访问 /solar-terms，当令节气高亮，卡片展开折叠，关联非遗项目显示
2. 文旅路线：访问 /routes，路线列表展示，地图标记和连线，站点弹窗
3. 社区画廊：工坊发布作品，画廊列表展示，点赞功能
4. AI问答：非遗库页面浮动按钮，提问获得回答，预设问题
5. 知识图谱：访问 /heritage/graph，节点渲染，点击高亮，类型筛选

# 寻迹 · Heritage Trail

[![Next.js](https://img.shields.io/badge/Next.js-14.2-black)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.4-blue)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/license-MIT-green)](./LICENSE)

> 用「地图猜地 + 手工工坊 + AI 问答 + 知识图谱」把中国非物质文化遗产从静态词条变成可参与、可创造、可分享的互动体验。

寻迹是一个面向年轻人和教育工作者的非遗文化教育平台。目前已收录 1557 项国家级非遗代表性项目，覆盖全国 34 个省级行政区，形成从「看图猜地」到「亲手做扇」再到「提问求知」的完整文化探索闭环。

---

## 特性

- **地图闯关答题** — 在中国地图上点击标注非遗项目所在位置，Haversine 球面距离计算 + 分段评分，34 个省份关卡 + 专属文化印章
- **漆扇工坊** — Canvas 2D 流体模拟水拓漆扇，四种漆液效果（漂浮/漩涡/大理石/羽毛），Three.js 3D 成品预览
- **油纸伞工坊** — 2D 绘制 + 3D 预览的混合方案，宣纸质感配色与传统中式美学
- **AI 非遗问答** — 先在 1557 项非遗数据库中检索相关项目作为上下文，再交给 LLM 组织回答，支持 SSE 流式响应和 Markdown 渲染
- **二十四节气专题** — 每个节气独立的全屏 Canvas 粒子动效，物候三候、习俗标签云、节气诗词与趣味问答
- **非遗社区** — 三栏布局，帖子支持 Markdown、工坊作品 3D 预览，发帖/评论/点赞/编辑/删除
- **知识图谱** — 手写力导向图物理引擎（库仑斥力 + 胡克弹簧力 + 中心引力），五类节点五种关系
- **徽章成就系统** — 答题、工坊、社区、探索四大类徽章，六边形边框 + 灯箱大图预览
- **太极体验** — Canvas 粒子系统模拟阴阳鱼流转，十二招式展示

---

## 技术栈

| 层级 | 技术 | 说明 |
|------|------|------|
| 前端框架 | Next.js 14 (App Router) | React 18 + TypeScript |
| 样式 | Tailwind CSS 3.4 | 配合 `@tailwindcss/typography` 处理 Markdown 排版 |
| 三维渲染 | Three.js | 漆扇与油纸伞工坊的 3D 成品预览 |
| 二维动画 | Canvas 2D API | 流体模拟、粒子系统、力导向图引擎，全部手写实现 |
| 地图 | Leaflet | 中国地图点击标注与坐标计算 |
| 状态管理 | Zustand | 全局状态，React Context 管理认证 |
| Markdown | react-markdown + remark-gfm | AI 问答回答和社区帖子内容渲染 |
| 数据库 | SQLite (better-sqlite3) | WAL 模式，同步 API，适合 SSR 场景 |
| 认证 | jose (JWT) + bcryptjs | httpOnly Cookie，HS256 签名 |
| 请求校验 | Zod | 统一的 Schema 验证 |
| 部署 | PM2 + Nginx | 生产环境进程管理与反向代理 |

---

## 快速开始

### 环境要求

- Node.js >= 20
- npm >= 10

### 安装

```bash
git clone https://github.com/Aaron-gx/xunji-heritage-trail.git
cd xunji-heritage-trail
npm install
```

### 配置环境变量

```bash
cp .env.example .env
# 编辑 .env，至少设置 DATABASE_URL 和 SESSION_SECRET
```

### 初始化数据库

```bash
npm run db:init
```

### 启动开发服务器

```bash
npm run dev
```

访问 [http://localhost:3000](http://localhost:3000) 即可使用。

默认管理员账号：`admin` / `admin123`

### 构建生产版本

```bash
npm run build
npm start
```

---

## 项目结构

```
xunji-heritage-trail/
├── src/
│   ├── app/                    # Next.js App Router 页面和 API
│   │   ├── api/                # 后端 Route Handlers
│   │   ├── admin/              # 管理后台
│   │   ├── community/          # 非遗社区
│   │   ├── qishan/             # 漆扇工坊
│   │   ├── umbrella/           # 油纸伞工坊
│   │   ├── ai-chat/            # AI 问答
│   │   ├── solar-terms/        # 二十四节气
│   │   ├── heritage/graph/     # 知识图谱
│   │   ├── map/                # 地图闯关
│   │   └── ...
│   ├── components/              # React 组件
│   │   ├── qishan/             # 漆扇流体模拟与 3D 预览
│   │   ├── solar-terms/        # 节气粒子动画与交互
│   │   └── ...
│   └── lib/                    # 工具库
│       ├── db/                 # SQLite 数据库访问
│       ├── api/                # 响应格式与请求校验
│       ├── data/               # 非遗项目数据与知识图谱
│       ├── geo/                # 地理坐标与距离计算
│       └── ...
├── prisma/                     # SQLite 数据库文件
├── data/                       # 非遗项目数据 (JSON)
├── deploy/                     # 部署脚本 (PM2 + Nginx)
├── docs/                       # 项目文档
└── public/                     # 静态资源
```

---

## 部署

项目使用 PM2 + Nginx 方案部署到 Linux 服务器，部署脚本已内置国内 npm 镜像。

```bash
# 服务器上执行
SKIP_BUILD=1 sudo -E bash deploy/deploy.sh
```

详细部署步骤请参考 [部署命令](./docs/部署命令.md)。

---

## 文档

- [项目介绍](./docs/项目介绍.md) — 完整的项目背景、功能详解与技术架构
- [技术实现详解](./docs/技术实现详解.md) — 每个页面的实现过程、关键技术点与思路
- [部署命令](./docs/部署命令.md) — 服务器部署与故障排查指南

---

## 数据来源

非遗项目数据来自 [中国非物质文化遗产网](https://www.ihchina.cn) 的国家级非遗代表性项目名录，通过脚本同步到本地 JSON 并构建地理编码。

---

## 许可证

[MIT](./LICENSE)

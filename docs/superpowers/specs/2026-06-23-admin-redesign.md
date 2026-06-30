# 管理后台重构 设计规格

> **面向 AI 代理的工作者：** 此规格覆盖子项目 A（管理后台重构），是 4 个子项目中的第 1 个。后续子项目：B（AI问答专属页面）、C（互动探索增强）、D（社区论坛系统）。

**目标：** 将现有单一的用户管理页面重构为专业的管理后台，包含仪表盘、用户管理、AI模型配置、系统设置四个模块，支持在 UI 中配置 AI API 参数。

**架构：** Next.js App Router 嵌套路由，`src/app/admin/layout.tsx` 提供共享侧边栏布局和服务端鉴权守卫。配置数据存储在 SQLite `settings` 表（key-value 结构），运行时可修改。

**技术栈：** Next.js 14 App Router、better-sqlite3、Tailwind CSS、bcryptjs（鉴权）

---

## 1. 路由结构与共享布局

### 1.1 文件结构

```
src/app/admin/
├── layout.tsx          ← 新建：侧边栏 + admin 鉴权守卫
├── page.tsx            ← 新建：仪表盘
├── users/page.tsx      ← 重构：从现有 src/app/admin/users/page.tsx 迁移
├── ai-config/page.tsx  ← 新建：AI 模型配置
└── settings/page.tsx   ← 新建：系统设置
```

### 1.2 layout.tsx 设计

- **服务端组件**，使用 `getCurrentUser()` 检查登录状态和 `role === "admin"`
- 非 admin 用户重定向到 `/login`
- 左侧固定侧边栏（`w-60`），包含 4 个导航项：
  - 仪表盘 `/admin`（图标：📊）
  - 用户管理 `/admin/users`（图标：👥）
  - AI 配置 `/admin/ai-config`（图标：🤖）
  - 系统设置 `/admin/settings`（图标：⚙️）
- 当前激活项高亮：侧边栏拆为独立客户端组件 `src/components/admin/AdminSidebar.tsx`，使用 `usePathname()` 判断当前路由
- 右侧内容区渲染 `children`
- 顶部不显示全局 Navbar（管理后台独立布局），但显示"返回前台"链接

### 1.3 导航栏变更

- `src/components/layout/navbar.tsx` 中"管理"链接从 `/admin/users` 改为 `/admin`

---

## 2. 仪表盘页面

### 2.1 展示内容

| 指标 | 数据来源 | 展示形式 |
|------|---------|---------|
| 注册用户数 | `SELECT COUNT(*) FROM users` | 数字卡片 |
| 今日答题数 | `SELECT COUNT(*) FROM answers WHERE date(created_at)=date('now')` | 数字卡片 |
| 非遗项目数 | `data/ihchina/projects.json` 长度 | 数字卡片 |
| 题目总数 | `SELECT COUNT(*) FROM questions` | 数字卡片 |
| 工坊作品数 | `SELECT COUNT(*) FROM workshop_works` | 数字卡片 |
| AI 配置状态 | `settings` 表 `ai_api_url` 是否非空 | 状态标签（已配置/未配置） |

### 2.2 布局

- 2 行 3 列网格，每个卡片含图标、标题、数值
- 服务端组件，直接查询数据库，无需额外 API
- 底部显示"网站公告"快捷编辑入口（链接到 `/admin/settings`）

---

## 3. AI 模型配置页面

### 3.1 配置表单

| 字段 | settings key | 类型 | 说明 |
|------|-------------|------|------|
| API 地址 | `ai_api_url` | 文本输入 | placeholder: `https://api.openai.com/v1/chat/completions` |
| API 密钥 | `ai_api_key` | 密码输入 | 显示"已配置/未配置"状态，不回显明文 |
| 模型名称 | `ai_api_model` | 文本输入 | placeholder: `gpt-4o-mini` |
| 系统提示词 | `ai_system_prompt` | 多行文本域 | 预填默认提示词，管理员可自定义 AI 角色和回答风格 |

### 3.2 连接测试

- "测试连接"按钮，后端代理发送简单问题（"你好"）到配置的 API
- 显示响应结果（前 200 字）或错误信息
- 测试期间按钮禁用 + loading 状态

### 3.3 安全考虑

- API Key 在前端只显示 `••••••••` + "已配置"标签，不回显明文
- 保存时如果 Key 字段为空且不修改，保留原值
- 所有 AI API 调用通过后端代理，前端不直接接触 Key

### 3.4 默认系统提示词

```
你是"寻迹"非遗文化平台的 AI 问答助手。你的职责是回答关于中国非物质文化遗产的问题。
请基于提供的非遗项目数据回答用户问题，保持准确、简洁、友好。
如果不确定，请诚实告知，不要编造信息。
```

---

## 4. 用户管理页面重构

### 4.1 变更内容

- 从 `src/app/admin/users/page.tsx` 迁移到新布局内
- 去掉外层 Navbar（由 `layout.tsx` 提供侧边栏）
- 保留所有现有功能：用户列表、编辑显示名称、重置密码、创建用户、删除用户
- **注册开关从本页面移除**，迁移到"系统设置"页面
- 表格样式优化：更紧凑的行间距、角色标签用颜色区分（admin 红色、teacher 蓝色、student 绿色）

### 4.2 API

- 现有 `src/app/api/admin/users/route.ts` 保留不变（GET/POST/PATCH/DELETE）

---

## 5. 系统设置页面

### 5.1 配置项

| 配置项 | settings key | 类型 | 说明 |
|--------|-------------|------|------|
| 注册开关 | `registration_enabled` | iOS 开关 | 控制用户注册功能（从用户管理页面迁移） |
| 网站公告 | `site_announcement` | 多行文本域 | 显示在首页顶部横幅，为空则不显示 |

### 5.2 公告显示

- 首页 `src/app/page.tsx` 顶部检查 `site_announcement` 是否非空
- 非空时显示横幅（琥珀色背景、可关闭），空则不显示
- 公告通过现有公开端点 `GET /api/settings` 获取（该端点需扩展返回 `site_announcement` 字段，无需鉴权）
- 公告横幅为客户端组件，首屏加载时 fetch 公告内容

### 5.3 API

- `GET /api/admin/settings`：返回 `{ registration_enabled, site_announcement }`
- `PUT /api/admin/settings`：更新设置，仅 admin 可访问
- 现有 `/api/settings` 路由保留兼容（GET 注册开关），内部逻辑不变

---

## 6. API 路由总览

| 路由 | 方法 | 说明 | 鉴权 |
|------|------|------|------|
| `/api/admin/ai-config` | GET | 获取 AI 配置（Key 不回显明文） | admin |
| `/api/admin/ai-config` | PUT | 保存 AI 配置 | admin |
| `/api/admin/ai-config/test` | POST | 测试 AI 连接 | admin |
| `/api/admin/settings` | GET | 获取系统设置 | admin |
| `/api/admin/settings` | PUT | 更新系统设置 | admin |
| `/api/admin/users` | GET/POST/PATCH/DELETE | 用户管理（现有，不变） | admin |

---

## 7. 数据库变更

### 7.1 settings 表新增 key

| key | 默认值 | 说明 |
|-----|--------|------|
| `ai_api_url` | `""` | AI API 地址 |
| `ai_api_key` | `""` | AI API 密钥 |
| `ai_api_model` | `""` | AI 模型名称 |
| `ai_system_prompt` | 默认提示词 | 系统提示词 |
| `site_announcement` | `""` | 网站公告 |

### 7.2 迁移策略

- 复用现有 `settings` 表的 key-value 结构
- 在 `runLightweightMigrations()` 中添加 `INSERT OR IGNORE` 写入默认值
- 不新建表，不修改表结构

---

## 8. AI 问答 API 改造

### 8.1 从环境变量改为数据库读取

- `src/app/api/heritage/ask/route.ts` 中 AI 配置从 `process.env` 改为从 `settings` 表读取
- 读取顺序：`settings` 表 → `process.env`（兼容旧配置）→ 未配置时返回错误提示
- **本阶段保留关键词匹配 fallback 模式**，子项目 B 会移除它并创建专属 AI 问答页面

### 8.2 系统提示词注入

- 从 `settings` 表读取 `ai_system_prompt`，注入到 LLM 请求的 `system` 消息
- 同时注入非遗项目检索结果作为上下文（保留现有检索逻辑）

---

## 9. 文件变更清单

### 新建文件

| 文件 | 职责 |
|------|------|
| `src/app/admin/layout.tsx` | 管理后台共享布局（服务端鉴权 + 侧边栏容器） |
| `src/components/admin/AdminSidebar.tsx` | 客户端侧边栏组件（usePathname 高亮） |
| `src/app/admin/page.tsx` | 仪表盘页面 |
| `src/app/admin/ai-config/page.tsx` | AI 模型配置页面 |
| `src/app/admin/settings/page.tsx` | 系统设置页面 |
| `src/app/api/admin/ai-config/route.ts` | AI 配置 GET/PUT API |
| `src/app/api/admin/ai-config/test/route.ts` | AI 连接测试 API |
| `src/app/api/admin/settings/route.ts` | 系统设置 GET/PUT API |
| `src/lib/admin-settings.ts` | 封装 settings 表读写辅助函数 |

### 修改文件

| 文件 | 变更内容 |
|------|---------|
| `src/app/admin/users/page.tsx` | 移除外层 Navbar、移除注册开关、样式优化 |
| `src/components/layout/navbar.tsx` | "管理"链接改为 `/admin` |
| `src/lib/db/sqlite.ts` | `runLightweightMigrations()` 添加新 settings key |
| `src/app/api/heritage/ask/route.ts` | AI 配置从 env 改为 settings 表读取 |
| `src/app/api/settings/route.ts` | 扩展返回 `site_announcement` 字段 |
| `src/app/page.tsx` | 首页添加公告横幅 |

---

## 10. 不包含的内容（YAGNI）

- 不做操作日志/审计日志
- 不做角色权限细分（仅 admin 可访问管理后台）
- 不做 AI 配置的导入/导出
- 不做多模型切换（仅支持一个模型配置）
- 不做邮件通知
- 不做数据备份/恢复 UI

# 管理后台重构 实现计划

> **面向 AI 代理的工作者：** 必需子技能：使用 superpowers:subagent-driven-development（推荐）或 superpowers:executing-plans 逐任务实现此计划。步骤使用复选框（`- [ ]`）语法来跟踪进度。

**目标：** 将现有单一用户管理页面重构为专业管理后台，包含仪表盘、用户管理、AI模型配置、系统设置四个模块，支持在UI中配置AI API参数。

**架构：** Next.js App Router 嵌套路由，`src/app/admin/layout.tsx` 提供共享侧边栏布局和服务端鉴权守卫。配置数据存储在 SQLite `settings` 表（key-value结构），运行时可修改。AI问答API从环境变量改为从数据库读取配置。

**技术栈：** Next.js 14 App Router、better-sqlite3、Tailwind CSS、bcryptjs、Zod

---

## 文件结构

### 新建文件

| 文件 | 职责 |
|------|------|
| `src/lib/admin-settings.ts` | 封装 AI 配置和系统设置的读写辅助函数 |
| `src/components/admin/AdminSidebar.tsx` | 客户端侧边栏组件（usePathname 高亮当前路由） |
| `src/app/admin/layout.tsx` | 管理后台共享布局（服务端鉴权 + 侧边栏容器） |
| `src/app/admin/page.tsx` | 仪表盘页面（数据概览） |
| `src/app/admin/ai-config/page.tsx` | AI 模型配置页面 |
| `src/app/admin/settings/page.tsx` | 系统设置页面（注册开关 + 网站公告） |
| `src/app/api/admin/ai-config/route.ts` | AI 配置 GET/PUT API |
| `src/app/api/admin/ai-config/test/route.ts` | AI 连接测试 API |
| `src/app/api/admin/settings/route.ts` | 系统设置 GET/PUT API |
| `src/components/home/AnnouncementBanner.tsx` | 首页公告横幅客户端组件 |

### 修改文件

| 文件 | 变更内容 |
|------|---------|
| `src/lib/db/sqlite.ts` | `runLightweightMigrations()` 添加新 settings 默认值 |
| `src/lib/api/schemas.ts` | 添加 AI 配置和系统设置的 Zod schema |
| `src/app/admin/users/page.tsx` | 移除 Navbar import、移除注册开关、样式优化 |
| `src/components/layout/navbar.tsx` | "管理"链接从 `/admin/users` 改为 `/admin` |
| `src/app/api/heritage/ask/route.ts` | AI 配置从 `process.env` 改为从 settings 表读取 |
| `src/app/api/settings/route.ts` | GET 扩展返回 `site_announcement` |
| `src/app/page.tsx` | 首页添加公告横幅 |

---

## 任务 1：数据库迁移 — 新增 settings 默认值

**文件：**
- 修改：`src/lib/db/sqlite.ts:408-411`

- [ ] **步骤 1：添加新 settings key 的默认值**

在 `runLightweightMigrations` 函数末尾，现有 `registration_enabled` 初始化之后，添加 AI 配置和公告的默认值：

```typescript
  // 初始化系统设置：默认开启注册（独立于 seedIfNeeded，确保每次启动都执行）
  db.prepare(
    "INSERT OR IGNORE INTO settings (key, value) VALUES ('registration_enabled', 'true')"
  ).run();

  // AI 模型配置默认值（空字符串表示未配置）
  db.prepare(
    "INSERT OR IGNORE INTO settings (key, value) VALUES ('ai_api_url', '')"
  ).run();
  db.prepare(
    "INSERT OR IGNORE INTO settings (key, value) VALUES ('ai_api_key', '')"
  ).run();
  db.prepare(
    "INSERT OR IGNORE INTO settings (key, value) VALUES ('ai_api_model', '')"
  ).run();
  db.prepare(
    "INSERT OR IGNORE INTO settings (key, value) VALUES ('ai_system_prompt', ?)"
  ).run(
    "你是\"寻迹\"非遗文化平台的 AI 问答助手。你的职责是回答关于中国非物质文化遗产的问题。\n请基于提供的非遗项目数据回答用户问题，保持准确、简洁、友好。\n如果不确定，请诚实告知，不要编造信息。"
  );
  db.prepare(
    "INSERT OR IGNORE INTO settings (key, value) VALUES ('site_announcement', '')"
  ).run();
```

- [ ] **步骤 2：验证编译通过**

运行：`npx tsc --noEmit`
预期：无错误

- [ ] **步骤 3：Commit**

```bash
git add src/lib/db/sqlite.ts
git commit -m "feat(admin): add AI config and announcement default settings"
```

---

## 任务 2：AI 配置辅助函数

**文件：**
- 创建：`src/lib/admin-settings.ts`

- [ ] **步骤 1：创建辅助函数文件**

```typescript
/**
 * 管理后台设置辅助模块
 *
 * 封装 AI 配置和系统设置的读写函数：
 * - AI 配置：API URL、Key、Model、系统提示词
 * - 系统设置：注册开关、网站公告
 *
 * 所有函数基于 settings 表的 key-value 结构。
 */

import { getSetting, setSetting } from "@/lib/settings";

/** AI 配置类型 */
export type AIConfig = {
  apiUrl: string;
  apiKey: string;
  apiModel: string;
  systemPrompt: string;
};

/** 系统设置类型 */
export type SystemSettings = {
  registrationEnabled: boolean;
  siteAnnouncement: string;
};

/** 默认系统提示词 */
export const DEFAULT_SYSTEM_PROMPT =
  "你是\"寻迹\"非遗文化平台的 AI 问答助手。你的职责是回答关于中国非物质文化遗产的问题。\n请基于提供的非遗项目数据回答用户问题，保持准确、简洁、友好。\n如果不确定，请诚实告知，不要编造信息。";

/**
 * 读取 AI 配置
 * @returns AI 配置对象，未配置时各字段为空字符串
 */
export function getAIConfig(): AIConfig {
  return {
    apiUrl: getSetting("ai_api_url", ""),
    apiKey: getSetting("ai_api_key", ""),
    apiModel: getSetting("ai_api_model", ""),
    systemPrompt: getSetting("ai_system_prompt", DEFAULT_SYSTEM_PROMPT),
  };
}

/**
 * 读取 AI 配置（用于前端展示，Key 不回显明文）
 * @returns AI 配置对象，apiKey 字段替换为 isSet 布尔值
 */
export function getAIConfigForDisplay() {
  const config = getAIConfig();
  return {
    apiUrl: config.apiUrl,
    apiKeyIsSet: config.apiKey !== "",
    apiModel: config.apiModel,
    systemPrompt: config.systemPrompt,
  };
}

/**
 * 保存 AI 配置
 * apiKey 为空字符串时不更新（保留原值）
 * @param config - AI 配置对象
 */
export function saveAIConfig(config: {
  apiUrl: string;
  apiKey?: string;
  apiModel: string;
  systemPrompt: string;
}): void {
  setSetting("ai_api_url", config.apiUrl);
  // 仅当提供了非空 Key 时才更新
  if (config.apiKey && config.apiKey.length > 0) {
    setSetting("ai_api_key", config.apiKey);
  }
  setSetting("ai_api_model", config.apiModel);
  setSetting("ai_system_prompt", config.systemPrompt);
}

/**
 * 检查 AI 是否已配置
 * @returns true 表示 API URL、Key、Model 均非空
 */
export function isAIConfigured(): boolean {
  const config = getAIConfig();
  return !!(config.apiUrl && config.apiKey && config.apiModel);
}

/**
 * 读取系统设置
 * @returns 系统设置对象
 */
export function getSystemSettings(): SystemSettings {
  return {
    registrationEnabled: getSetting("registration_enabled", "true") === "true",
    siteAnnouncement: getSetting("site_announcement", ""),
  };
}

/**
 * 保存系统设置
 * @param settings - 系统设置对象
 */
export function saveSystemSettings(settings: SystemSettings): void {
  setSetting("registration_enabled", settings.registrationEnabled ? "true" : "false");
  setSetting("site_announcement", settings.siteAnnouncement);
}
```

- [ ] **步骤 2：验证编译通过**

运行：`npx tsc --noEmit`
预期：无错误

- [ ] **步骤 3：Commit**

```bash
git add src/lib/admin-settings.ts
git commit -m "feat(admin): add admin settings helper functions"
```

---

## 任务 3：Zod Schema 扩展

**文件：**
- 修改：`src/lib/api/schemas.ts`（在文件末尾追加）

- [ ] **步骤 1：添加 AI 配置和系统设置的 Schema**

在 `src/lib/api/schemas.ts` 文件末尾追加：

```typescript
// ── AI 配置验证 Schema ──────────────────────────────────────
/**
 * 保存 AI 配置验证
 * - apiUrl: 非空 URL
 * - apiKey: 可选，为空时不更新
 * - apiModel: 非空模型名
 * - systemPrompt: 非空系统提示词
 */
export const saveAIConfigSchema = z.object({
  apiUrl: z.string().trim().min(1, "API 地址不能为空"),
  apiKey: z.string().optional(),
  apiModel: z.string().trim().min(1, "模型名称不能为空"),
  systemPrompt: z.string().trim().min(1, "系统提示词不能为空"),
});

// ── AI 连接测试验证 Schema ──────────────────────────────────
/**
 * AI 连接测试验证
 * - testQuestion: 测试问题，默认"你好"
 */
export const testAIConfigSchema = z.object({
  testQuestion: z.string().trim().min(1, "测试问题不能为空").max(100, "测试问题不能超过 100 字").optional().default("你好"),
});

// ── 系统设置更新验证 Schema ─────────────────────────────────
/**
 * 更新系统设置验证（扩展版，包含公告）
 */
export const updateSystemSettingsSchema = z.object({
  registrationEnabled: z.boolean(),
  siteAnnouncement: z.string().max(500, "公告内容不能超过 500 字").optional().default(""),
});
```

- [ ] **步骤 2：验证编译通过**

运行：`npx tsc --noEmit`
预期：无错误

- [ ] **步骤 3：Commit**

```bash
git add src/lib/api/schemas.ts
git commit -m "feat(admin): add Zod schemas for AI config and system settings"
```

---

## 任务 4：AI 配置 API

**文件：**
- 创建：`src/app/api/admin/ai-config/route.ts`
- 创建：`src/app/api/admin/ai-config/test/route.ts`

- [ ] **步骤 1：创建 AI 配置 GET/PUT API**

创建 `src/app/api/admin/ai-config/route.ts`：

```typescript
/**
 * AI 模型配置 API
 *
 * - GET：获取 AI 配置（API Key 不回显明文，仅返回 isSet 状态）
 * - PUT：保存 AI 配置（仅管理员）
 */

import { fail, ok } from "@/lib/api/response";
import { getCurrentUser } from "@/lib/auth";
import { getAIConfigForDisplay, saveAIConfig } from "@/lib/admin-settings";
import { saveAIConfigSchema } from "@/lib/api/schemas";

export const dynamic = "force-dynamic";

/** 管理员权限校验 */
function requireAdmin() {
  const user = getCurrentUser();
  if (!user) return { error: fail(401, "UNAUTHORIZED", "请先登录") };
  if (user.role !== "admin") return { error: fail(403, "FORBIDDEN", "只有管理员可以操作") };
  return { user };
}

/** GET - 获取 AI 配置（Key 不回显明文） */
export async function GET() {
  const auth = requireAdmin();
  if (auth.error) return auth.error;

  const config = getAIConfigForDisplay();
  return ok({ config });
}

/** PUT - 保存 AI 配置 */
export async function PUT(request: Request) {
  const auth = requireAdmin();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = saveAIConfigSchema.safeParse(body);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    return fail(400, "VALIDATION_ERROR", firstError.message, String(firstError.path[0]));
  }

  saveAIConfig({
    apiUrl: parsed.data.apiUrl,
    apiKey: parsed.data.apiKey,
    apiModel: parsed.data.apiModel,
    systemPrompt: parsed.data.systemPrompt,
  });

  return ok({ saved: true });
}
```

- [ ] **步骤 2：创建 AI 连接测试 API**

创建 `src/app/api/admin/ai-config/test/route.ts`：

```typescript
/**
 * AI 连接测试 API
 *
 * 使用当前保存的 AI 配置发送一个测试请求，验证连接是否正常。
 * 仅管理员可访问。
 */

import { fail, ok } from "@/lib/api/response";
import { getCurrentUser } from "@/lib/auth";
import { getAIConfig } from "@/lib/admin-settings";
import { testAIConfigSchema } from "@/lib/api/schemas";

export const dynamic = "force-dynamic";

/** 管理员权限校验 */
function requireAdmin() {
  const user = getCurrentUser();
  if (!user) return { error: fail(401, "UNAUTHORIZED", "请先登录") };
  if (user.role !== "admin") return { error: fail(403, "FORBIDDEN", "只有管理员可以操作") };
  return { user };
}

/** POST - 测试 AI 连接 */
export async function POST(request: Request) {
  const auth = requireAdmin();
  if (auth.error) return auth.error;

  const config = getAIConfig();
  if (!config.apiUrl || !config.apiKey || !config.apiModel) {
    return fail(400, "NOT_CONFIGURED", "请先完成 AI 配置后再测试");
  }

  const body = await request.json().catch(() => ({}));
  const parsed = testAIConfigSchema.safeParse(body);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    return fail(400, "VALIDATION_ERROR", firstError.message, String(firstError.path[0]));
  }

  const testQuestion = parsed.data.testQuestion;

  try {
    // 构建 API URL：如果配置的 URL 已包含 /chat/completions 则直接使用，否则拼接
    const apiUrl = config.apiUrl.endsWith("/chat/completions")
      ? config.apiUrl
      : `${config.apiUrl.replace(/\/$/, "")}/chat/completions`;

    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.apiModel,
        messages: [
          { role: "system", content: "你是一个测试助手，请简短回答。" },
          { role: "user", content: testQuestion },
        ],
        max_tokens: 100,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      return fail(response.status, "AI_API_ERROR", `AI API 返回错误 ${response.status}：${errorText.slice(0, 200)}`);
    }

    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content || "(空回复)";

    return ok({
      success: true,
      reply: reply.slice(0, 200),
      model: config.apiModel,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return fail(500, "AI_CONNECTION_FAILED", `连接失败：${message}`);
  }
}
```

- [ ] **步骤 3：验证编译通过**

运行：`npx tsc --noEmit`
预期：无错误

- [ ] **步骤 4：Commit**

```bash
git add src/app/api/admin/ai-config/
git commit -m "feat(admin): add AI config GET/PUT and connection test API"
```

---

## 任务 5：系统设置 API

**文件：**
- 创建：`src/app/api/admin/settings/route.ts`

- [ ] **步骤 1：创建系统设置 GET/PUT API**

创建 `src/app/api/admin/settings/route.ts`：

```typescript
/**
 * 管理后台系统设置 API
 *
 * - GET：获取系统设置（注册开关 + 网站公告），仅管理员
 * - PUT：更新系统设置，仅管理员
 *
 * 注意：公开的注册开关查询仍使用 /api/settings（无需鉴权）
 */

import { fail, ok } from "@/lib/api/response";
import { getCurrentUser } from "@/lib/auth";
import { getSystemSettings, saveSystemSettings } from "@/lib/admin-settings";
import { updateSystemSettingsSchema } from "@/lib/api/schemas";

export const dynamic = "force-dynamic";

/** 管理员权限校验 */
function requireAdmin() {
  const user = getCurrentUser();
  if (!user) return { error: fail(401, "UNAUTHORIZED", "请先登录") };
  if (user.role !== "admin") return { error: fail(403, "FORBIDDEN", "只有管理员可以操作") };
  return { user };
}

/** GET - 获取系统设置 */
export async function GET() {
  const auth = requireAdmin();
  if (auth.error) return auth.error;

  const settings = getSystemSettings();
  return ok({ settings });
}

/** PUT - 更新系统设置 */
export async function PUT(request: Request) {
  const auth = requireAdmin();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = updateSystemSettingsSchema.safeParse(body);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    return fail(400, "VALIDATION_ERROR", firstError.message, String(firstError.path[0]));
  }

  saveSystemSettings({
    registrationEnabled: parsed.data.registrationEnabled,
    siteAnnouncement: parsed.data.siteAnnouncement ?? "",
  });

  return ok({ saved: true });
}
```

- [ ] **步骤 2：扩展公开 /api/settings 返回公告**

修改 `src/app/api/settings/route.ts` 的 GET 方法，在返回中添加 `siteAnnouncement`：

```typescript
import { fail, ok } from "@/lib/api/response";
import { getCurrentUser } from "@/lib/auth";
import { isRegistrationEnabled, setRegistrationEnabled } from "@/lib/settings";
import { getSetting } from "@/lib/settings";
import { updateSettingsSchema } from "@/lib/api/schemas";

export const dynamic = "force-dynamic";

/**
 * GET - 获取公开的系统设置
 * 返回注册开关状态和网站公告（不暴露敏感配置）
 */
export async function GET() {
  return ok({
    registrationEnabled: isRegistrationEnabled(),
    siteAnnouncement: getSetting("site_announcement", ""),
  });
}

/**
 * PATCH - 修改系统设置（仅管理员）
 * 保留旧接口兼容性，仅处理注册开关
 */
export async function PATCH(request: Request) {
  const user = getCurrentUser();
  if (!user) return fail(401, "UNAUTHORIZED", "请先登录");
  if (user.role !== "admin") return fail(403, "FORBIDDEN", "只有管理员可以修改设置");

  const body = await request.json().catch(() => null);
  const parsed = updateSettingsSchema.safeParse(body);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    return fail(400, "VALIDATION_ERROR", firstError.message, String(firstError.path[0]));
  }

  setRegistrationEnabled(parsed.data.registrationEnabled);

  return ok({
    registrationEnabled: parsed.data.registrationEnabled,
  });
}
```

- [ ] **步骤 3：验证编译通过**

运行：`npx tsc --noEmit`
预期：无错误

- [ ] **步骤 4：Commit**

```bash
git add src/app/api/admin/settings/route.ts src/app/api/settings/route.ts
git commit -m "feat(admin): add system settings API and extend public settings with announcement"
```

---

## 任务 6：侧边栏组件

**文件：**
- 创建：`src/components/admin/AdminSidebar.tsx`

- [ ] **步骤 1：创建侧边栏客户端组件**

```tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** 侧边栏导航项配置 */
const navItems = [
  { href: "/admin", label: "仪表盘", icon: "📊" },
  { href: "/admin/users", label: "用户管理", icon: "👥" },
  { href: "/admin/ai-config", label: "AI 配置", icon: "🤖" },
  { href: "/admin/settings", label: "系统设置", icon: "⚙️" },
];

/**
 * 管理后台侧边栏组件
 * 使用 usePathname 判断当前路由，高亮激活项
 */
export default function AdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex w-60 flex-shrink-0 flex-col border-r border-[rgba(24,18,14,0.08)] bg-[#FAF7F2]">
      {/* Logo 区域 */}
      <div className="flex h-16 items-center gap-2 border-b border-[rgba(24,18,14,0.08)] px-6">
        <span className="text-xl">🏛️</span>
        <span className="text-lg font-bold text-[#18120E]">寻迹管理</span>
      </div>

      {/* 导航菜单 */}
      <nav className="flex-1 py-4">
        {navItems.map((item) => {
          const isActive =
            item.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch
              className={`flex items-center gap-3 px-6 py-3 text-sm transition-colors ${
                isActive
                  ? "bg-[rgba(192,123,26,0.1)] font-medium text-[#C07B1A]"
                  : "text-[#7A6E64] hover:bg-[rgba(24,18,14,0.04)] hover:text-[#18120E]"
              }`}
            >
              <span className="text-base">{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* 返回前台链接 */}
      <div className="border-t border-[rgba(24,18,14,0.08)] p-4">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[#7A6E64] transition-colors hover:bg-[rgba(24,18,14,0.04)] hover:text-[#18120E]"
        >
          <span>←</span>
          <span>返回前台</span>
        </Link>
      </div>
    </aside>
  );
}
```

- [ ] **步骤 2：验证编译通过**

运行：`npx tsc --noEmit`
预期：无错误

- [ ] **步骤 3：Commit**

```bash
git add src/components/admin/AdminSidebar.tsx
git commit -m "feat(admin): add AdminSidebar client component"
```

---

## 任务 7：管理后台布局

**文件：**
- 创建：`src/app/admin/layout.tsx`

- [ ] **步骤 1：创建管理后台共享布局**

```tsx
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import AdminSidebar from "@/components/admin/AdminSidebar";

/**
 * 管理后台共享布局
 *
 * 职责：
 * 1. 服务端鉴权：检查用户是否登录且角色为 admin
 * 2. 提供侧边栏 + 内容区的两栏布局
 * 3. 非 admin 用户重定向到登录页
 */
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role !== "admin") {
    redirect("/");
  }

  return (
    <div className="flex min-h-screen bg-[#F9F5EF]">
      <AdminSidebar />
      <main className="flex-1 overflow-auto">
        {children}
      </main>
    </div>
  );
}
```

- [ ] **步骤 2：验证编译通过**

运行：`npx tsc --noEmit`
预期：无错误

- [ ] **步骤 3：Commit**

```bash
git add src/app/admin/layout.tsx
git commit -m "feat(admin): add admin layout with auth guard and sidebar"
```

---

## 任务 8：仪表盘页面

**文件：**
- 创建：`src/app/admin/page.tsx`

- [ ] **步骤 1：创建仪表盘页面**

```tsx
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
```

- [ ] **步骤 2：验证编译通过**

运行：`npx tsc --noEmit`
预期：无错误

- [ ] **步骤 3：Commit**

```bash
git add src/app/admin/page.tsx
git commit -m "feat(admin): add dashboard page with stats overview"
```

---

## 任务 9：AI 配置页面

**文件：**
- 创建：`src/app/admin/ai-config/page.tsx`

- [ ] **步骤 1：创建 AI 配置页面**

```tsx
"use client";

import { useEffect, useState } from "react";

/** AI 配置数据结构（前端展示用） */
type AIConfigDisplay = {
  apiUrl: string;
  apiKeyIsSet: boolean;
  apiModel: string;
  systemPrompt: string;
};

/**
 * AI 模型配置页面
 *
 * 功能：
 * 1. 显示当前 AI 配置（API Key 不回显明文）
 * 2. 编辑 API 地址、密钥、模型名称、系统提示词
 * 3. 测试 AI 连接
 */
export default function AIConfigPage() {
  const [config, setConfig] = useState<AIConfigDisplay | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // 表单字段
  const [apiUrl, setApiUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [apiModel, setApiModel] = useState("");
  const [systemPrompt, setSystemPrompt] = useState("");

  // 是否编辑 Key（Key 已配置时默认不编辑）
  const [editKey, setEditKey] = useState(false);

  // 测试结果
  const [testResult, setTestResult] = useState<string | null>(null);

  useEffect(() => {
    fetchConfig();
  }, []);

  async function fetchConfig() {
    try {
      const res = await fetch("/api/admin/ai-config");
      const data = await res.json();
      if (data.code === 200) {
        const c = data.data.config;
        setConfig(c);
        setApiUrl(c.apiUrl);
        setApiModel(c.apiModel);
        setSystemPrompt(c.systemPrompt);
        setEditKey(!c.apiKeyIsSet);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    setMessage(null);
    try {
      const body: { apiUrl: string; apiKey?: string; apiModel: string; systemPrompt: string } = {
        apiUrl,
        apiModel,
        systemPrompt,
      };
      // 仅在编辑 Key 模式下且输入了值时才发送 Key
      if (editKey && apiKey) {
        body.apiKey = apiKey;
      }

      const res = await fetch("/api/admin/ai-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.code === 200) {
        setMessage({ type: "success", text: "配置已保存" });
        setApiKey("");
        await fetchConfig();
      } else {
        setMessage({ type: "error", text: data.error?.message || "保存失败" });
      }
    } catch {
      setMessage({ type: "error", text: "网络错误，保存失败" });
    } finally {
      setSaving(false);
    }
  }

  async function handleTest() {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/admin/ai-config/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ testQuestion: "你好" }),
      });
      const data = await res.json();
      if (data.code === 200) {
        setTestResult(`✅ 连接成功！模型 ${data.data.model} 回复：${data.data.reply}`);
      } else {
        setTestResult(`❌ 连接失败：${data.error?.message || "未知错误"}`);
      }
    } catch {
      setTestResult("❌ 网络错误，测试失败");
    } finally {
      setTesting(false);
    }
  }

  if (loading) {
    return (
      <div className="p-8">
        <p className="text-sm text-[#7A6E64]">加载中...</p>
      </div>
    );
  }

  return (
    <div className="p-8">
      <h1 className="mb-2 text-2xl font-bold text-[#18120E]">AI 模型配置</h1>
      <p className="mb-8 text-sm text-[#7A6E64]">配置 OpenAI 兼容格式的 AI API，用于非遗问答助手</p>

      <div className="max-w-2xl space-y-6">
        {/* API 地址 */}
        <div>
          <label className="mb-1 block text-sm font-medium text-[#18120E]">API 地址</label>
          <input
            type="text"
            value={apiUrl}
            onChange={(e) => setApiUrl(e.target.value)}
            placeholder="https://api.openai.com/v1/chat/completions"
            className="w-full rounded-lg border border-[rgba(24,18,14,0.15)] px-4 py-2 text-sm text-[#18120E] outline-none focus:border-[#C07B1A]"
          />
          <p className="mt-1 text-xs text-[#7A6E64]">兼容 OpenAI 格式的 API 地址，包含 /v1/chat/completions 路径</p>
        </div>

        {/* API 密钥 */}
        <div>
          <label className="mb-1 block text-sm font-medium text-[#18120E]">API 密钥</label>
          {config?.apiKeyIsSet && !editKey ? (
            <div className="flex items-center gap-3">
              <span className="flex-1 rounded-lg border border-[rgba(24,18,14,0.15)] bg-[#FAF7F2] px-4 py-2 text-sm text-[#7A6E64]">
                ••••••••••••••••（已配置）
              </span>
              <button
                onClick={() => setEditKey(true)}
                className="rounded-lg border border-[rgba(24,18,14,0.15)] px-3 py-2 text-sm text-[#18120E] hover:bg-[rgba(24,18,14,0.04)]"
              >
                修改
              </button>
            </div>
          ) : (
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="输入 API 密钥"
              className="w-full rounded-lg border border-[rgba(24,18,14,0.15)] px-4 py-2 text-sm text-[#18120E] outline-none focus:border-[#C07B1A]"
            />
          )}
          <p className="mt-1 text-xs text-[#7A6E64]">密钥不会明文显示，保存后仅在后端使用</p>
        </div>

        {/* 模型名称 */}
        <div>
          <label className="mb-1 block text-sm font-medium text-[#18120E]">模型名称</label>
          <input
            type="text"
            value={apiModel}
            onChange={(e) => setApiModel(e.target.value)}
            placeholder="gpt-4o-mini"
            className="w-full rounded-lg border border-[rgba(24,18,14,0.15)] px-4 py-2 text-sm text-[#18120E] outline-none focus:border-[#C07B1A]"
          />
        </div>

        {/* 系统提示词 */}
        <div>
          <label className="mb-1 block text-sm font-medium text-[#18120E]">系统提示词</label>
          <textarea
            value={systemPrompt}
            onChange={(e) => setSystemPrompt(e.target.value)}
            rows={6}
            className="w-full rounded-lg border border-[rgba(24,18,14,0.15)] px-4 py-2 text-sm text-[#18120E] outline-none focus:border-[#C07B1A]"
          />
          <p className="mt-1 text-xs text-[#7A6E64]">定义 AI 的角色和回答风格，非遗项目数据会作为上下文自动注入</p>
        </div>

        {/* 消息提示 */}
        {message && (
          <div
            className={`rounded-lg px-4 py-3 text-sm ${
              message.type === "success"
                ? "bg-[rgba(26,107,90,0.1)] text-[#1A6B5A]"
                : "bg-red-50 text-red-600"
            }`}
          >
            {message.text}
          </div>
        )}

        {/* 操作按钮 */}
        <div className="flex gap-3">
          <button
            onClick={handleSave}
            disabled={saving}
            className="rounded-lg bg-[#C07B1A] px-6 py-2 text-sm font-medium text-white transition-colors hover:bg-[#A66A15] disabled:opacity-50"
          >
            {saving ? "保存中..." : "保存配置"}
          </button>
          <button
            onClick={handleTest}
            disabled={testing || !config?.apiKeyIsSet}
            className="rounded-lg border border-[rgba(24,18,14,0.15)] px-6 py-2 text-sm font-medium text-[#18120E] transition-colors hover:bg-[rgba(24,18,14,0.04)] disabled:opacity-50"
          >
            {testing ? "测试中..." : "测试连接"}
          </button>
        </div>

        {/* 测试结果 */}
        {testResult && (
          <div className="rounded-lg border border-[rgba(24,18,14,0.08)] bg-[#FAF7F2] px-4 py-3 text-sm text-[#18120E]">
            {testResult}
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **步骤 2：验证编译通过**

运行：`npx tsc --noEmit`
预期：无错误

- [ ] **步骤 3：Commit**

```bash
git add src/app/admin/ai-config/page.tsx
git commit -m "feat(admin): add AI config page with test connection"
```

---

## 任务 10：系统设置页面

**文件：**
- 创建：`src/app/admin/settings/page.tsx`

- [ ] **步骤 1：创建系统设置页面**

```tsx
"use client";

import { useEffect, useState } from "react";

/**
 * 系统设置页面
 *
 * 功能：
 * 1. 注册开关（控制用户注册功能）
 * 2. 网站公告（显示在首页顶部横幅）
 */
export default function SystemSettingsPage() {
  const [registrationEnabled, setRegistrationEnabled] = useState(true);
  const [announcement, setAnnouncement] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    fetchSettings();
  }, []);

  async function fetchSettings() {
    try {
      const res = await fetch("/api/admin/settings");
      const data = await res.json();
      if (data.code === 200) {
        setRegistrationEnabled(data.data.settings.registrationEnabled);
        setAnnouncement(data.data.settings.siteAnnouncement);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registrationEnabled,
          siteAnnouncement: announcement,
        }),
      });
      const data = await res.json();
      if (data.code === 200) {
        setMessage({ type: "success", text: "设置已保存" });
      } else {
        setMessage({ type: "error", text: data.error?.message || "保存失败" });
      }
    } catch {
      setMessage({ type: "error", text: "网络错误，保存失败" });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="p-8">
        <p className="text-sm text-[#7A6E64]">加载中...</p>
      </div>
    );
  }

  return (
    <div className="p-8">
      <h1 className="mb-2 text-2xl font-bold text-[#18120E]">系统设置</h1>
      <p className="mb-8 text-sm text-[#7A6E64]">管理平台全局配置</p>

      <div className="max-w-2xl space-y-8">
        {/* 注册开关 */}
        <div className="rounded-xl border border-[rgba(24,18,14,0.08)] bg-white p-6">
          <h2 className="mb-2 text-base font-medium text-[#18120E]">用户注册</h2>
          <p className="mb-4 text-sm text-[#7A6E64]">控制是否允许新用户注册账号</p>
          <div className="flex items-center gap-3">
            <button
              role="switch"
              aria-checked={registrationEnabled}
              onClick={() => setRegistrationEnabled(!registrationEnabled)}
              className={`relative h-7 w-12 rounded-full transition-colors ${
                registrationEnabled ? "bg-[#1A6B5A]" : "bg-[rgba(24,18,14,0.15)]"
              }`}
            >
              <span
                className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow-sm transition-transform duration-300 ${
                  registrationEnabled ? "translate-x-5" : "translate-x-0.5"
                }`}
              />
            </button>
            <span className="text-sm text-[#18120E]">
              {registrationEnabled ? "已开启" : "已关闭"}
            </span>
          </div>
        </div>

        {/* 网站公告 */}
        <div className="rounded-xl border border-[rgba(24,18,14,0.08)] bg-white p-6">
          <h2 className="mb-2 text-base font-medium text-[#18120E]">网站公告</h2>
          <p className="mb-4 text-sm text-[#7A6E64]">显示在首页顶部横幅，留空则不显示</p>
          <textarea
            value={announcement}
            onChange={(e) => setAnnouncement(e.target.value)}
            rows={4}
            maxLength={500}
            placeholder="输入公告内容，例如：欢迎来到寻迹非遗文化平台！"
            className="w-full rounded-lg border border-[rgba(24,18,14,0.15)] px-4 py-2 text-sm text-[#18120E] outline-none focus:border-[#C07B1A]"
          />
          <p className="mt-1 text-right text-xs text-[#7A6E64]">{announcement.length}/500</p>
        </div>

        {/* 消息提示 */}
        {message && (
          <div
            className={`rounded-lg px-4 py-3 text-sm ${
              message.type === "success"
                ? "bg-[rgba(26,107,90,0.1)] text-[#1A6B5A]"
                : "bg-red-50 text-red-600"
            }`}
          >
            {message.text}
          </div>
        )}

        {/* 保存按钮 */}
        <button
          onClick={handleSave}
          disabled={saving}
          className="rounded-lg bg-[#C07B1A] px-6 py-2 text-sm font-medium text-white transition-colors hover:bg-[#A66A15] disabled:opacity-50"
        >
          {saving ? "保存中..." : "保存设置"}
        </button>
      </div>
    </div>
  );
}
```

- [ ] **步骤 2：验证编译通过**

运行：`npx tsc --noEmit`
预期：无错误

- [ ] **步骤 3：Commit**

```bash
git add src/app/admin/settings/page.tsx
git commit -m "feat(admin): add system settings page with registration toggle and announcement"
```

---

## 任务 11：用户管理页面重构

**文件：**
- 修改：`src/app/admin/users/page.tsx`

- [ ] **步骤 1：移除 Navbar 和注册开关，优化样式**

在 `src/app/admin/users/page.tsx` 中进行以下修改：

1. 移除 `import Navbar from "@/components/layout/navbar";`（第18行）
2. 移除 `<Navbar />`（第240行附近）
3. 移除 `registrationEnabled` 状态（第80行）、`toggleRegistration` 函数（第189行附近）、注册开关 UI（第255-285行附近）
4. 将页面最外层容器改为 `<div className="p-8">`
5. 添加页面标题 `<h1 className="mb-2 text-2xl font-bold text-[#18120E]">用户管理</h1>`
6. 角色标签用颜色区分：admin 红色、teacher 蓝色、student 绿色

具体操作：搜索 `import Navbar` 并删除该行。搜索 `<Navbar />` 并删除该行。搜索 `registrationEnabled` 相关的所有状态、函数和 UI 代码并删除。在页面最外层 div 添加 padding 和标题。

- [ ] **步骤 2：验证编译通过**

运行：`npx tsc --noEmit`
预期：无错误

- [ ] **步骤 3：Commit**

```bash
git add src/app/admin/users/page.tsx
git commit -m "refactor(admin): remove Navbar and registration toggle from users page"
```

---

## 任务 12：导航栏链接更新

**文件：**
- 修改：`src/components/layout/navbar.tsx:164`

- [ ] **步骤 1：更新管理链接**

在 `src/components/layout/navbar.tsx` 第164行，将 `href="/admin/users"` 改为 `href="/admin"`：

```tsx
            {user?.role === "admin" ? (
              <Link
                href="/admin"
                prefetch
                className="rounded-lg px-3 py-2 text-sm text-[#7A6E64] transition-colors hover:bg-[rgba(24,18,14,0.04)] hover:text-[#18120E]"
              >
                管理
              </Link>
            ) : null}
```

- [ ] **步骤 2：验证编译通过**

运行：`npx tsc --noEmit`
预期：无错误

- [ ] **步骤 3：Commit**

```bash
git add src/components/layout/navbar.tsx
git commit -m "fix(navbar): update admin link to /admin"
```

---

## 任务 13：AI 问答 API 改为从数据库读取配置

**文件：**
- 修改：`src/app/api/heritage/ask/route.ts`

- [ ] **步骤 1：替换环境变量读取为数据库读取**

在 `src/app/api/heritage/ask/route.ts` 中：

1. 删除第30-32行的环境变量常量：
```typescript
// 删除这些行：
const AI_API_URL = process.env.AI_API_URL || "";
const AI_API_KEY = process.env.AI_API_KEY || "";
const AI_MODEL = process.env.AI_MODEL || "";
```

2. 在文件顶部添加 import：
```typescript
import { getAIConfig } from "@/lib/admin-settings";
```

3. 修改 `buildSystemPrompt` 函数，接收自定义提示词参数：
```typescript
function buildSystemPrompt(context: string, customPrompt?: string): string {
  const basePrompt = customPrompt || `你是一个非遗文化问答助手。根据以下非遗项目资料回答用户的问题。如果资料中没有相关信息，请基于你的知识回答，但要说明这不是来自数据库的信息。回答要简洁、准确、有文化深度。`;
  return `${basePrompt}\n\n非遗项目资料：\n${context}`;
}
```

4. 修改 `callLLM` 函数，接收配置参数：
```typescript
async function callLLM(question: string, context: string, config: { apiUrl: string; apiKey: string; apiModel: string; systemPrompt: string; }): Promise<string> {
  const apiUrl = config.apiUrl.endsWith("/chat/completions")
    ? config.apiUrl
    : `${config.apiUrl.replace(/\/$/, "")}/chat/completions`;

  const response = await fetch(apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.apiModel,
      messages: [
        { role: "system", content: buildSystemPrompt(context, config.systemPrompt) },
        { role: "user", content: question },
      ],
      max_tokens: 800,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    throw new Error(`AI API error: ${response.status}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}
```

5. 修改 `streamLLM` 函数，同样接收配置参数：
```typescript
async function streamLLM(
  question: string,
  context: string,
  config: { apiUrl: string; apiKey: string; apiModel: string; systemPrompt: string; },
): Promise<ReadableStream<Uint8Array>> {
  const apiUrl = config.apiUrl.endsWith("/chat/completions")
    ? config.apiUrl
    : `${config.apiUrl.replace(/\/$/, "")}/chat/completions`;

  const response = await fetch(apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.apiModel,
      messages: [
        { role: "system", content: buildSystemPrompt(context, config.systemPrompt) },
        { role: "user", content: question },
      ],
      max_tokens: 800,
      temperature: 0.7,
      stream: true,
    }),
  });

  if (!response.ok || !response.body) {
    throw new Error(`AI API error: ${response.status}`);
  }

  const decoder = new TextDecoder();
  const encoder = new TextEncoder();

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = response.body!.getReader();
      let buffer = "";

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || !trimmed.startsWith("data: ")) continue;
            const data = trimmed.slice(6);
            if (data === "[DONE]") {
              controller.close();
              return;
            }
            try {
              const parsed = JSON.parse(data);
              const content = parsed.choices?.[0]?.delta?.content;
              if (content) {
                controller.enqueue(encoder.encode(content));
              }
            } catch {
              // 跳过无法解析的 JSON 行
            }
          }
        }
      } catch (e) {
        controller.error(e);
        return;
      }
      controller.close();
    },
  });
}
```

6. 修改 POST 函数中的 `hasAI` 判断和调用，改为从数据库读取配置：

在 POST 函数中，将 `const hasAI = !!(AI_API_URL && AI_API_KEY && AI_MODEL);` 替换为：
```typescript
  const aiConfig = getAIConfig();
  const hasAI = !!(aiConfig.apiUrl && aiConfig.apiKey && aiConfig.apiModel);
```

将流式调用 `const stream = await streamLLM(question, llmContext);` 替换为：
```typescript
      const stream = await streamLLM(question, llmContext, aiConfig);
```

将非流式调用 `answer = await callLLM(question, llmContext);` 替换为：
```typescript
      answer = await callLLM(question, llmContext, aiConfig);
```

- [ ] **步骤 2：验证编译通过**

运行：`npx tsc --noEmit`
预期：无错误

- [ ] **步骤 3：Commit**

```bash
git add src/app/api/heritage/ask/route.ts
git commit -m "refactor(ai): read AI config from database instead of env vars"
```

---

## 任务 14：首页公告横幅

**文件：**
- 创建：`src/components/home/AnnouncementBanner.tsx`
- 修改：`src/app/page.tsx`

- [ ] **步骤 1：创建公告横幅组件**

创建 `src/components/home/AnnouncementBanner.tsx`：

```tsx
"use client";

import { useEffect, useState } from "react";

/**
 * 首页公告横幅组件
 *
 * 从 /api/settings 获取公告内容，非空时显示在首页顶部。
 * 用户可点击关闭按钮隐藏公告（本次会话有效）。
 */
export default function AnnouncementBanner() {
  const [announcement, setAnnouncement] = useState("");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (data.code === 200 && data.data.siteAnnouncement) {
          setAnnouncement(data.data.siteAnnouncement);
          setVisible(true);
        }
      })
      .catch(() => {});
  }, []);

  if (!visible || !announcement) return null;

  return (
    <div className="relative bg-[rgba(192,123,26,0.1)] px-4 py-2.5 text-center text-sm text-[#C07B1A]">
      <span className="inline-block">{announcement}</span>
      <button
        onClick={() => setVisible(false)}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#C07B1A] hover:opacity-70"
        aria-label="关闭公告"
      >
        ✕
      </button>
    </div>
  );
}
```

- [ ] **步骤 2：在首页引入公告横幅**

修改 `src/app/page.tsx`：

```tsx
import IndexPage from "./index";
import AnnouncementBanner from "@/components/home/AnnouncementBanner";

export default function Page() {
  return (
    <>
      <AnnouncementBanner />
      <IndexPage />
    </>
  );
}
```

- [ ] **步骤 3：验证编译通过**

运行：`npx tsc --noEmit`
预期：无错误

- [ ] **步骤 4：Commit**

```bash
git add src/components/home/AnnouncementBanner.tsx src/app/page.tsx
git commit -m "feat(home): add announcement banner on homepage"
```

---

## 任务 15：端到端验证

- [ ] **步骤 1：启动开发服务器**

运行：`npm run dev`
预期：服务器在 3000 或 3001 端口启动

- [ ] **步骤 2：验证管理后台布局**

1. 以 admin 身份登录（admin/admin123）
2. 导航到 `/admin`
3. 确认侧边栏显示 4 个导航项
4. 确认仪表盘显示 6 个统计卡片
5. 点击各导航项，确认页面正确切换

- [ ] **步骤 3：验证 AI 配置页面**

1. 导航到 `/admin/ai-config`
2. 输入测试 API 配置
3. 点击"保存配置"，确认保存成功
4. 点击"测试连接"，确认测试功能正常

- [ ] **步骤 4：验证系统设置页面**

1. 导航到 `/admin/settings`
2. 切换注册开关
3. 输入公告内容
4. 保存设置
5. 返回首页，确认公告横幅显示

- [ ] **步骤 5：验证用户管理页面**

1. 导航到 `/admin/users`
2. 确认无 Navbar（使用侧边栏布局）
3. 确认无注册开关（已迁移到系统设置）
4. 确认用户列表、编辑、删除功能正常

- [ ] **步骤 6：验证 AI 问答**

1. 导航到 `/heritagelibrary`
2. 打开 AI 问答助手
3. 提问，确认 AI 配置从数据库读取

- [ ] **步骤 7：Commit 最终验证**

```bash
git add -A
git commit -m "chore(admin): end-to-end verification complete"
```

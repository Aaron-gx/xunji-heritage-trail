# 用户管理功能实现计划

> **面向 AI 代理的工作者：** 必需子技能：使用 superpowers:subagent-driven-development（推荐）或 superpowers:executing-plans 逐任务实现此计划。步骤使用复选框（`- [ ]`）语法来跟踪进度。

**目标：** 实现管理员创建用户、用户自行注册、注册开关控制三个功能

**架构：** 新增 settings 表存储系统配置；新增注册 API 和管理员创建用户 API；登录页增加注册表单，管理后台增加创建用户按钮和注册开关

**技术栈：** Next.js 14 API Routes + SQLite (better-sqlite3) + bcryptjs + jose JWT + Zod

---

## 文件结构

### 新建文件

| 文件 | 职责 |
|------|------|
| `src/lib/settings.ts` | settings 表读写辅助函数 |
| `src/app/api/auth/register/route.ts` | 用户注册 API |
| `src/app/api/settings/route.ts` | 系统设置读写 API |

### 修改文件

| 文件 | 修改内容 |
|------|---------|
| `src/lib/db/sqlite.ts` | 迁移新增 settings 表 + 初始数据 |
| `src/lib/api/schemas.ts` | 新增 `registerSchema`、`adminCreateUserSchema`、`updateSettingsSchema` |
| `src/app/login/page.tsx` | 新增注册表单 UI + 注册开关检测 |
| `src/app/admin/users/page.tsx` | 新增创建用户按钮 + 注册开关切换器 |

---

## 任务 1：settings 表迁移与辅助函数

**文件：**
- 修改：`src/lib/db/sqlite.ts`（在 `initializeDatabase` 函数的 `db.exec` 中追加 settings 表）
- 创建：`src/lib/settings.ts`

- [ ] **步骤 1：在 sqlite.ts 的 initializeDatabase 中追加 settings 表**

在 `src/lib/db/sqlite.ts` 的 `initializeDatabase` 函数内，`db.exec` 的 SQL 字符串末尾（`CREATE INDEX IF NOT EXISTS idx_province_progress_user ON province_progress(user_id);` 之后）追加：

```sql
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
```

- [ ] **步骤 2：在 sqlite.ts 的 seedIfNeeded 中追加 settings 初始数据**

在 `seedIfNeeded` 函数末尾（`for (const province of provinces)` 循环之后）追加：

```typescript
  // 初始化系统设置：默认开启注册
  db.prepare(
    "INSERT OR IGNORE INTO settings (key, value) VALUES ('registration_enabled', 'true')"
  ).run();
```

- [ ] **步骤 3：创建 src/lib/settings.ts**

```typescript
/**
 * 系统设置辅助模块
 *
 * 提供 settings 表的读写辅助函数：
 * - isRegistrationEnabled: 检查注册功能是否开启
 * - setRegistrationEnabled: 设置注册开关
 * - getSetting: 通用读取函数
 * - setSetting: 通用写入函数
 */

import { getDb } from "@/lib/db/sqlite";

/**
 * 读取系统设置
 * @param key - 设置键名
 * @param defaultValue - 键不存在时的默认值
 * @returns 设置值字符串
 */
export function getSetting(key: string, defaultValue: string = ""): string {
  const row = getDb()
    .prepare("SELECT value FROM settings WHERE key = ?")
    .get(key) as { value: string } | undefined;
  return row?.value ?? defaultValue;
}

/**
 * 写入系统设置（UPSERT）
 * @param key - 设置键名
 * @param value - 设置值
 */
export function setSetting(key: string, value: string): void {
  getDb()
    .prepare(
      `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP`
    )
    .run(key, value);
}

/**
 * 检查注册功能是否开启
 * @returns true 表示注册开启
 */
export function isRegistrationEnabled(): boolean {
  return getSetting("registration_enabled", "true") === "true";
}

/**
 * 设置注册开关
 * @param enabled - true 开启，false 关闭
 */
export function setRegistrationEnabled(enabled: boolean): void {
  setSetting("registration_enabled", enabled ? "true" : "false");
}
```

- [ ] **步骤 4：验证数据库迁移**

运行开发服务器，访问任意页面触发数据库初始化：
```bash
npx next dev -p 3200
```
然后访问 `http://localhost:3200/api/health` 确认服务正常。检查 `prisma/dev.db` 中是否存在 settings 表且有 `registration_enabled` 记录。

- [ ] **步骤 5：Commit**

```bash
git add src/lib/db/sqlite.ts src/lib/settings.ts
git commit -m "feat: 新增 settings 表和设置辅助模块"
```

---

## 任务 2：Zod Schema 新增

**文件：**
- 修改：`src/lib/api/schemas.ts`（在文件末尾追加）

- [ ] **步骤 1：在 schemas.ts 末尾追加注册和创建用户的 Schema**

在 `src/lib/api/schemas.ts` 文件末尾追加：

```typescript
// ── 注册验证 Schema ─────────────────────────────────────────
/**
 * 用户注册请求验证
 * - username: 3-20 字符，仅字母数字下划线
 * - password: 至少 6 位
 * - displayName: 1-50 字符
 */
export const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "用户名至少 3 个字符")
    .max(20, "用户名最多 20 个字符")
    .regex(/^[a-zA-Z0-9_]+$/, "用户名只能包含字母、数字和下划线"),
  password: z.string().min(6, "密码至少需要 6 位"),
  displayName: z
    .string()
    .trim()
    .min(1, "显示名称不能为空")
    .max(50, "显示名称过长"),
});

// ── 管理员创建用户验证 Schema ────────────────────────────────
/**
 * 管理员创建用户请求验证
 * - username: 3-20 字符，仅字母数字下划线
 * - password: 至少 6 位
 * - displayName: 1-50 字符
 * - role: 可选，默认 student，可选 admin/teacher/student
 */
export const adminCreateUserSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "用户名至少 3 个字符")
    .max(20, "用户名最多 20 个字符")
    .regex(/^[a-zA-Z0-9_]+$/, "用户名只能包含字母、数字和下划线"),
  password: z.string().min(6, "密码至少需要 6 位"),
  displayName: z
    .string()
    .trim()
    .min(1, "显示名称不能为空")
    .max(50, "显示名称过长"),
  role: z.enum(["admin", "teacher", "student"]).optional().default("student"),
});

// ── 系统设置验证 Schema ─────────────────────────────────────
/**
 * 更新系统设置验证
 */
export const updateSettingsSchema = z.object({
  registrationEnabled: z.boolean(),
});
```

- [ ] **步骤 2：Commit**

```bash
git add src/lib/api/schemas.ts
git commit -m "feat: 新增注册、创建用户、设置更新 Schema"
```

---

## 任务 3：系统设置 API

**文件：**
- 创建：`src/app/api/settings/route.ts`

- [ ] **步骤 1：创建 src/app/api/settings/route.ts**

```typescript
/**
 * 系统设置接口
 *
 * - GET：公开获取注册开关状态（不暴露敏感配置）
 * - PATCH：管理员修改系统设置
 */

import { fail, ok } from "@/lib/api/response";
import { getCurrentUser } from "@/lib/auth";
import { isRegistrationEnabled, setRegistrationEnabled } from "@/lib/settings";
import { updateSettingsSchema } from "@/lib/api/schemas";

export const dynamic = "force-dynamic";

/**
 * GET - 获取公开的系统设置
 * 仅返回注册开关状态，不暴露其他配置
 */
export async function GET() {
  return ok({
    registrationEnabled: isRegistrationEnabled(),
  });
}

/**
 * PATCH - 修改系统设置（仅管理员）
 */
export async function PATCH(request: Request) {
  // 管理员权限校验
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

- [ ] **步骤 2：验证 API**

启动开发服务器后，用 curl 或浏览器测试：
```bash
# 测试 GET
curl http://localhost:3200/api/settings
# 预期返回：{"code":200,"data":{"registrationEnabled":true},...}
```

- [ ] **步骤 3：Commit**

```bash
git add src/app/api/settings/route.ts
git commit -m "feat: 新增系统设置 API"
```

---

## 任务 4：用户注册 API

**文件：**
- 创建：`src/app/api/auth/register/route.ts`

- [ ] **步骤 1：创建 src/app/api/auth/register/route.ts**

```typescript
/**
 * 用户注册接口
 *
 * 功能说明：
 * - 检查注册开关，关闭时拒绝注册
 * - 基于 IP 的速率限制（同 IP 每 15 分钟最多 5 次）
 * - 用户名唯一性检查
 * - bcrypt 哈希密码后写入数据库
 * - 注册成功后自动签发 JWT Cookie
 *
 * 请求体：{ username, password, displayName }
 * 响应：成功返回用户信息并设置认证 Cookie
 */

import { NextResponse } from "next/server";
import { AUTH_COOKIE, createSessionCookie } from "@/lib/auth";
import { hashPasswordSync } from "@/lib/crypto";
import { getDb } from "@/lib/db/sqlite";
import { isRegistrationEnabled } from "@/lib/settings";
import { registerSchema } from "@/lib/api/schemas";
import { checkRateLimit } from "@/lib/rate-limit";
import { randomUUID } from "node:crypto";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  // 检查注册开关
  if (!isRegistrationEnabled()) {
    return NextResponse.json(
      { code: 403, error: { type: "REGISTRATION_DISABLED", message: "注册功能已关闭，请联系管理员" } },
      { status: 403 },
    );
  }

  // 速率限制：同 IP 每 15 分钟最多 5 次
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!checkRateLimit(`register:${ip}`, 5, 15 * 60 * 1000)) {
    return NextResponse.json(
      { code: 429, error: { type: "RATE_LIMITED", message: "注册尝试过多，请 15 分钟后重试" } },
      { status: 429 },
    );
  }

  // 输入校验
  const body = await request.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    return NextResponse.json(
      { code: 400, error: { type: "VALIDATION_ERROR", message: firstError.message, field: firstError.path.join(".") } },
      { status: 400 },
    );
  }

  const { username, password, displayName } = parsed.data;
  const db = getDb();

  // 检查用户名唯一性
  const existing = db.prepare("SELECT id FROM users WHERE username = ?").get(username);
  if (existing) {
    return NextResponse.json(
      { code: 409, error: { type: "USERNAME_TAKEN", message: "用户名已被占用" } },
      { status: 409 },
    );
  }

  // 创建用户
  const userId = randomUUID();
  const passwordHash = hashPasswordSync(password);
  db.prepare(
    `INSERT INTO users (id, username, display_name, role, password_hash, avatar_url)
     VALUES (?, ?, ?, 'student', ?, '/avatar.svg')`
  ).run(userId, username, displayName, passwordHash);

  // 签发 JWT Cookie
  const token = await createSessionCookie(userId);
  const response = NextResponse.json({
    code: 200,
    data: { id: userId, username, displayName, role: "student" },
  });
  response.cookies.set(AUTH_COOKIE, token, {
    httpOnly: true,
    secure: false,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}
```

- [ ] **步骤 2：验证注册 API**

```bash
# 测试注册（注册开关开启时）
curl -X POST http://localhost:3200/api/auth/register -H "Content-Type: application/json" -d "{\"username\":\"testuser\",\"password\":\"test123456\",\"displayName\":\"测试用户\"}"
# 预期返回：{"code":200,"data":{"id":"...","username":"testuser",...}}

# 测试重复用户名
curl -X POST http://localhost:3200/api/auth/register -H "Content-Type: application/json" -d "{\"username\":\"testuser\",\"password\":\"test123456\",\"displayName\":\"测试用户\"}"
# 预期返回：{"code":409,"error":{"type":"USERNAME_TAKEN",...}}

# 测试密码过短
curl -X POST http://localhost:3200/api/auth/register -H "Content-Type: application/json" -d "{\"username\":\"newuser\",\"password\":\"123\",\"displayName\":\"新用户\"}"
# 预期返回：{"code":400,"error":{"type":"VALIDATION_ERROR","message":"密码至少需要 6 位",...}}
```

- [ ] **步骤 3：Commit**

```bash
git add src/app/api/auth/register/route.ts
git commit -m "feat: 新增用户注册 API"
```

---

## 任务 5：管理员创建用户 API

**文件：**
- 修改：`src/app/api/admin/users/route.ts`（新增 POST 方法）

- [ ] **步骤 1：在 admin/users/route.ts 中新增 POST 方法**

在 `src/app/api/admin/users/route.ts` 文件中，导入部分追加 `adminCreateUserSchema` 和 `randomUUID`：

```typescript
import { adminUpdateUserSchema, adminCreateUserSchema } from "@/lib/api/schemas";
import { randomUUID } from "node:crypto";
```

在文件末尾（PATCH 函数之后）追加 POST 方法：

```typescript
/**
 * POST - 管理员创建新用户
 * 支持指定用户名、显示名、密码、角色
 */
export async function POST(request: Request) {
  const auth = requireAdmin();
  if (auth.error) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = adminCreateUserSchema.safeParse(body);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    return fail(400, "VALIDATION_ERROR", firstError.message, String(firstError.path[0]));
  }

  const { username, password, displayName, role } = parsed.data;
  const db = getDb();

  // 检查用户名唯一性
  const existing = db.prepare("SELECT id FROM users WHERE username = ?").get(username);
  if (existing) {
    return fail(409, "USERNAME_TAKEN", "用户名已被占用");
  }

  // 创建用户
  const userId = randomUUID();
  const passwordHash = hashPasswordSync(password);
  const avatarUrl = role === "admin" ? "/avatar.svg" : role === "teacher" ? "/avatar.svg" : "/avatar.svg";
  db.prepare(
    `INSERT INTO users (id, username, display_name, role, password_hash, avatar_url)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(userId, username, displayName, role, passwordHash, avatarUrl);

  // 返回新用户信息
  const row = db
    .prepare("SELECT id, username, display_name, role, total_score, questions_answered, questions_created FROM users WHERE id = ?")
    .get(userId) as UserRow;

  return ok({ user: mapUser(row) });
}
```

- [ ] **步骤 2：验证管理员创建用户 API**

```bash
# 先登录管理员获取 cookie
$session = curl -X POST http://localhost:3200/api/auth/login -H "Content-Type: application/json" -d "{\"account\":\"admin\",\"password\":\"admin123\"}" -c - -s | Select-String "xunji_user_id" | ForEach-Object { ($_ -split "`t")[-1] }

# 测试创建用户
curl -X POST http://localhost:3200/api/admin/users -H "Content-Type: application/json" -H "Cookie: xunji_user_id=$session" -d "{\"username\":\"newstudent\",\"password\":\"student123\",\"displayName\":\"新学生\",\"role\":\"student\"}"
# 预期返回：{"code":200,"data":{"user":{...}},...}

# 测试未登录创建用户
curl -X POST http://localhost:3200/api/admin/users -H "Content-Type: application/json" -d "{\"username\":\"hack\",\"password\":\"hack123\",\"displayName\":\"黑客\",\"role\":\"admin\"}"
# 预期返回：{"code":401,"error":{"type":"UNAUTHORIZED",...}}
```

- [ ] **步骤 3：Commit**

```bash
git add src/app/api/admin/users/route.ts
git commit -m "feat: 管理员创建用户 API"
```

---

## 任务 6：登录页注册表单

**文件：**
- 修改：`src/app/login/page.tsx`

- [ ] **步骤 1：在 login/page.tsx 中新增注册状态和开关检测**

在 `src/app/login/page.tsx` 中，在现有 state 声明之后（`isSubmitting` 之后）追加：

```typescript
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [regUsername, setRegUsername] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [regDisplayName, setRegDisplayName] = useState("");
  const [registrationEnabled, setRegistrationEnabled] = useState(true);
  const [isRegistering, setIsRegistering] = useState(false);
```

在现有 `useEffect` 之后追加注册开关检测：

```typescript
  /**
   * 检测注册功能是否开启
   * 页面加载时从 API 获取注册开关状态
   */
  useEffect(() => {
    fetch("/api/settings")
      .then((response) => response.json())
      .then((payload) => {
        if (payload.data?.registrationEnabled === false) {
          setRegistrationEnabled(false);
        }
      })
      .catch(() => {
        // 获取失败默认允许注册
      });
  }, []);
```

- [ ] **步骤 2：在 login/page.tsx 中新增注册提交函数**

在 `submitLogin` 函数之后追加：

```typescript
  /**
   * 注册表单提交处理
   *
   * 流程：
   * 1. 校验两次密码一致
   * 2. POST /api/auth/register 接口
   * 3. 成功：自动登录并跳转 /play
   * 4. 失败：显示错误信息
   */
  async function submitRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (regPassword !== regConfirmPassword) {
      setError("两次输入的密码不一致");
      return;
    }

    setIsRegistering(true);
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: regUsername,
        password: regPassword,
        displayName: regDisplayName,
      }),
    });
    const payload = await response.json();
    setIsRegistering(false);

    if (!response.ok) {
      setError(payload.error?.message ?? "注册失败");
      return;
    }

    // 注册成功，自动跳转
    window.location.assign("/play");
  }
```

- [ ] **步骤 3：在 login/page.tsx 的 JSX 中新增注册表单**

在登录卡片的 `</form>` 标签之后、免登录入口之前，追加注册区域。找到 `{error ? <p className="text-sm text-[#9F3E2F]">{error}</p> : null}` 之后，在 `</form>` 之后插入：

```tsx
              {/* 注册区域 */}
              {!isRegisterMode ? (
                <div className="mt-4 border-t border-[#dbc69c]/40 pt-4">
                  {registrationEnabled ? (
                    <p className="text-center text-sm text-[#6f5b49]">
                      还没有账号？
                      <button
                        type="button"
                        onClick={() => {
                          setIsRegisterMode(true);
                          setError("");
                        }}
                        className="ml-1 text-[#8C5510] underline-offset-4 hover:underline"
                      >
                        立即注册
                      </button>
                    </p>
                  ) : (
                    <p className="text-center text-sm text-[#7A6E64]">
                      注册功能已暂时关闭，请联系管理员
                    </p>
                  )}
                </div>
              ) : (
                <form className="space-y-4" onSubmit={submitRegister}>
                  <div className="mb-2">
                    <p className="text-xs tracking-[0.22em] text-[#C07B1A]">新用户注册</p>
                  </div>
                  <label className="block">
                    <span className="mb-2 block text-sm font-medium text-[#5f4d3d]">用户名</span>
                    <input
                      className="login-input"
                      type="text"
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                      placeholder="3-20 位字母数字下划线"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-2 block text-sm font-medium text-[#5f4d3d]">显示名称</span>
                    <input
                      className="login-input"
                      type="text"
                      value={regDisplayName}
                      onChange={(e) => setRegDisplayName(e.target.value)}
                      placeholder="你的昵称"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-2 block text-sm font-medium text-[#5f4d3d]">密码</span>
                    <input
                      className="login-input"
                      type="password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="至少 6 位"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-2 block text-sm font-medium text-[#5f4d3d]">确认密码</span>
                    <input
                      className="login-input"
                      type="password"
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      placeholder="再次输入密码"
                    />
                  </label>
                  {error ? <p className="text-sm text-[#9F3E2F]">{error}</p> : null}
                  <button
                    type="submit"
                    disabled={isRegistering}
                    className="primary-action group mt-2 flex h-12 w-full items-center justify-center rounded-lg bg-[#18120E] px-5 text-sm font-semibold tracking-[0.12em] text-[#F9F5EF] transition hover:bg-[#C07B1A] focus:outline-none focus:ring-4 focus:ring-[#C07B1A]/20"
                  >
                    {isRegistering ? "注册中" : "完成注册"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsRegisterMode(false);
                      setError("");
                    }}
                    className="w-full text-center text-sm text-[#6f5b49] hover:text-[#8C5510]"
                  >
                    ← 返回登录
                  </button>
                </form>
              )}
```

- [ ] **步骤 4：验证登录页注册功能**

浏览器访问 `http://localhost:3200/login`：
1. 确认看到"立即注册"链接
2. 点击"立即注册"切换到注册表单
3. 填写信息注册新用户
4. 确认自动跳转到 `/play`
5. 点击"返回登录"可切回登录表单

- [ ] **步骤 5：Commit**

```bash
git add src/app/login/page.tsx
git commit -m "feat: 登录页新增注册表单"
```

---

## 任务 7：管理后台创建用户 + 注册开关

**文件：**
- 修改：`src/app/admin/users/page.tsx`

- [ ] **步骤 1：在 admin/users/page.tsx 中新增状态**

在 `src/app/admin/users/page.tsx` 中，在现有 state 声明之后追加：

```typescript
  /** 创建用户模态框开关 */
  const [showCreateModal, setShowCreateModal] = useState(false);
  /** 创建用户表单字段 */
  const [newUsername, setNewUsername] = useState("");
  const [newDisplayName, setNewDisplayName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState("student");
  const [creating, setCreating] = useState(false);
  /** 注册开关状态 */
  const [registrationEnabled, setRegistrationEnabled] = useState(true);
  /** 开关切换中状态 */
  const [togglingRegistration, setTogglingRegistration] = useState(false);
```

- [ ] **步骤 2：在 admin/users/page.tsx 的 useEffect 中追加获取注册开关**

修改现有 `useEffect`，在 fetch 用户列表之后追加获取设置：

```typescript
  useEffect(() => {
    fetch("/api/admin/users")
      .then((response) => response.json())
      .then((payload) => {
        if (payload.data?.users) setUsers(payload.data.users);
        else setMessage(payload.error?.message ?? "无法读取用户列表");
      })
      .catch(() => setMessage("无法读取用户列表"))
      .finally(() => setLoading(false));

    // 获取注册开关状态
    fetch("/api/settings")
      .then((response) => response.json())
      .then((payload) => {
        if (payload.data) setRegistrationEnabled(payload.data.registrationEnabled);
      })
      .catch(() => {});
  }, []);
```

- [ ] **步骤 3：在 admin/users/page.tsx 中新增创建用户和切换开关函数**

在 `saveUser` 函数之后追加：

```typescript
  /**
   * 创建新用户
   */
  async function createUser() {
    setCreating(true);
    setMessage("");

    const response = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: newUsername,
        displayName: newDisplayName,
        password: newPassword,
        role: newRole,
      }),
    });
    const payload = await response.json();
    setCreating(false);

    if (!response.ok) {
      setMessage(payload.error?.message ?? "创建失败");
      return;
    }

    // 刷新用户列表
    setUsers((current) => [...current, payload.data.user]);
    // 清空表单
    setNewUsername("");
    setNewDisplayName("");
    setNewPassword("");
    setNewRole("student");
    setShowCreateModal(false);
    setMessage("用户创建成功");
  }

  /**
   * 切换注册开关
   */
  async function toggleRegistration() {
    setTogglingRegistration(true);
    const newValue = !registrationEnabled;

    const response = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ registrationEnabled: newValue }),
    });
    const payload = await response.json();
    setTogglingRegistration(false);

    if (!response.ok) {
      setMessage(payload.error?.message ?? "切换失败");
      return;
    }

    setRegistrationEnabled(newValue);
    setMessage(newValue ? "注册功能已开启" : "注册功能已关闭");
  }
```

- [ ] **步骤 4：在 admin/users/page.tsx 的 JSX 中新增创建用户按钮和注册开关**

在 `<h1>` 标签之后、`{message ? ...}` 之前插入：

```tsx
        {/* 操作栏：创建用户按钮 + 注册开关 */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="app-primary"
          >
            + 创建用户
          </button>

          <div className="flex items-center gap-3">
            <span className="text-sm text-[var(--muted)]">用户注册</span>
            <button
              type="button"
              onClick={toggleRegistration}
              disabled={togglingRegistration}
              className={`relative h-7 w-14 rounded-full transition-colors ${
                registrationEnabled ? "bg-[var(--amber)]" : "bg-gray-300"
              }`}
            >
              <span
                className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-transform ${
                  registrationEnabled ? "translate-x-8" : "translate-x-1"
                }`}
              />
            </button>
            <span className="text-sm font-medium text-[var(--ink)]">
              {registrationEnabled ? "已开启" : "已关闭"}
            </span>
          </div>
        </div>

        {/* 创建用户模态框 */}
        {showCreateModal ? (
          <div className="mb-5 rounded-lg border border-[var(--border)] bg-white p-5 shadow-[0_8px_24px_rgba(24,18,14,0.08)]">
            <h2 className="mb-4 font-serif text-xl font-semibold text-[var(--ink)]">创建新用户</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-[var(--ink)]">用户名</span>
                <input
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="app-input w-full"
                  placeholder="3-20 位字母数字下划线"
                />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-[var(--ink)]">显示名称</span>
                <input
                  value={newDisplayName}
                  onChange={(e) => setNewDisplayName(e.target.value)}
                  className="app-input w-full"
                  placeholder="用户昵称"
                />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-[var(--ink)]">密码</span>
                <input
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="app-input w-full"
                  type="password"
                  placeholder="至少 6 位"
                />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-[var(--ink)]">角色</span>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="app-input w-full"
                >
                  <option value="student">学生</option>
                  <option value="teacher">教师</option>
                  <option value="admin">管理员</option>
                </select>
              </label>
            </div>
            <div className="mt-4 flex gap-3">
              <button
                type="button"
                onClick={createUser}
                disabled={creating}
                className="app-primary"
              >
                {creating ? "创建中" : "确认创建"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowCreateModal(false);
                  setNewUsername("");
                  setNewDisplayName("");
                  setNewPassword("");
                  setNewRole("student");
                }}
                className="rounded-full border border-[var(--border)] px-5 py-2 text-sm text-[var(--muted)] hover:text-[var(--ink)]"
              >
                取消
              </button>
            </div>
          </div>
        ) : null}
```

- [ ] **步骤 5：验证管理后台功能**

1. 用 admin 账号登录（admin / admin123）
2. 访问 `http://localhost:3200/admin/users`
3. 确认看到"创建用户"按钮和注册开关
4. 点击"创建用户"，填写信息，确认创建
5. 确认新用户出现在列表中
6. 切换注册开关，确认状态变化
7. 关闭注册后，访问登录页确认注册入口隐藏

- [ ] **步骤 6：Commit**

```bash
git add src/app/admin/users/page.tsx
git commit -m "feat: 管理后台新增创建用户和注册开关"
```

---

## 任务 8：端到端验证

- [ ] **步骤 1：完整流程验证**

1. 管理员登录 → 后台创建用户（student 角色）→ 退出 → 新用户登录成功
2. 管理员登录 → 后台创建用户（teacher 角色）→ 退出 → 新用户登录成功
3. 登录页注册新用户 → 自动登录 → 跳转 /play
4. 管理员关闭注册 → 登录页注册入口隐藏 → 注册 API 返回 403
5. 管理员开启注册 → 登录页注册入口恢复 → 注册 API 正常
6. 重复用户名注册 → 返回"用户名已被占用"
7. 密码过短注册 → 返回"密码至少需要 6 位"
8. 未登录访问 POST /api/admin/users → 返回 401
9. 非管理员登录后访问 POST /api/admin/users → 返回 403

- [ ] **步骤 2：Commit 最终验证**

```bash
git add -A
git commit -m "test: 用户管理功能端到端验证通过"
```

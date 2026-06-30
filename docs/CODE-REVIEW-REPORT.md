# 🔍 拾迹项目代码质量审查报告

**审查人**: Senior Developer (高级开发工程师)
**审查日期**: 2026-06-12
**项目**: 拾迹 (Xunji Heritage Trail) - 非遗文化地图互动平台
**技术栈**: Next.js 14 + TypeScript + SQLite + Tailwind CSS + Leaflet

---

## 📊 总体评分

| 维度 | 评分 | 说明 |
|------|------|------|
| **安全性** | ⭐⭐ (2/5) | 存在多个严重安全漏洞 |
| **代码质量** | ⭐⭐⭐ (3/5) | 基础扎实，但有架构问题 |
| **类型安全** | ⭐⭐⭐ (3/5) | 使用 TypeScript，但大量 `as any` |
| **可维护性** | ⭐⭐⭐ (3/5) | 结构清晰，但存在代码重复 |
| **性能** | ⭐⭐⭐⭐ (4/5) | 整体良好，有优化空间 |

---

## 🔴 严重问题 (CRITICAL) - 必须立即修复

### 1. JWT 签名验证完全绕过 ⚠️

**文件**: `src/lib/crypto.ts:40-67`

```typescript
export function verifySession(token: string): string | null {
  // ⚠️ 直接解码 payload，不验证签名！
  const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString());
  return payload.sub ?? null; // 任何人可伪造
}
```

**风险**: 攻击者可伪造任意 JWT 令牌，冒充包括管理员在内的任何用户。虽然存在 `verifySessionAsync()` 做了真正的签名验证，但**从未被调用**。

**修复方案**:
```typescript
import crypto from "node:crypto";

export function verifySession(token: string): string | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    
    // 真正验证签名
    const hmac = crypto.createHmac("sha256", getSecret());
    hmac.update(`${parts[0]}.${parts[1]}`);
    const expected = hmac.digest("base64url");
    if (expected !== parts[2]) return null;
    
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString());
    if (payload.exp && payload.exp * 1000 < Date.now()) return null;
    return payload.sub ?? null;
  } catch {
    return null;
  }
}
```

---

### 2. 客户端可伪造分数 ⚠️

**文件**: `src/app/api/answers/route.ts:38-39`

```typescript
// 直接信任客户端传来的分数
db.prepare(`INSERT INTO answers ...`).run(
  data.distanceKm,  // ⚠️ 客户端计算
  data.score,        // ⚠️ 客户端计算
);
```

**风险**: 项目有完整的 `calculateScore()` 函数 (`src/lib/score/scoring.ts`)，但从未在 API 中调用。用户可通过浏览器开发者工具提交任意 `score: 100` 刷分。

**修复方案**:
```typescript
import { calculateScore } from "@/lib/score/scoring";

// 在 answers/route.ts POST 中:
const question = db.prepare(
  "SELECT correct_lat, correct_lng FROM questions WHERE id = ?"
).get(data.questionId);

// 服务端重新计算，忽略客户端值
const result = calculateScore({
  submittedLat: data.submittedLat,
  submittedLng: data.submittedLng,
  correctLat: question.correct_lat,
  correctLng: question.correct_lng,
});
const score = result.score;
const distanceKm = result.distanceKm;
```

---

### 3. SQL 注入漏洞 ⚠️

**文件**: `src/app/api/rooms/start/route.ts:31` 和 `src/app/api/rooms/actions/route.ts:62`

```typescript
const filter = row.category_filter 
  ? `category = '${row.category_filter.replace(/'/g, "")}'` // ⚠️ 不安全
  : "status = 'approved'";
```

**风险**: `.replace(/'/g, "")` 不是安全的 SQL 转义，可通过其他方式注入。

**修复方案**:
```typescript
if (row.category_filter) {
  picked = db.prepare(
    "SELECT id FROM questions WHERE category = ? AND status = 'approved' ORDER BY RANDOM() LIMIT ?"
  ).all(row.category_filter, row.question_count);
} else {
  picked = db.prepare(
    "SELECT id FROM questions WHERE status = 'approved' ORDER BY RANDOM() LIMIT ?"
  ).all(row.question_count);
}
```

---

### 4. 硬编码默认密钥 ⚠️

**文件**: `src/lib/crypto.ts:8`

```typescript
const secret = process.env.SESSION_SECRET || "xunji-heritage-trail-dev-secret-change-in-production";
```

**风险**: 生产环境未设置 `SESSION_SECRET` 时，使用公开的硬编码密钥。

**修复方案**:
```typescript
function getSecret(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SESSION_SECRET must be set in production");
    }
    console.warn("[DEV] Using default session secret");
    return new TextEncoder().encode("xunji-dev-secret-only");
  }
  return new TextEncoder().encode(secret);
}
```

---

## 🟠 高优先级问题 (HIGH)

### 5. 登录 API 仅支持预设账号

**文件**: `src/app/api/auth/login/route.ts:29`

```typescript
const preset = verifyPresetLogin(parsed.data.account, parsed.data.password);
// ⚠️ 从未调用 verifyUserLogin()
```

**影响**: 通过 `/create` 页面注册的用户永远无法登录。

**修复方案**: 在 `login/route.ts` 中添加 `verifyUserLogin` 调用作为 fallback。

---

### 6. 明文密码存储在数据库和源码中

**文件**: `src/lib/auth.ts:17-42`

```typescript
const presetAccounts: PresetAccount[] = [
  { id: "admin-user", username: "admin", password: "admin123", ... }, // ⚠️ 硬编码
];
```

**影响**: 管理员密码 `admin123` 硬编码在源码中，每次启动都会重置。

**修复方案**: 
- 移除源码中的明文密码
- 使用环境变量或迁移脚本设置预置账户密码
- 移除数据库中的 `password` 列，只保留 `password_hash`

---

### 7. ensurePresetUsers() 在每个请求上执行

**文件**: `src/app/api/auth/me/route.ts:7`

```typescript
export async function GET() {
  ensurePresetUsers(); // ⚠️ 每次请求执行 3 条 INSERT + bcrypt
}
```

**影响**: 每次请求开销约 50-100ms。

**修复方案**: 将 `ensurePresetUsers()` 移到数据库初始化流程，或用内存标志位确保只执行一次。

---

## 🟡 中优先级问题 (MEDIUM)

### 8. XSS 风险 - dangerouslySetInnerHTML

**文件**: `src/app/index.tsx:207`, `src/app/login/page.tsx:326`

```typescript
<div dangerouslySetInnerHTML={{ __html: productionLandingMarkup }} />
```

**建议**: 将 CSS 移至模块 CSS，将 HTML 改为 JSX 组件。

---

### 9. 全局 CSS 通过 JS 注入，样式污染

**文件**: `src/app/index.tsx:3`

```typescript
const landingStyles = "*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }"
```

**影响**: 覆盖 Tailwind 默认样式，影响后续页面。

---

### 10. 大量 `as any` 类型断言

**文件**: 多个 rooms 相关路由

```typescript
const row = db.prepare("SELECT * FROM rooms WHERE id = ?").get(parsed.data.roomId) as any;
```

**建议**: 定义 `RoomRecord` 类型，使用 `schema.parse()` 运行时验证。

---

### 11. 重复代码 - CSS 变量和地图工具

**问题**: `pageStyle` 对象在 5 个文件中重复定义；地图初始化代码在 2 个文件中重复。

**建议**: 提取到 `src/lib/styles/theme.ts` 和 `src/lib/geo/map-utils.ts`。

---

### 12. 无全局用户状态管理

**问题**: 认证状态在 navbar、play、multi 等多处独立请求 `/api/auth/me`。

**建议**: 使用 React Context 或 Zustand 管理全局用户状态。

---

### 13. 排行榜泄露用户名

**文件**: `src/app/api/leaderboard/route.ts:39`

```typescript
username: row.username, // ⚠️ 泄露登录账号
```

**建议**: 只返回 `displayName`，不暴露 `username`。

---

### 14. 健康检查暴露系统敏感信息

**文件**: `src/app/api/health/route.ts`

返回详细的内存、CPU、PID 等信息，无需认证。

**建议**: 生产环境限制访问或返回简化状态。

---

### 15. Prisma 依赖声明但完全未使用

**文件**: `package.json`

```json
"@prisma/client": "^6.19.3",
"prisma": "^6.19.3",
```

**影响**: 白白增加 node_modules 体积。

**建议**: 移除未使用的依赖。

---

## 🟢 低优先级问题 (LOW)

### 16. 房间码使用 Math.random() -- 碰撞风险

**文件**: `src/app/api/rooms/route.ts:9`

```typescript
function makeRoomCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}
```

**建议**: 使用 `crypto.randomInt()` 并处理冲突重试。

---

### 17. JSON.parse 缺少异常处理

**文件**: 多个 rooms 相关路由

```typescript
const players: any[] = JSON.parse(row.players_json || "[]");
```

**建议**: 添加 try-catch 处理损坏的 JSON。

---

### 18. 无请求体大小限制

**问题**: 所有 `request.json()` 调用都没有限制 body 大小。

**建议**: 添加 body size 限制防止内存耗尽攻击。

---

### 19. province_progress 并发竞态

**文件**: `src/app/api/answers/route.ts:64-71`

**问题**: 在并发场景下，`questions_passed` 可能被重复计数。

**建议**: 使用数据库事务或乐观锁。

---

## 📋 修复优先级清单

| 优先级 | 问题 | 工作量 | 状态 |
|--------|------|--------|------|
| **P0** | JWT 签名验证 | 小 | ❌ 待修复 |
| **P0** | 服务端重新计算分数 | 小 | ❌ 待修复 |
| **P0** | SQL 注入修复 | 小 | ❌ 待修复 |
| **P0** | 生产环境强制 SESSION_SECRET | 小 | ❌ 待修复 |
| **P1** | 登录 API 支持普通用户 | 小 | ❌ 待修复 |
| **P1** | 移除明文密码 | 中 | ❌ 待修复 |
| **P1** | 添加 Error Boundary | 小 | ❌ 待修复 |
| **P2** | 首页改写为 JSX | 大 | ❌ 待修复 |
| **P2** | 提取共享代码 | 中 | ❌ 待修复 |
| **P2** | 全局状态管理 | 中 | ❌ 待修复 |
| **P3** | Navbar 移动端菜单 | 中 | ❌ 待修复 |
| **P3** | 统一使用 next/image | 小 | ❌ 待修复 |

---

## 💡 架构改进建议

### 1. 安全加固

```typescript
// src/lib/crypto.ts - 完整的同步验证
import crypto from "node:crypto";

export function verifySession(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  
  const hmac = crypto.createHmac("sha256", getSecret());
  hmac.update(`${parts[0]}.${parts[1]}`);
  if (hmac.digest("base64url") !== parts[2]) return null;
  
  const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString());
  if (payload.exp && payload.exp * 1000 < Date.now()) return null;
  return payload.sub ?? null;
}
```

### 2. 服务端评分

```typescript
// src/app/api/answers/route.ts
import { calculateScore } from "@/lib/score/scoring";

export async function POST(request: Request) {
  // ... 验证和获取题目 ...
  
  const result = calculateScore({
    submittedLat: data.submittedLat,
    submittedLng: data.submittedLng,
    correctLat: question.correct_lat,
    correctLng: question.correct_lng,
  });
  
  // 使用服务端计算的结果
  db.prepare(`INSERT INTO answers ...`).run(
    result.distanceKm,
    result.score,
    // ...
  );
}
```

### 3. 全局状态管理

```typescript
// src/lib/store/user.ts
import { create } from 'zustand';

interface UserStore {
  user: CurrentUser | null;
  loading: boolean;
  fetchUser: () => Promise<void>;
}

export const useUserStore = create<UserStore>((set) => ({
  user: null,
  loading: true,
  fetchUser: async () => {
    try {
      const res = await fetch('/api/auth/me');
      const data = await res.json();
      set({ user: data.data?.user ?? null, loading: false });
    } catch {
      set({ user: null, loading: false });
    }
  },
}));
```

---

## ✅ 项目亮点

尽管存在上述问题，项目也有不少值得肯定的地方：

1. **完善的 Zod 验证**: 所有 API 输入都有 schema 验证
2. **统一的响应格式**: `ok()` / `fail()` 工具函数
3. **清晰的目录结构**: App Router 组织合理
4. **好的设计系统**: CSS 变量定义了完整的色彩体系
5. **完善的速率限制**: 登录端点有防暴力破解保护
6. **详细的健康检查**: 包含数据库延迟和内存监控

---

## 🎯 总结

项目功能完整，基础架构扎实，但在**安全性**方面存在严重缺陷。建议团队：

1. **立即修复** P0 级别的安全漏洞（JWT 签名、SQL 注入、分数伪造）
2. **本周内**完成 P1 级别修复（登录支持、明文密码清理）
3. **规划** P2/P3 级别的架构优化

---

**审查完成**: 2026-06-12
**下次审查建议**: 修复 P0/P1 问题后进行复查

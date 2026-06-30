# 寻迹 — 架构评审报告

> **评审日期**: 2026-06-12  
> **评审范围**: 全系统架构、代码质量、安全性、可扩展性  
> **当前阶段**: 早期产品（单体架构，小团队）

---

## 一、系统现状总览

### 技术栈

| 层次 | 技术选型 | 评价 |
|------|----------|------|
| 框架 | Next.js 14 (App Router) | ✅ 主流全栈框架，Server Components 减少客户端 JS |
| 语言 | TypeScript (strict) | ✅ 类型安全，减少运行时错误 |
| 数据库 | SQLite (better-sqlite3) | ⚠️ 适合早期，但存在扩展天花板 |
| 状态管理 | Zustand | ✅ 轻量级，适合游戏状态 |
| 地图 | Leaflet | ✅ 成熟的地图库 |
| 认证 | JWT (jose) + bcrypt | ✅ 轻量级，无外部依赖 |
| 部署 | PM2 + Nginx | ✅ 单服务器部署成熟方案 |
| 测试 | Playwright (E2E) | ⚠️ 缺少单元测试和集成测试 |

### 架构模式

```
┌─────────────────────────────────────────────────────────┐
│                    客户端 (Browser)                       │
│  Next.js App Router + React + Leaflet + Zustand          │
└──────────────────────┬──────────────────────────────────┘
                       │ HTTP/REST
┌──────────────────────▼──────────────────────────────────┐
│                API 层 (Route Handlers)                    │
│  /api/auth  /api/questions  /api/answers  /api/rooms     │
│  /api/admin /api/leaderboard /api/heritage /api/health   │
└──────────────────────┬──────────────────────────────────┘
                       │ 直接调用
┌──────────────────────▼──────────────────────────────────┐
│                业务逻辑层 (lib/)                          │
│  auth.ts  scoring.ts  distance.ts  rate-limit.ts         │
└──────────────────────┬──────────────────────────────────┘
                       │ 同步调用
┌──────────────────────▼──────────────────────────────────┐
│              数据层 (SQLite + better-sqlite3)              │
│  users  questions  answers  rooms  province_progress     │
└─────────────────────────────────────────────────────────┘
```

---

## 二、架构优势（做得好的地方）

### 2.1 服务端评分 — 防作弊设计 ✅

```typescript
// src/app/api/answers/route.ts:29-35
// 服务端重新计算分数，忽略客户端发来的值
const calculated = calculateScore({
  submittedLat: data.submittedLat,
  submittedLng: data.submittedLng,
  correctLat: question.correct_lat,
  correctLng: question.correct_lng,
});
```

**评价**: 这是正确的安全设计。客户端只提交坐标，服务端计算距离和分数，杜绝了篡改分数的可能性。

### 2.2 统一 API 响应格式 ✅

```typescript
// src/lib/api/response.ts
{ code: 200, data: T, meta: { request_id: UUID } }  // 成功
{ code: 400, error: { type, message, field? }, meta } // 失败
```

**评价**: 统一的响应格式 + request_id 追踪，是良好的 API 设计实践。

### 2.3 Zod 输入验证 ✅

```typescript
// src/lib/api/schemas.ts
export const submitAnswerSchema = z.object({
  questionId: z.string().min(1),
  submittedLat: z.number().min(-90).max(90),
  submittedLng: z.number().min(-180).max(180),
  // ...
});
```

**评价**: 所有 API 入口使用 Zod 验证，类型安全且错误信息清晰。

### 2.4 安全中间件 ✅

- X-Content-Type-Options: nosniff
- X-Frame-Options: DENY
- Content-Security-Policy 完整
- Nginx 层限流 (20r/s API, 5r/m 登录)

### 2.5 数据库 WAL 模式 ✅

```typescript
globalForDb.xunjiDb.pragma("journal_mode = WAL");
```

**评价**: WAL 模式显著提升 SQLite 并发读写性能，适合 Web 应用。

---

## 三、架构风险与问题

### 🔴 严重问题（需要立即关注）

#### 3.1 SQLite + PM2 Cluster 模式不兼容

**问题**: `ecosystem.config.optimized.cjs` 配置了 Cluster 模式（多进程），但 SQLite 是单写入者数据库。

```javascript
// ecosystem.config.optimized.cjs:69
instances: getInstances(),  // 可能 >1
exec_mode: "cluster",
```

**风险**:
- 多个进程同时写入 SQLite 会导致 `SQLITE_BUSY` 错误
- WAL 模式只能缓解读并发，写入仍然是串行的
- 在高并发写入场景（如多人对战同时提交答案）下会出现数据库锁定

**影响**: 生产环境数据丢失或服务不可用

**建议方案**:

| 方案 | 复杂度 | 改动范围 | 推荐度 |
|------|--------|----------|--------|
| **A. 改为 Fork 模式** | 低 | 仅改 PM2 配置 | ⭐⭐⭐⭐⭐ |
| B. 引入 better-sqlite3 WAL + busy_timeout | 低 | 改数据库初始化 | ⭐⭐⭐⭐ |
| C. 迁移到 PostgreSQL | 高 | 全面重构 | ⭐⭐ |

**推荐方案 A** — 当前用户规模下，Fork 模式 + Nginx 限流已经足够。Cluster 模式的收益（多核利用）远小于 SQLite 写冲突的风险。

#### 3.2 内存限流器在多进程/重启后失效

**问题**: `rate-limit.ts` 使用内存 `Map` 存储限流状态。

```typescript
// src/lib/rate-limit.ts:6
const store = new Map<string, RateLimitEntry>();
```

**风险**:
- PM2 重启后限流状态清零，攻击者可以绕过限制
- 如果使用 Cluster 模式，每个进程有独立的限流器，限流形同虚设
- 内存泄漏风险（虽然有清理机制，但高流量下 Map 可能无限增长）

**影响**: 安全防护失效

**建议**: 当前阶段可接受，但需在以下情况升级为 Redis：
- 用户量 > 1000 DAU
- 出现 DDoS 攻击
- 迁移到多服务器部署

#### 3.3 认证 Cookie 缺少安全属性

**问题**: 认证 Cookie 没有设置关键安全属性。

```typescript
// src/lib/auth.ts - createSessionCookie
// 只返回 token 字符串，Cookie 属性在 login route 中设置
```

**需要确认**:
- [ ] `HttpOnly: true` — 防止 XSS 读取
- [ ] `Secure: true` — 仅 HTTPS 传输
- [ ] `SameSite: Strict` — 防止 CSRF
- [ ] `Max-Age` 设置 — 会话过期

**风险**: 如果缺少这些属性，攻击者可以通过 XSS 或 CSRF 窃取会话。

---

### 🟡 中等问题（建议近期改进）

#### 3.4 数据库迁移策略脆弱

**问题**: 当前的"轻量级自迁移"基于 `PRAGMA table_info` 检查列是否存在。

```typescript
// src/lib/db/sqlite.ts:212-228
function migrateUsers(db: Database.Database) {
  const columns = db.prepare("PRAGMA table_info(users)").all();
  if (!columns.some((column) => column.name === "role")) {
    db.prepare("ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'student'").run();
  }
  // ...
}
```

**风险**:
- 只支持 `ADD COLUMN`，不支持删除列、重命名列、修改约束
- 没有版本号追踪，无法知道当前数据库处于哪个迁移版本
- 多人协作时容易冲突（两个人同时添加不同的列）
- 回滚不可能

**建议**:
1. 引入简单的迁移版本表：`CREATE TABLE IF NOT EXISTS _migrations (version INTEGER PRIMARY KEY, applied_at TEXT)`
2. 每次迁移递增版本号
3. 支持 `up()` 和 `down()` 两个方向

#### 3.5 房间状态管理使用 JSON 字符串

**问题**: `rooms` 表的玩家列表和题目列表存储为 JSON 字符串。

```sql
-- rooms 表
question_ids_json TEXT,  -- JSON 数组
players_json TEXT        -- JSON 数组
```

**风险**:
- 无法对 JSON 内容建索引
- 每次更新都需要读取 → 解析 → 修改 → 序列化 → 写入
- 并发更新时容易丢失数据（后写入的覆盖先写入的）
- 无法使用 SQL 查询玩家信息

**建议**:
```sql
-- 拆分为关联表
CREATE TABLE room_players (
  room_id TEXT REFERENCES rooms(id),
  user_id TEXT REFERENCES users(id),
  is_host INTEGER DEFAULT 0,
  score INTEGER DEFAULT 0,
  ready INTEGER DEFAULT 0,
  joined_at TEXT DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (room_id, user_id)
);

CREATE TABLE room_questions (
  room_id TEXT REFERENCES rooms(id),
  question_id TEXT REFERENCES questions(id),
  round_number INTEGER,
  PRIMARY KEY (room_id, round_number)
);
```

#### 3.6 缺少日志和可观测性

**问题**: 当前没有结构化日志，只有 PM2 的 console 输出。

**风险**:
- 生产环境出问题时无法定位原因
- 没有请求追踪（虽然有 request_id，但没有写入日志）
- 没有性能指标（响应时间、错误率）

**建议**:
1. 引入轻量级日志库（如 `pino`）
2. 记录关键操作：登录、答题、房间操作
3. 错误日志包含 request_id 和上下文

#### 3.7 API 路由缺少错误边界

**问题**: API 路由没有统一的错误处理，如果 `getDb()` 或 SQL 查询抛出异常，会返回 500 错误且没有有意义的信息。

```typescript
// 如果这里抛出异常，用户看到的是 500 错误
const rows = getDb()
  .prepare(`SELECT * FROM questions WHERE ${where.join(" AND ")} ORDER BY RANDOM() LIMIT ?`)
  .all(...params);
```

**建议**: 创建一个错误处理包装器：

```typescript
// src/lib/api/with-error-handling.ts
export function withErrorHandling(handler: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    try {
      return await handler(req);
    } catch (error) {
      console.error(`[${requestId}] Unhandled error:`, error);
      return fail(500, "INTERNAL_ERROR", "服务器内部错误");
    }
  };
}
```

---

### 🟢 轻微问题（长期优化）

#### 3.8 缺少单元测试

**现状**: 只有 4 个 E2E 测试文件，没有单元测试。

**影响**:
- 修改评分算法、距离计算等核心逻辑时无法快速验证
- CI/CD 流程慢（E2E 测试耗时长）

**建议优先级**:
1. `scoring.ts` — 评分算法的边界条件测试
2. `distance.ts` — 距离计算的精度测试
3. `rate-limit.ts` — 限流逻辑测试
4. API schemas — Zod 验证规则测试

#### 3.9 前端状态管理可优化

**问题**: 游戏状态（房间、答题进度）同时存在于 Zustand 和服务端，容易出现不一致。

**建议**: 
- 房间状态：以服务端为准，前端只做展示
- 答题状态：本地暂存，提交后以服务端响应为准
- 考虑使用 SWR 或 React Query 进行数据同步

#### 3.10 静态资源管理

**问题**: `public/` 目录直接存放图片和视频，没有 CDN 或对象存储。

**影响**:
- 服务器带宽压力大
- 图片没有优化（WebP 转换、懒加载）
- 视频文件（jieshao.mp4）直接从服务器加载

**建议**:
1. 短期：使用 Next.js Image 组件自动优化
2. 中期：迁移到对象存储（如腾讯云 COS）+ CDN

---

## 四、安全审计

### 4.1 已实施的安全措施 ✅

| 措施 | 状态 | 说明 |
|------|------|------|
| 服务端评分 | ✅ | 防止客户端篡改分数 |
| Zod 输入验证 | ✅ | 防止恶意输入 |
| bcrypt 密码哈希 | ✅ | 12 轮 salt |
| JWT 会话 | ✅ | 7 天过期 |
| CSP 安全头 | ✅ | 防止 XSS |
| Nginx 限流 | ✅ | 防止暴力攻击 |
| SQL 参数化查询 | ✅ | 防止 SQL 注入 |

### 4.2 需要修复的安全问题 🔴

#### 4.2.1 预设账户密码硬编码

```typescript
// src/lib/auth.ts:17-42
const presetAccounts: PresetAccount[] = [
  { id: "demo-user", username: "demo", password: "student123", ... },
  { id: "teacher-chen", username: "teacher", password: "teacher123", ... },
  { id: "admin-user", username: "admin", password: "admin123", ... },
];
```

**风险**: 默认密码在代码中明文存储，如果代码泄露，攻击者可以直接登录管理员账户。

**建议**:
1. 使用环境变量存储默认密码
2. 首次登录强制修改密码
3. 或者完全移除预设账户，改为初始化脚本

#### 4.2.2 普通用户密码明文存储

```typescript
// src/lib/auth.ts:135
const row = db.prepare("SELECT id, password_hash, password FROM users WHERE username = ?").get(username);
```

**风险**: `password` 字段仍然存储明文密码（虽然有迁移逻辑，但旧数据可能未迁移）。

**建议**: 运行一次性脚本清理所有明文密码：
```sql
UPDATE users SET password = NULL WHERE password_hash IS NOT NULL;
```

#### 4.2.3 CORS 配置缺失

**问题**: 没有看到 CORS 配置。如果未来有跨域请求（如移动端 API），需要配置。

**当前状态**: 因为前后端同源，暂无风险。但需要在未来添加移动端时配置。

#### 4.2.4 CSP 允许 unsafe-inline 和 unsafe-eval

```typescript
// src/middleware.ts:16
"script-src 'self' 'unsafe-inline' 'unsafe-eval'",
```

**风险**: `unsafe-eval` 允许 `eval()` 执行，可能被 XSS 攻击利用。

**原因**: Next.js 开发模式需要这些权限。

**建议**: 生产环境使用更严格的 CSP（需要 nonce 或 hash）。

---

## 五、性能分析

### 5.1 数据库性能

| 操作 | 当前实现 | 性能影响 | 优化建议 |
|------|----------|----------|----------|
| 获取题目列表 | `ORDER BY RANDOM() LIMIT ?` | 🟡 中等 | RANDOM() 在大表上慢，可改为预生成随机种子 |
| 排行榜查询 | `ORDER BY total_score DESC` | ✅ 已有索引 | 无 |
| 答题后更新 | 多条 UPDATE 语句 | 🟡 中等 | 可合并为单个事务 |
| 省份进度更新 | 子查询 + UPDATE | 🟡 中等 | 可用触发器或应用层计算 |

### 5.2 API 响应时间估算

| 端点 | 预估响应时间 | 瓶颈 |
|------|-------------|------|
| GET /api/questions | 10-50ms | SQLite 查询 |
| POST /api/answers | 20-100ms | 多表更新 |
| GET /api/leaderboard | 5-20ms | 简单查询 |
| POST /api/rooms/start | 50-200ms | 随机选题 + 状态更新 |
| GET /api/heritage/graph | 100-500ms | 数据量大 |

### 5.3 前端性能

**问题**: 没有看到代码分割或懒加载的配置。

**建议**:
1. 使用 `next/dynamic` 懒加载重型组件（如地图）
2. 图片使用 `next/image` 自动优化
3. 考虑 Service Worker 缓存静态资源

---

## 六、可扩展性评估

### 6.1 当前架构的天花板

| 维度 | 当前能力 | 瓶颈 | 突破方案 |
|------|----------|------|----------|
| **并发用户** | ~100 DAU | SQLite 写入锁 | 迁移 PostgreSQL |
| **数据量** | ~10K 题目 | 单机存储 | 对象存储 + CDN |
| **多人对战** | 房间轮询 | 无 WebSocket | 引入 Socket.io |
| **部署** | 单服务器 | 单点故障 | 容器化 + 负载均衡 |
| **团队** | 1-3 人 | 代码耦合 | 模块化拆分 |

### 6.2 演进路线图

```
Phase 1 (当前)          Phase 2 (1000 DAU)         Phase 3 (10K+ DAU)
┌──────────────┐       ┌──────────────────┐       ┌──────────────────┐
│ SQLite       │       │ PostgreSQL       │       │ PostgreSQL       │
│ 单进程       │  ──>  │ PM2 Fork         │  ──>  │ 容器化 (Docker)  │
│ 内存限流     │       │ Redis 限流       │       │ K8s 编排         │
│ 单服务器     │       │ CDN 静态资源     │       │ 微服务拆分       │
│ 轮询         │       │ WebSocket        │       │ 消息队列         │
└──────────────┘       └──────────────────┘       └──────────────────┘
```

---

## 七、架构决策记录 (ADR)

### ADR-001: 保持 SQLite 而非迁移 PostgreSQL

**Status**: Proposed  
**Date**: 2026-06-12

#### Context
当前系统使用 SQLite 作为主数据库。需要评估是否应该迁移到 PostgreSQL。

#### Decision
**保持 SQLite**，直到遇到以下任一条件：
- DAU > 500
- 需要多服务器部署
- 需要复杂事务（跨表一致性）

#### Consequences
**正面**:
- 零运维成本，不需要数据库管理员
- 单文件备份，简单可靠
- 嵌入式部署，无网络延迟

**负面**:
- 无法水平扩展
- 写入并发受限
- 缺少高级特性（如 JSONB、全文搜索）

---

### ADR-002: PM2 使用 Fork 模式而非 Cluster 模式

**Status**: Proposed  
**Date**: 2026-06-12

#### Context
当前 `ecosystem.config.optimized.cjs` 配置了 Cluster 模式，但 SQLite 不支持多进程并发写入。

#### Decision
**改为 Fork 模式**（单实例），通过 Nginx 限流和缓存来提升性能。

#### Consequences
**正面**:
- 避免 SQLite 写入冲突
- 简化调试和日志
- 内存使用更可控

**负面**:
- 无法利用多核 CPU
- 单进程瓶颈

**缓解措施**: 当前用户规模下，单进程 + SQLite 已经足够。未来需要扩展时再考虑 PostgreSQL + Cluster。

---

### ADR-003: 引入结构化日志

**Status**: Proposed  
**Date**: 2026-06-12

#### Context
当前系统没有结构化日志，生产环境问题难以定位。

#### Decision
引入 `pino` 作为日志库，记录以下事件：
- 所有 API 请求（method, path, status, duration）
- 认证事件（登录、登出、token 过期）
- 数据库操作异常
- 业务事件（答题、房间操作）

#### Consequences
**正面**:
- 生产环境问题可追踪
- 性能瓶颈可分析
- 安全事件可审计

**负面**:
- 增加少量性能开销
- 需要日志存储和分析工具

---

### ADR-004: 房间状态管理重构

**Status**: Proposed  
**Date**: 2026-06-12

#### Context
当前房间的玩家列表和题目列表存储为 JSON 字符串，存在并发更新丢失数据的风险。

#### Decision
拆分为关联表 `room_players` 和 `room_questions`，使用外键约束保证数据一致性。

#### Consequences
**正面**:
- 支持并发更新
- 可以用 SQL 查询玩家信息
- 数据结构更清晰

**负面**:
- 需要数据迁移
- 查询需要 JOIN
- 增加数据库复杂度

---

## 八、优先级排序

### P0 — 立即修复（本周）

1. **🔴 PM2 改为 Fork 模式** — 避免 SQLite 写入冲突
2. **🔴 清理明文密码** — 运行 `UPDATE users SET password = NULL WHERE password_hash IS NOT NULL`
3. **🔴 确认 Cookie 安全属性** — 检查 HttpOnly、Secure、SameSite

### P1 — 短期改进（2 周内）

4. **🟡 添加错误边界** — 统一的 API 错误处理
5. **🟡 添加基础单元测试** — 评分算法、距离计算
6. **🟡 引入结构化日志** — pino 或类似库

### P2 — 中期优化（1-2 月）

7. **🟢 房间状态重构** — JSON 字段改为关联表
8. **🟢 数据库迁移系统** — 版本号追踪
9. **🟢 前端性能优化** — 代码分割、图片优化

### P3 — 长期规划（3-6 月）

10. **🟢 WebSocket 实时对战** — 替代轮询
11. **🟢 CDN + 对象存储** — 静态资源分离
12. **🟢 容器化部署** — Docker + CI/CD

---

## 九、总结

### 整体评价

**寻迹**是一个架构设计良好的早期产品。技术选型务实（Next.js + SQLite），核心安全设计正确（服务端评分、输入验证），代码结构清晰（lib/ 分层）。

主要风险集中在**数据库层面**：
- SQLite 的扩展天花板
- JSON 字段的并发问题
- 迁移策略的脆弱性

这些问题在当前阶段（< 100 DAU）不会暴露，但需要在用户增长前解决。

### 架构健康度评分

| 维度 | 评分 | 说明 |
|------|------|------|
| **安全性** | 8/10 | 核心安全措施到位，细节需完善 |
| **可维护性** | 7/10 | 代码结构清晰，但缺少测试 |
| **可扩展性** | 5/10 | SQLite 限制了水平扩展 |
| **可观测性** | 3/10 | 缺少日志和监控 |
| **文档** | 6/10 | 有 CLAUDE.md，但缺少架构文档 |
| **综合** | 6.5/10 | 良好的早期架构，需要逐步演进 |

---

## 附录：C4 架构图

### 系统上下文图 (Level 1)

```
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│   ┌──────────┐     ┌──────────────────────┐     ┌────────┐ │
│   │  学生用户 │────>│                      │     │ IHChina│ │
│   └──────────┘     │                      │<────│ 非遗网 │ │
│                    │    寻迹平台           │     └────────┘ │
│   ┌──────────┐     │  (Next.js 全栈应用)   │                │
│   │  教师用户 │────>│                      │     ┌────────┐ │
│   └──────────┘     │                      │────>│ AI 图片 │ │
│                    │                      │     │ 生成   │ │
│   ┌──────────┐     │                      │     └────────┘ │
│   │  管理员  │────>│                      │                │
│   └──────────┘     └──────────────────────┘                │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 容器图 (Level 2)

```
┌─────────────────────────────────────────────────────────────┐
│                        寻迹平台                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │                  Next.js 应用服务器                    │   │
│  │  ┌────────────┐  ┌────────────┐  ┌────────────┐      │   │
│  │  │  页面渲染   │  │  API 路由   │  │  中间件    │      │   │
│  │  │  (SSR/SSG)  │  │ (17 个端点) │  │  (安全头)  │      │   │
│  │  └────────────┘  └────────────┘  └────────────┘      │   │
│  └──────────────────────────────────────────────────────┘   │
│                           │                                  │
│                           ▼                                  │
│  ┌──────────────────────────────────────────────────────┐   │
│  │                  SQLite 数据库                         │   │
│  │  users | questions | answers | rooms | province_progress│  │
│  └──────────────────────────────────────────────────────┘   │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │                  外部服务                               │   │
│  │  IHChina API | AI 图片生成 | Leaflet 地图瓦片           │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

---

*本报告由软件架构师 Agent 生成，基于对代码库的全面分析。如有疑问，欢迎讨论具体的技术决策。*

# 用户管理 + 3D 漆扇工坊设计文档

**日期：** 2026-06-22
**状态：** 已批准

---

## 一、项目背景

寻迹 · Heritage Trail 平台当前存在两个功能缺口：

1. **用户管理**：管理员无法在后台创建用户，用户也无法自行注册。系统仅靠 3 个预设账号（demo/teacher/admin）运行，无法支持实际多用户场景。
2. **漆扇工坊**：现有 `/qishan` 页面通过 fetch HTML 注入方式渲染 2D Canvas 水拓模拟，沉浸感不足，且 HTML 注入方案存在 CSP 风险和样式冲突问题。

---

## 二、需求总结

### 需求 1：用户管理功能

- **管理员创建用户**：管理后台新增"创建用户"功能，可指定用户名、显示名、密码、角色
- **用户自行注册**：登录页新增注册入口，开放注册（默认角色 student）
- **注册开关**：管理员可在后台切换"是否启用注册功能"，通过数据库 settings 表持久化

### 需求 2：3D 漆扇工坊

- 使用 three.js 将漆扇工坊改为 3D 沉浸体验
- 完整复刻现有 5 步流程：选扇型 → 调漆色 → 水拓成纹 → 添加装饰 → 下载成品
- 融入项目路由 `/qishan`，替换现有 HTML 注入方案

---

## 三、技术设计

### 3.1 用户管理 — 数据库变更

#### 新增 settings 表

```sql
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
```

初始数据：`('registration_enabled', 'true')`

#### users 表

无需结构变更，现有表已包含所有必要字段（username, display_name, role, password_hash）。

### 3.2 用户管理 — API 设计

#### 注册 API

- **路由：** `POST /api/auth/register`
- **权限：** 公开（检查注册开关）
- **请求体：** `{ username: string, password: string, displayName: string }`
- **流程：**
  1. 检查 `settings.registration_enabled` 是否为 `"true"`，否则返回 403
  2. Zod 校验输入（用户名 3-20 字符，密码 6+ 字符，显示名 1-50 字符）
  3. 检查用户名唯一性（UNIQUE 约束）
  4. bcrypt 哈希密码
  5. INSERT 用户（role 默认 `student`，id 用 UUID）
  6. 签发 JWT Cookie
  7. 返回用户信息
- **速率限制：** 同 IP 每 15 分钟最多 5 次注册

#### 管理员创建用户 API

- **路由：** `POST /api/admin/users`
- **权限：** requireAdmin
- **请求体：** `{ username: string, displayName: string, password: string, role?: string }`
- **流程：**
  1. 管理员权限校验
  2. Zod 校验输入
  3. 检查用户名唯一性
  4. bcrypt 哈希密码
  5. INSERT 用户（role 可指定 admin/teacher/student，默认 student）
  6. 返回新用户信息

#### 系统设置 API

- **路由：** `GET /api/settings` + `PATCH /api/settings`
- **GET 权限：** 公开（仅返回 registration_enabled，不暴露敏感配置）
- **PATCH 权限：** requireAdmin
- **PATCH 请求体：** `{ registrationEnabled: boolean }`
- **流程：** UPSERT 到 settings 表

### 3.3 用户管理 — UI 变更

#### 登录页 (`/login`)

- 底部新增"注册账号"区域，与登录表单切换
-将“非遗库跳转按钮取消
- 注册表单字段：用户名、密码、确认密码、显示名
- 页面加载时 `GET /api/settings` 获取注册开关
- 注册关闭时隐藏注册入口，显示"注册功能已暂时关闭"
- 注册成功后自动登录并跳转 `/play`

#### 管理后台 (`/admin/users`)

- 顶部新增"创建用户"按钮，点击弹出模态表单
- 表单字段：用户名、显示名、密码、角色（下拉选择）
- 顶部新增注册开关切换器（开/关按钮），实时调用 PATCH API
- 用户列表保持现有样式，新增用户后自动刷新

### 3.4 用户管理 — 新增文件清单

| 文件 | 类型 | 职责 |
|------|------|------|
| `src/app/api/auth/register/route.ts` | API | 用户注册接口 |
| `src/app/api/settings/route.ts` | API | 系统设置读写接口 |
| `src/lib/settings.ts` | 模块 | settings 表读写辅助函数 |
| `src/lib/api/schemas.ts` | 修改 | 新增 `registerSchema`、`adminCreateUserSchema` |
| `src/lib/db/sqlite.ts` | 修改 | 迁移新增 settings 表 + 初始数据 |
| `src/app/login/page.tsx` | 修改 | 新增注册表单 UI |
| `src/app/admin/users/page.tsx` | 修改 | 新增创建用户按钮 + 注册开关 |

### 3.5 3D 漆扇工坊 — 技术方案

#### 依赖新增

- `three` (核心 3D 库)
- `@types/three` (TypeScript 类型)

#### 文件结构

| 文件 | 职责 |
|------|------|
| `src/components/qishan/qishan-3d-client.tsx` | 主组件，管理步骤状态和流程编排 |
| `src/components/qishan/qishan-scene.ts` | three.js 场景：扇子模型、水面、灯光、相机 |
| `src/components/qishan/qishan-shaders.ts` | 水拓着色器（顶点+片段着色器代码） |
| `src/components/qishan/qishan-controls.tsx` | 控制面板 UI（扇型/漆色/装饰/下载按钮） |
| `src/app/qishan/page.tsx` | 修改为引用 3D 组件 |

#### 3D 场景设计

**场景元素：**

- **扇子模型**：程序化生成，支持三种扇型
  - 圆形扇：CylinderGeometry 扇面 + 扇柄
  - 方形扇：BoxGeometry 扇面 + 扇柄
  - 椭圆扇：缩放的 CylinderGeometry + 扇柄
- **水面平面**：PlaneGeometry，使用 ShaderMaterial 实现水拓效果
- **漆色粒子**：Points 粒子系统，模拟漆液滴入水面的扩散
- **装饰几何体**：边框（TorusGeometry）、流苏（CylinderGeometry 组合）
- **灯光**：环境光 + 方向光 + 点光源（模拟工坊照明）
- **相机**：PerspectiveCamera，OrbitControls 交互

**水拓着色器原理：**

```glsl
// 片段着色器核心逻辑
- 使用 noise() 函数生成基础水纹
- uniform float uTime 驱动动画
- uniform vec3 uPaintColor 接收当前漆色
- 多层 noise 叠加模拟流体扩散
- 输出到扇面纹理（RenderToTexture）
```

#### 5 步流程实现

**Step 1: 选扇型**
- UI：三个按钮（圆形/方形/椭圆），带图标预览
- 3D：切换扇子模型几何体，带过渡动画

**Step 2: 调漆色**
- UI：色板（8 种传统漆色：朱红、靛蓝、墨黑、金黄、翡翠、赭石、胭脂、雪青）
- 3D：选中的颜色高亮，可多选（最多 3 种）

**Step 3: 水拓成纹**
- UI：提示"点击水面滴漆"，清除按钮
- 3D：点击水面平面 → 在点击位置生成漆色粒子 → 着色器扩散动画 → 实时更新扇面纹理

**Step 4: 添加装饰**
- UI：边框选项（金/银/铜）、流苏选项（颜色选择）
- 3D：实时在扇子模型上附加装饰几何体

**Step 5: 下载成品**
- UI：下载按钮
- 3D：`renderer.domElement.toDataURL('image/png')` → 触发下载

#### 与项目融合

- 路由 `/qishan` 保持不变
- 导航栏链接保持不变
- 首页入口保持不变
- 替换 `QishanClient` 组件为 `Qishan3DClient`
- 保留 `public/qishan/index.html` 作为备份（不删除）

---

## 四、安全考虑

### 4.1 注册安全

- 注册接口速率限制：同 IP 每 15 分钟 5 次
- 用户名唯一性约束（数据库 UNIQUE + 应用层检查）
- 密码 bcrypt 哈希（12 轮盐值）
- Zod 输入校验防止注入
- 注册开关可紧急关闭

### 4.2 管理员安全

- 创建用户接口 requireAdmin 校验
- 角色指定仅限 admin/teacher/student
- 设置修改接口 requireAdmin 校验

---

## 五、测试验证

### 5.1 用户管理验证

1. 管理员登录 → 后台创建用户 → 新用户可登录
2. 登录页注册新用户 → 自动登录 → 跳转 /play
3. 管理员关闭注册 → 登录页注册入口隐藏 → 注册 API 返回 403
4. 管理员开启注册 → 注册入口恢复
5. 重复用户名注册 → 返回错误提示
6. 密码过短注册 → Zod 校验拦截

### 5.2 3D 漆扇工坊验证

1. 访问 `/qishan` → 3D 场景加载
2. 切换扇型 → 模型实时变化
3. 选择漆色 → 色板高亮
4. 点击水面 → 漆色扩散动画
5. 添加装饰 → 3D 模型更新
6. 点击下载 → PNG 文件下载
7. OrbitControls 旋转/缩放正常

---

## 六、实现顺序

1. **数据库**：settings 表迁移 + 初始数据
2. **后端 API**：settings → register → admin create user
3. **前端 UI**：登录页注册 → 管理后台创建用户 + 开关
4. **验证用户管理**：端到端测试
5. **3D 依赖**：安装 three + @types/three
6. **3D 场景**：qishan-scene → shaders → controls → client
7. **页面替换**：qishan/page.tsx 引用 3D 组件
8. **验证 3D 工坊**：端到端测试

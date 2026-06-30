/**
 * Zod 校验 Schema 模块
 *
 * 定义所有 API 请求的数据验证规则：
 * - 登录验证：账号和密码非空
 * - 题目验证：完整的题目字段校验
 * - 答案验证：提交答案的字段校验
 * - 管理员操作：用户更新验证
 * - 房间创建：游戏房间参数校验
 * - 分页参数：统一分页格式
 *
 * 设计说明：
 * 1. 使用 Zod 进行运行时类型检查，弥补 TypeScript 编译时检查的不足
 * 2. 提供中文错误提示，提升用户体验
 * 3. 使用 trim() 自动去除字符串首尾空格
 * 4. 使用 coerce 将字符串参数自动转换为数字
 */

import { z } from "zod";

// ── 登录验证 Schema ─────────────────────────────────────────
/**
 * 登录请求验证
 * - account: 账号（去除首尾空格）
 * - password: 密码
 */
export const loginSchema = z.object({
  account: z.string().trim().min(1, "请输入账号"),
  password: z.string().min(1, "请输入密码"),
});

// ── 题目验证 Schema ─────────────────────────────────────────
/**
 * 创建题目请求验证
 * 包含题目所有必填字段的校验规则
 */
export const createQuestionSchema = z.object({
  /** 题目标题 */
  title: z.string().trim().min(1, "请输入标题"),
  /** 非遗项目名称 */
  heritageName: z.string().trim().min(1, "请输入遗产名称"),
  /** 项目类别 */
  category: z.string().trim().min(1, "请选择分类"),
  /** 专题分类（默认 heritage） */
  topic: z.string().trim().optional().default("heritage"),
  /** 难度等级（1-5，默认 2） */
  difficulty: z.number().int().min(1).max(5).optional().default(2),
  /** 正确答案纬度（-90 到 90） */
  correctLat: z.number().min(-90).max(90),
  /** 正确答案经度（-180 到 180） */
  correctLng: z.number().min(-180).max(180),
  /** 所在省份 */
  province: z.string().trim().min(1, "请输入省份"),
  /** 省份行政代码 */
  provinceCode: z.string().trim().min(1, "请输入省份代码"),
  /** 所属大区 */
  region: z.string().trim().min(1, "请输入地区"),
  /** 所在城市 */
  city: z.string().trim().min(1, "请输入城市"),
  /** AI 生成的题目图片 URL */
  aiImageUrl: z.string().trim().min(1, "请上传图片"),
  /** 图片生成提示词 */
  prompt: z.string().trim().min(1, "请输入提示语"),
  /** 给用户的提示信息 */
  hint: z.string().trim().min(1, "请输入提示"),
  /** 文化背景内容 */
  cultureContent: z.string().trim().min(1, "请输入文化内容"),
});

// ── 答案验证 Schema ─────────────────────────────────────────
/**
 * 提交答案请求验证
 * 支持单人和多人两种模式的字段
 */
export const submitAnswerSchema = z.object({
  /** 题目 ID */
  questionId: z.string().trim().min(1, "缺少题目 ID"),
  /** 用户提交的纬度（旧字段） */
  submittedLat: z.number().min(-90).max(90).optional(),
  /** 用户提交的经度（旧字段） */
  submittedLng: z.number().min(-180).max(180).optional(),
  /** 用户提交的纬度（新字段） */
  lat: z.number().min(-90).max(90).optional(),
  /** 用户提交的经度（新字段） */
  lng: z.number().min(-180).max(180).optional(),
  /** 与正确答案的距离（公里） */
  distanceKm: z.number().min(0).optional(),
  /** 本次得分 */
  score: z.number().int().min(0).optional(),
  /** 省份是否正确 */
  isProvinceCorrect: z.boolean().optional(),
  /** 地区是否正确 */
  isRegionCorrect: z.boolean().optional(),
  /** 用时（秒），允许 null */
  timeTakenSec: z.number().int().min(0).nullable().optional(),
  /** 游戏模式（默认 single） */
  gameMode: z.string().optional().default("single"),
  /** 房间 ID（多人模式） */
  roomId: z.string().nullable().optional(),
});

// ── 管理员操作验证 Schema ────────────────────────────────────
/**
 * 管理员更新用户信息验证
 * 密码可选，但提供时必须至少 6 位
 */
export const adminUpdateUserSchema = z.object({
  /** 用户 ID */
  id: z.string().trim().min(1, "缺少用户 ID"),
  /** 显示名称 */
  displayName: z.string().trim().min(1, "显示名称不能为空"),
  /** 新密码（可选，至少 6 位） */
  password: z
    .string()
    .optional()
    .refine((val) => !val || val.length >= 6, { message: "密码至少需要 6 位" }),
});

// ── 房间创建验证 Schema ─────────────────────────────────────
/**
 * 创建游戏房间验证
 * questionCount 限制在 1-20 之间
 */
export const createRoomSchema = z.object({
  /** 分类筛选条件 */
  categoryFilter: z.string().nullable().optional(),
  /** 题目数量（1-20，默认 5） */
  questionCount: z.number().int().min(1).max(20).optional().default(5),
});

// ── 个人资料验证 Schema ─────────────────────────────────────
/**
 * 更新个人资料验证
 * 显示名称长度限制在 1-50 字符
 */
export const updateProfileSchema = z.object({
  /** 显示名称 */
  displayName: z.string().trim().min(1, "显示名称不能为空").max(50, "显示名称过长"),
});

// ── 分页参数验证 Schema ─────────────────────────────────────
/**
 * 分页参数验证
 * 使用 coerce 自动将查询字符串转换为数字
 */
export const paginationSchema = z.object({
  /** 页码（从 1 开始） */
  page: z.coerce.number().int().min(1).optional().default(1),
  /** 每页数量（1-100，默认 20） */
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
});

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
  apiKey: z.string().trim().optional(),
  apiModel: z.string().trim().min(1, "模型名称不能为空"),
  systemPrompt: z.string().trim().min(1, "系统提示词不能为空"),
});

// ── AI 连接测试验证 Schema ──────────────────────────────────
/**
 * AI 连接测试验证
 * - testQuestion: 测试问题，默认"你好"
 * - apiUrl/apiKey/apiModel: 可选，允许用当前表单值测试（无需先保存）
 */
export const testAIConfigSchema = z.object({
  testQuestion: z.string().trim().min(1, "测试问题不能为空").max(100, "测试问题不能超过 100 字").optional().default("你好"),
  apiUrl: z.string().trim().optional(),
  apiKey: z.string().trim().optional(),
  apiModel: z.string().trim().optional(),
});

// ── 系统设置更新验证 Schema ─────────────────────────────────
/**
 * 更新系统设置验证（扩展版，包含公告）
 */
export const updateSystemSettingsSchema = z.object({
  registrationEnabled: z.boolean(),
  siteAnnouncement: z.string().max(500, "公告内容不能超过 500 字").optional().default(""),
  announcementEnabled: z.boolean().optional().default(true),
});

// ── 社区论坛验证 Schema ─────────────────────────────────────
/**
 * 创建帖子请求验证
 * - title: 1-100 字
 * - content: 1-5000 字
 * - category: 可选，默认"讨论"
 * - work_image_url: 可选，工坊作品的图片数据（base64 Data URL），上限 1.5MB
 * - work_type: 可选，工坊类型（'qishan' 或 'umbrella'），用于 3D 预览
 * - work_data: 可选，JSON 格式的工坊参数（扇型/伞型、颜色、装饰等），上限 100KB
 */
export const createPostSchema = z.object({
  title: z.string().trim().min(1, "标题不能为空").max(100, "标题不能超过100字"),
  content: z.string().trim().min(1, "内容不能为空").max(5000, "内容不能超过5000字"),
  category: z.string().trim().min(1).max(20).optional().default("讨论"),
  work_image_url: z.string().max(1500000, "图片数据过大").optional(),
  work_type: z.enum(["qishan", "umbrella"]).optional(),
  work_data: z.string().max(100000, "工坊参数数据过大").optional(),
  work_texture_url: z.string().max(1500000, "纹理数据过大").optional(),
});

/**
 * 创建评论请求验证
 * - content: 1-1000 字
 * - parentId: 可选，用于嵌套回复
 */
export const createCommentSchema = z.object({
  content: z.string().trim().min(1, "评论不能为空").max(1000, "评论不能超过1000字"),
  parentId: z.string().optional(),
});

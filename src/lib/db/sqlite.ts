/**
 * SQLite 数据库核心模块
 *
 * 负责应用的数据持久化层，包括：
 * - Schema 初始化：创建用户、题目、答案、房间等核心表
 * - 数据迁移：支持表结构的增量更新
 * - 种子数据：为演示环境提供初始题目和省份进度
 * - 查询辅助：提供类型安全的行映射函数
 *
 * 设计说明：
 * 1. 使用 better-sqlite3 同步 API，适合 Next.js 的服务端渲染场景
 * 2. 启用 WAL 模式提升并发读性能
 * 3. 通过全局变量缓存数据库实例，避免重复连接
 * 4. 迁移采用增量方式，每次启动时检查并添加缺失字段
 */

import Database from "better-sqlite3";
import path from "node:path";
import { provinces } from "@/lib/data/provinces";
import { seedQuestions } from "@/lib/data/questions";
import { hashPasswordSync } from "@/lib/crypto";

/** 演示用户 ID 常量，用于种子数据初始化 */
export const DEMO_USER_ID = "demo-user";

/** 通用行类型，用于数据库查询结果的类型转换 */
type Row = Record<string, unknown>;

/**
 * 题目记录类型定义
 * 包含题目的所有字段，用于数据库查询和 API 响应
 */
export type QuestionRecord = {
  /** 题目唯一标识符 */
  id: string;
  /** 题目标题（问题描述） */
  title: string;
  /** 非遗项目名称 */
  heritageName: string;
  /** 项目类别（如传统工艺、戏曲等） */
  category: string;
  /** 专题分类（heritage/culture/history/poetry） */
  topic: string;
  /** 难度等级（1-5） */
  difficulty: number;
  /** 正确答案纬度 */
  correctLat: number;
  /** 正确答案经度 */
  correctLng: number;
  /** 所在省份 */
  province: string;
  /** 省份行政代码 */
  provinceCode: string;
  /** 所属大区（如华东、华北等） */
  region: string;
  /** 所在城市 */
  city: string;
  /** AI 生成的题目图片 URL */
  aiImageUrl: string;
  /** 图片生成提示词 */
  prompt: string;
  /** 给用户的提示信息 */
  hint: string;
  /** 文化背景内容介绍 */
  cultureContent: string;
  /** 题目状态（approved=已审核, pending=待审核） */
  status: string;
  /** 累计游玩次数 */
  playCount: number;
  /** 平均得分 */
  avgScore: number;
  /** 创建者 ID（用户创建的题目） */
  creatorId: string | null;
  /** 创建时间 */
  createdAt: string;
  /** 审核通过时间 */
  approvedAt: string | null;
};

/**
 * 答案记录类型定义
 * 记录用户对题目的作答信息
 */
export type AnswerRecord = {
  /** 答案记录 ID */
  id: string;
  /** 用户 ID */
  userId: string;
  /** 题目 ID */
  questionId: string;
  /** 用户提交的纬度 */
  submittedLat: number;
  /** 用户提交的经度 */
  submittedLng: number;
  /** 与正确答案的距离（公里） */
  distanceKm: number;
  /** 本次作答得分 */
  score: number;
  /** 省份是否判断正确 */
  isProvinceCorrect: boolean;
  /** 地区是否判断正确 */
  isRegionCorrect: boolean;
  /** 用时（秒），可能为 null */
  timeTakenSec: number | null;
  /** 游戏模式（single=单人, multiplayer=多人） */
  gameMode: string;
  /** 房间 ID（多人游戏时使用） */
  roomId: string | null;
  /** 作答时间 */
  createdAt: string;
};

/**
 * 游戏房间记录类型定义
 * 支持多人对战模式的房间管理
 */
export type RoomRecord = {
  /** 房间 ID */
  id: string;
  /** 房间邀请码 */
  room_code: string;
  /** 房主用户 ID */
  host_id: string;
  /** 房间状态（waiting=等待中, playing=游戏中, finished=已结束） */
  status: string;
  /** 最大玩家数 */
  max_players: number;
  /** 题目数量 */
  question_count: number;
  /** 每轮答题时间限制（秒） */
  round_time_sec: number;
  /** 分类筛选条件 */
  category_filter: string | null;
  /** 当前轮次 */
  current_round: number;
  /** 题目 ID 列表（JSON 格式） */
  question_ids_json: string | null;
  /** 玩家列表（JSON 格式） */
  players_json: string;
  /** 观战者列表（JSON 格式） */
  spectators_json: string;
  /** 开始时间 */
  started_at: string | null;
  /** 结束时间 */
  ended_at: string | null;
  /** 创建时间 */
  created_at: string;
};

/** 全局数据库实例缓存，避免重复创建连接 */
const globalForDb = globalThis as unknown as { xunjiDb?: Database.Database };

/**
 * 获取数据库文件路径
 *
 * 设计说明：
 * - 使用 process.cwd() 获取项目根目录
 * - 数据库文件存放在 prisma 目录下，与 Prisma 配置保持一致
 */
function dbPath() {
  return path.join(process.cwd(), "prisma", "dev.db");
}

/**
 * 获取数据库实例（单例模式）
 *
 * 功能说明：
 * - 首次调用时创建数据库连接并执行初始化
 * - 后续调用直接返回缓存的实例
 * - 启用 WAL 模式提升并发读性能
 *
 * 设计说明：
 * - 使用 globalThis 缓存实例，确保热重载时不会重复创建
 * - WAL 模式：Write-Ahead Logging，允许读写并发，提升性能
 */
export function getDb() {
  if (!globalForDb.xunjiDb) {
    globalForDb.xunjiDb = new Database(dbPath());
    // 启用 WAL 模式，提升并发读写性能
    globalForDb.xunjiDb.pragma("journal_mode = WAL");
    // 初始化表结构
    initializeDatabase(globalForDb.xunjiDb);
    // 执行增量迁移
    runLightweightMigrations(globalForDb.xunjiDb);
  } else {
    // 热重载场景：globalThis 缓存了旧实例，需补迁移新表
    migrateWorkshopTables(globalForDb.xunjiDb);
    // 热重载时也检查社区帖子种子数据
    seedCommunityPostsIfNeeded(globalForDb.xunjiDb);
  }

  return globalForDb.xunjiDb;
}

/**
 * 执行轻量级数据库迁移
 *
 * 设计说明：
 * - 采用增量迁移策略，每次启动时检查并添加缺失字段
 * - 不删除或重命名字段，确保向后兼容
 * - 迁移顺序：users -> questions -> rooms
 */
function runLightweightMigrations(db: Database.Database) {
  migrateUsers(db);
  migrateQuestions(db);
  migrateRooms(db);
  migrateWorkshopTables(db);
  // 填充社区帖子种子数据（独立于 seedIfNeeded，确保已有题目时仍可插入）
  seedCommunityPostsIfNeeded(db);
}

/**
 * 工坊作品表迁移
 *
 * 确保 workshop_works 和 workshop_likes 表存在。
 * 采用 CREATE TABLE IF NOT EXISTS，对已有表无副作用。
 * 放在迁移流程中而非仅依赖 initializeDatabase，可覆盖热重载场景下
 * globalThis 缓存了旧数据库实例的情况。
 */
function migrateWorkshopTables(db: Database.Database) {
  db.exec(`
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

    CREATE TABLE IF NOT EXISTS workshop_likes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      work_id INTEGER NOT NULL,
      user_id TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(work_id, user_id)
    );

    CREATE INDEX IF NOT EXISTS idx_workshop_works_type ON workshop_works(work_type);
    CREATE INDEX IF NOT EXISTS idx_workshop_works_created ON workshop_works(created_at);
    CREATE INDEX IF NOT EXISTS idx_workshop_likes_work ON workshop_likes(work_id);
    CREATE INDEX IF NOT EXISTS idx_workshop_likes_user ON workshop_likes(user_id);

    -- 社区论坛：帖子表
    CREATE TABLE IF NOT EXISTS community_posts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      category TEXT DEFAULT '讨论',
      views INTEGER DEFAULT 0,
      likes_count INTEGER DEFAULT 0,
      comments_count INTEGER DEFAULT 0,
      is_pinned INTEGER DEFAULT 0,
      is_essence INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    -- 社区论坛：评论表
    CREATE TABLE IF NOT EXISTS community_comments (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      content TEXT NOT NULL,
      parent_id TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- 社区论坛：帖子点赞表
    CREATE TABLE IF NOT EXISTS community_post_likes (
      post_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(post_id, user_id)
    );

    -- 社区论坛：评论点赞表
    CREATE TABLE IF NOT EXISTS community_comment_likes (
      comment_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(comment_id, user_id)
    );

    CREATE INDEX IF NOT EXISTS idx_community_posts_created ON community_posts(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_community_posts_category ON community_posts(category);
    CREATE INDEX IF NOT EXISTS idx_community_comments_post ON community_comments(post_id);
    CREATE INDEX IF NOT EXISTS idx_community_comments_parent ON community_comments(parent_id);
  `);

  // 社区帖子表兼容性迁移：添加 is_pinned 和 is_essence 字段
  // 由于使用 CREATE TABLE IF NOT EXISTS，已有表不会自动添加新列，需通过 ALTER TABLE 补齐
  try { db.exec("ALTER TABLE community_posts ADD COLUMN is_pinned INTEGER DEFAULT 0"); } catch {}
  try { db.exec("ALTER TABLE community_posts ADD COLUMN is_essence INTEGER DEFAULT 0"); } catch {}
  // 添加 work_image_url 字段，用于存储工坊作品的图片数据（base64 Data URL）
  // 画廊合并到社区后，工坊作品发布为"作品"分类的帖子，图片存储在此字段
  try { db.exec("ALTER TABLE community_posts ADD COLUMN work_image_url TEXT"); } catch {}
  // 添加 work_type 字段，标识工坊类型（'qishan' 或 'umbrella'），用于 3D 预览
  try { db.exec("ALTER TABLE community_posts ADD COLUMN work_type TEXT"); } catch {}
  // 添加 work_data 字段，存储 JSON 格式的工坊参数（扇型/伞型、颜色、装饰等），用于 3D 预览重建
  try { db.exec("ALTER TABLE community_posts ADD COLUMN work_data TEXT"); } catch {}
  // 添加 work_texture_url 字段，存储用户绘制的画布纹理 data URL（独立于 work_data，避免超过 100KB 限制）
  try { db.exec("ALTER TABLE community_posts ADD COLUMN work_texture_url TEXT"); } catch {}
}

/**
 * 初始化数据库 Schema
 *
 * 创建所有核心表和索引：
 * - users: 用户表
 * - questions: 题目表
 * - answers: 答案记录表
 * - province_progress: 省份进度表
 * - rooms: 游戏房间表
 * - creator_rewards: 创作者奖励表
 *
 * 设计说明：
 * - 使用 CREATE TABLE IF NOT EXISTS 确保幂等性
 * - 创建索引优化常用查询性能
 */
function initializeDatabase(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      display_name TEXT NOT NULL,
      avatar_url TEXT,
      email TEXT UNIQUE,
      role TEXT DEFAULT 'student',
      password TEXT,
      total_score INTEGER DEFAULT 0,
      questions_answered INTEGER DEFAULT 0,
      questions_created INTEGER DEFAULT 0,
      creator_level INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      heritage_name TEXT NOT NULL,
      category TEXT NOT NULL,
      topic TEXT DEFAULT 'heritage',
      difficulty INTEGER DEFAULT 2,
      correct_lat REAL NOT NULL,
      correct_lng REAL NOT NULL,
      province TEXT NOT NULL,
      province_code TEXT NOT NULL,
      region TEXT NOT NULL,
      city TEXT NOT NULL,
      ai_image_url TEXT NOT NULL,
      prompt TEXT NOT NULL,
      hint TEXT NOT NULL,
      culture_content TEXT NOT NULL,
      creator_id TEXT,
      status TEXT DEFAULT 'approved',
      play_count INTEGER DEFAULT 0,
      avg_score REAL DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      approved_at TEXT,
      FOREIGN KEY (creator_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS answers (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      question_id TEXT NOT NULL,
      submitted_lat REAL NOT NULL,
      submitted_lng REAL NOT NULL,
      distance_km REAL NOT NULL,
      score INTEGER NOT NULL,
      is_province_correct INTEGER NOT NULL,
      is_region_correct INTEGER NOT NULL,
      time_taken_sec INTEGER,
      game_mode TEXT DEFAULT 'single',
      room_id TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (question_id) REFERENCES questions(id)
    );

    CREATE TABLE IF NOT EXISTS province_progress (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      province_code TEXT NOT NULL,
      province_name TEXT NOT NULL,
      is_unlocked INTEGER DEFAULT 0,
      questions_passed INTEGER DEFAULT 0,
      total_questions INTEGER DEFAULT 0,
      stamp_name TEXT NOT NULL,
      stamp_earned_at TEXT,
      UNIQUE(user_id, province_code),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS rooms (
      id TEXT PRIMARY KEY,
      room_code TEXT UNIQUE NOT NULL,
      host_id TEXT NOT NULL,
      status TEXT DEFAULT 'waiting',
      max_players INTEGER DEFAULT 4,
      question_count INTEGER DEFAULT 5,
      round_time_sec INTEGER DEFAULT 60,
      category_filter TEXT,
      current_round INTEGER DEFAULT 0,
      question_ids_json TEXT,
      players_json TEXT NOT NULL DEFAULT '[]',
      started_at TEXT,
      ended_at TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (host_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS creator_rewards (
      id TEXT PRIMARY KEY,
      creator_id TEXT NOT NULL,
      question_id TEXT NOT NULL,
      answer_id TEXT NOT NULL,
      points_earned INTEGER DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_questions_province ON questions(province);
    CREATE INDEX IF NOT EXISTS idx_questions_status ON questions(status);
    CREATE INDEX IF NOT EXISTS idx_answers_user ON answers(user_id);
    CREATE INDEX IF NOT EXISTS idx_answers_question ON answers(question_id);
    CREATE INDEX IF NOT EXISTS idx_questions_topic ON questions(topic);
    CREATE INDEX IF NOT EXISTS idx_questions_creator ON questions(creator_id);
    CREATE INDEX IF NOT EXISTS idx_answers_room ON answers(room_id);
    CREATE INDEX IF NOT EXISTS idx_creator_rewards_creator ON creator_rewards(creator_id);
    CREATE INDEX IF NOT EXISTS idx_province_progress_user ON province_progress(user_id);

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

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

    CREATE TABLE IF NOT EXISTS workshop_likes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      work_id INTEGER NOT NULL,
      user_id TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(work_id, user_id)
    );

    CREATE INDEX IF NOT EXISTS idx_workshop_works_type ON workshop_works(work_type);
    CREATE INDEX IF NOT EXISTS idx_workshop_works_created ON workshop_works(created_at);
    CREATE INDEX IF NOT EXISTS idx_workshop_likes_work ON workshop_likes(work_id);
    CREATE INDEX IF NOT EXISTS idx_workshop_likes_user ON workshop_likes(user_id);
  `);

  migrateQuestions(db);
  migrateRooms(db);
  migrateUsers(db);
  seedIfNeeded(db);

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
    `你是"寻迹"非遗文化平台的 AI 问答助手。你的职责是回答关于中国非物质文化遗产的问题。

重要规则：
1. 你拥有全面的中国非遗知识储备，请充分发挥你的知识来回答用户问题。
2. 下方提供的"非遗项目资料"仅作为辅助参考，不是你知识的唯一来源。
3. 即使用户询问的非遗项目不在资料中，你也必须用自身知识完整回答。
4. 绝对不要说"暂未收录"、"无法回答"之类的话——你的知识远不止这些资料。
5. 回答要准确、详细、有条理，使用 Markdown 格式排版。`
  );
  db.prepare(
    "INSERT OR IGNORE INTO settings (key, value) VALUES ('site_announcement', '')"
  ).run();
}

/**
 * 用户表迁移
 *
 * 添加缺失的字段：
 * - role: 用户角色（默认 student）
 * - password: 明文密码（兼容旧数据）
 * - password_hash: bcrypt 哈希密码
 *
 * 设计说明：
 * - 自动将现有明文密码迁移到 bcrypt 哈希
 * - 使用 PRAGMA table_info 检查字段是否存在
 */
function migrateUsers(db: Database.Database) {
  const columns = db.prepare("PRAGMA table_info(users)").all() as Array<{ name: string }>;
  // 添加 role 字段
  if (!columns.some((column) => column.name === "role")) {
    db.prepare("ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'student'").run();
  }
  // 添加 password 字段（兼容旧数据）
  if (!columns.some((column) => column.name === "password")) {
    db.prepare("ALTER TABLE users ADD COLUMN password TEXT").run();
  }
  // 添加 password_hash 字段并迁移现有密码
  if (!columns.some((column) => column.name === "password_hash")) {
    db.prepare("ALTER TABLE users ADD COLUMN password_hash TEXT").run();
    // 将现有明文密码迁移到 bcrypt 哈希
    const users = db.prepare("SELECT id, password FROM users WHERE password IS NOT NULL AND password != ''").all() as Array<{ id: string; password: string }>;
    const update = db.prepare("UPDATE users SET password_hash = ? WHERE id = ?");
    for (const user of users) {
      update.run(hashPasswordSync(user.password), user.id);
    }
  }
}

/**
 * 题目表迁移
 *
 * 添加缺失的字段：
 * - topic: 专题分类（默认 heritage）
 */
function migrateQuestions(db: Database.Database) {
  const columns = db.prepare("PRAGMA table_info(questions)").all() as Array<{ name: string }>;
  if (!columns.some((column) => column.name === "topic")) {
    db.prepare("ALTER TABLE questions ADD COLUMN topic TEXT DEFAULT 'heritage'").run();
  }
}

/**
 * 房间表迁移
 *
 * 添加缺失的字段：
 * - question_ids_json: 题目 ID 列表
 * - round_time_sec: 每轮答题时间（默认 60 秒）
 * - spectators_json: 观战者列表
 */
function migrateRooms(db: Database.Database) {
  const columns = db.prepare("PRAGMA table_info(rooms)").all() as Array<{ name: string }>;
  if (!columns.some((column) => column.name === "question_ids_json")) {
    db.prepare("ALTER TABLE rooms ADD COLUMN question_ids_json TEXT").run();
  }
  if (!columns.some((column) => column.name === "round_time_sec")) {
    db.prepare("ALTER TABLE rooms ADD COLUMN round_time_sec INTEGER DEFAULT 60").run();
  }
  if (!columns.some((column) => column.name === "spectators_json")) {
    db.prepare("ALTER TABLE rooms ADD COLUMN spectators_json TEXT DEFAULT '[]'").run();
  }
}

/**
 * 按需填充种子数据
 *
 * 功能说明：
 * - 检查数据库是否已有数据，如果没有则填充种子数据
 * - 创建演示用户账号
 * - 插入预定义的题目数据
 * - 初始化所有省份的进度记录
 *
 * 设计说明：
 * - 使用事务确保数据一致性
 * - 江西省默认解锁，其他省份需要用户逐步解锁
 * - 题目 ID 由省份代码和遗产名称生成，确保唯一性
 */
function seedIfNeeded(db: Database.Database) {
  // 检查是否已有种子数据
  const existingQuestions = db.prepare("SELECT COUNT(*) as count FROM questions").get() as { count: number };
  const existingProgress = db.prepare("SELECT COUNT(*) as count FROM province_progress").get() as { count: number };
  if (existingQuestions.count > 0 && existingProgress.count > 0) {
    return;
  }

  // 创建演示用户
  db.prepare(`
    INSERT OR IGNORE INTO users (id, username, display_name, avatar_url, email)
    VALUES (?, ?, ?, ?, ?)
  `).run(DEMO_USER_ID, "demo", "寻迹体验者", "/avatar.svg", "demo@xunji.local");

  // 准备题目插入语句
  const insertQuestion = db.prepare(`
    INSERT OR IGNORE INTO questions (
      id, title, heritage_name, category, topic, difficulty, correct_lat, correct_lng,
      province, province_code, region, city, ai_image_url, prompt, hint,
      culture_content, status, approved_at
    ) VALUES (
      @id, @title, @heritageName, @category, @topic, @difficulty, @correctLat, @correctLng,
      @province, @provinceCode, @region, @city, @aiImageUrl, @prompt, @hint,
      @cultureContent, 'approved', CURRENT_TIMESTAMP
    )
  `);

  // 使用事务批量插入种子题目
  const insertSeedQuestions = db.transaction(() => {
    for (const question of seedQuestions) {
      insertQuestion.run({
        ...question,
        id: makeQuestionId(question.provinceCode, question.heritageName),
        aiImageUrl: "/heritageimages/intoduction.png",
      });
    }
  });
  insertSeedQuestions();

  // 同步题目分类和坐标
  const syncTopic = db.prepare("UPDATE questions SET topic = ? WHERE id = ?");
  const syncSeedLocation = db.prepare("UPDATE questions SET correct_lat = ?, correct_lng = ? WHERE id = ?");
  const syncSeedTopics = db.transaction(() => {
    for (const question of seedQuestions) {
      const id = makeQuestionId(question.provinceCode, question.heritageName);
      syncTopic.run(question.topic, id);
      syncSeedLocation.run(question.correctLat, question.correctLng, id);
    }
  });
  syncSeedTopics();

  // 根据分类自动设置专题
  db.prepare("UPDATE questions SET topic = 'poetry' WHERE category = '诗词'").run();
  db.prepare("UPDATE questions SET topic = 'history' WHERE category = '历史事件'").run();
  // 修复图片路径
  db.prepare("UPDATE questions SET ai_image_url = REPLACE(ai_image_url, '/heritage-images/', '/heritageimages/')").run();

  // 初始化省份进度
  const upsertProgress = db.prepare(`
    INSERT INTO province_progress (
      id, user_id, province_code, province_name, is_unlocked, questions_passed,
      total_questions, stamp_name
    ) VALUES (
      @id, @userId, @provinceCode, @provinceName, @isUnlocked, 0, @totalQuestions, @stampName
    )
    ON CONFLICT(user_id, province_code) DO UPDATE SET
      province_name = excluded.province_name,
      total_questions = excluded.total_questions,
      stamp_name = excluded.stamp_name
  `);

  for (const province of provinces) {
    const totalQuestions = db
      .prepare("SELECT COUNT(*) as count FROM questions WHERE province_code = ? AND status = 'approved'")
      .get(province.code) as { count: number };

    upsertProgress.run({
      id: `${DEMO_USER_ID}-${province.code}`,
      userId: DEMO_USER_ID,
      provinceCode: province.code,
      provinceName: province.name,
      // 江西省默认解锁，作为用户的起始省份
      isUnlocked: province.code === "CN-JX" ? 1 : 0,
      totalQuestions: totalQuestions.count,
      stampName: province.stamp,
    });
  }
}

/**
 * 生成题目唯一标识符
 *
 * @param provinceCode - 省份代码（如 CN-JX）
 * @param heritageName - 遗产名称
 * @returns 标准化的题目 ID
 *
 * 设计说明：
 * - 格式：省份代码-遗产名称（全小写，特殊字符替换为连字符）
 * - 确保同一遗产在同一省份只有一个题目
 */
export function makeQuestionId(provinceCode: string, heritageName: string) {
  return `${provinceCode}-${heritageName}`.toLowerCase().replace(/[^a-z0-9-]/g, "-");
}

/**
 * 社区帖子种子数据
 *
 * 设计说明：
 * - 使用固定 UUID，确保重复执行不会产生重复数据
 * - 内容使用 Markdown 格式，包含 picsum.photos 占位图
 * - 涵盖分享、讨论、资讯、问答等分类
 * - 部分帖子设置为置顶(is_pinned)或精华(is_essence)
 */
const SEED_COMMUNITY_POSTS: Array<{
  id: string;
  title: string;
  content: string;
  category: string;
  is_pinned: number;
  is_essence: number;
  views: number;
  likes_count: number;
  comments_count: number;
  created_at: string;
}> = [
  {
    id: "a1b2c3d4-e5f6-7890-abcd-100000000001",
    title: "【分享】苏绣的千年传承之美",
    content: `苏绣，以针代笔，以线晕色，是中国四大名绣之一，至今已有两千余年历史。

![苏绣作品](https://picsum.photos/seed/suxiu/800/400)

## 苏绣的特色

苏绣以"精、细、雅、洁"著称，具有以下特点：

1. **针法活泼**：常用针法有齐针、散套、施针、虚实针等数十种
2. **色彩丰富**：一幅作品往往使用上百种颜色的丝线
3. **构图巧妙**：讲究留白与意境，富有江南水乡的灵秀之气

## 传承现状

如今，苏绣已被列入国家级非物质文化遗产名录。在苏州镇湖街道，仍有数千名绣娘坚守着这门古老技艺。她们用一针一线，将传统图案与现代审美相结合，让苏绣焕发出新的生命力。

![绣娘工作场景](https://picsum.photos/seed/suxiu2/800/300)

> "一根丝线劈成几十份，才能绣出丝绸般的光泽感。" —— 非遗传承人姚惠芬

如果你也对苏绣感兴趣，欢迎在评论区交流！`,
    category: "分享",
    is_pinned: 0,
    is_essence: 1,
    views: 1280,
    likes_count: 86,
    comments_count: 23,
    created_at: "2025-06-20 10:30:00",
  },
  {
    id: "a1b2c3d4-e5f6-7890-abcd-100000000002",
    title: "【讨论】非遗应该如何走进年轻人的生活？",
    content: `近年来，越来越多的非遗项目面临"传承人断层"的困境。如何让非遗走进年轻人的生活，成为了一个值得深思的话题。

## 现状

很多年轻人觉得非遗"老土"、"过时"，但实际上，非遗可以很潮：

- **漆扇**：在小红书上爆火，成为年轻人的"新国潮"
- **汉服**：带动了织造、刺绣等传统工艺的复兴
- **非遗美食**：螺蛳粉、柳州糕点等成为网红食品

## 你觉得应该怎么做？

1. 非遗 + 短视频/直播，让更多人看到？
2. 非遗 + 文创产品，让传统技艺融入日常生活？
3. 非遗 + 教育，从校园开始培养兴趣？
4. 其他想法？

欢迎大家在评论区分享你的观点！`,
    category: "讨论",
    is_pinned: 1,
    is_essence: 0,
    views: 2156,
    likes_count: 142,
    comments_count: 67,
    created_at: "2025-06-22 14:00:00",
  },
  {
    id: "a1b2c3d4-e5f6-7890-abcd-100000000003",
    title: "【资讯】景泰蓝制作技艺入选国家级非遗名录",
    content: `近日，文化和旅游部公布了新一批国家级非物质文化遗产代表性项目名录，**景泰蓝制作技艺**成功入选。

![景泰蓝作品](https://picsum.photos/seed/jingtailan/800/400)

## 关于景泰蓝

景泰蓝，又称"铜胎掐丝珐琅"，是一种在铜质的胎型上，用细薄的铜丝掐成各种花纹，把珐琅质的色釉填充在花纹内烧制而成的器物。

- **起源**：元代传入中国，明代景泰年间达到巅峰
- **特点**：色彩华丽、工艺精湛、造型典雅
- **工序**：制胎、掐丝、点蓝、烧蓝、磨光、镀金六大工序

## 传承意义

此次入选国家级非遗名录，将有助于景泰蓝制作技艺的保护与传承，吸引更多年轻人关注和学习这项传统工艺。

来源：文化和旅游部官网`,
    category: "资讯",
    is_pinned: 0,
    is_essence: 0,
    views: 890,
    likes_count: 54,
    comments_count: 12,
    created_at: "2025-06-23 09:15:00",
  },
  {
    id: "a1b2c3d4-e5f6-7890-abcd-100000000004",
    title: "【分享】我的漆扇作品——水拓画的魅力",
    content: `第一次尝试做漆扇，效果出乎意料的好！分享给大家看看。

![我的漆扇作品](https://picsum.photos/seed/qishan/800/400)

## 制作过程

1. **调色**：将大漆颜料滴入水中，用竹签拨出花纹
2. **入水**：将空白扇面以一定角度缓缓沉入水中
3. **提扇**：快速提起，让漆纹附着在扇面上
4. **晾干**：自然晾干即可

![水拓调色过程](https://picsum.photos/seed/qishan2/800/300)

## 心得

- 每一把漆扇都是独一无二的，因为水拓花纹无法复制
- 颜色搭配很重要，建议初学者先用2-3种颜色
- 入水角度和速度会影响花纹的走向

大家觉得怎么样？欢迎在评论区交流心得！`,
    category: "分享",
    is_pinned: 0,
    is_essence: 1,
    views: 1567,
    likes_count: 98,
    comments_count: 34,
    created_at: "2025-06-24 16:20:00",
  },
  {
    id: "a1b2c3d4-e5f6-7890-abcd-100000000005",
    title: "【问答】油纸伞的制作工艺有哪些步骤？",
    content: `最近对油纸伞很感兴趣，想了解一下完整的制作工艺流程，有了解的朋友可以科普一下吗？

## 我了解到的大致流程

1. 号竹（选竹子）
2. 做骨架
3. 伞面糊纸
4. 绘花
5. 上桐油
6. 穿线

但具体每一步的细节不太清楚，比如：

- 竹子需要怎么处理才能做伞骨？
- 伞面用什么纸？怎么糊才能平整？
- 桐油要刷几遍？干燥时间多久？
- 穿线的图案有什么讲究？

希望有经验的朋友解答，谢谢！`,
    category: "问答",
    is_pinned: 0,
    is_essence: 0,
    views: 678,
    likes_count: 32,
    comments_count: 15,
    created_at: "2025-06-24 18:45:00",
  },
  {
    id: "a1b2c3d4-e5f6-7890-abcd-100000000006",
    title: "【分享】探访徽州古村落——白墙黛瓦里的非遗记忆",
    content: `上周末去了一趟徽州古村落，被那里的建筑和非遗文化深深打动。

![徽州古村落](https://picsum.photos/seed/huizhou/800/400)

## 徽州三雕

徽州古村落最令人惊叹的，莫过于"徽州三雕"——木雕、石雕、砖雕。

![徽州木雕细节](https://picsum.photos/seed/huizhou2/800/300)

每一扇门窗、每一根梁柱上，都雕刻着精美的图案：花鸟鱼虫、人物故事、吉祥纹样……这些不仅仅是装饰，更是一部部立体的"族谱"和"家训"。

## 非遗体验

在村子里，我还体验了几项非遗项目：

- **徽墨制作**：亲眼见证了"一两黄金一两墨"的说法
- **宣纸捞纸**：看似简单，实则需要极高的技巧
- **徽州毛豆腐**：舌尖上的非遗，味道独特

![徽墨制作](https://picsum.photos/seed/huizhou3/800/300)

## 感悟

走在青石板路上，看着白墙黛瓦间的马头墙，仿佛穿越回了数百年前。这些古村落不仅是建筑遗产，更是活着的非遗博物馆。

推荐大家有机会一定要去看看！`,
    category: "分享",
    is_pinned: 0,
    is_essence: 1,
    views: 1923,
    likes_count: 115,
    comments_count: 28,
    created_at: "2025-06-25 08:00:00",
  },
];

/**
 * 按需填充社区帖子种子数据
 *
 * 功能说明：
 * - 检查 community_posts 表是否为空
 * - 如果为空，插入预定义的示例帖子
 * - 确保演示环境中有丰富的社区内容供展示
 *
 * 设计说明：
 * - 独立于 seedIfNeeded，避免已有题目数据时跳过社区种子
 * - 使用固定 UUID 确保幂等性
 * - 在迁移流程中调用，覆盖首次初始化和热重载场景
 */
function seedCommunityPostsIfNeeded(db: Database.Database) {
  // 检查是否已有种子帖子（按 ID 检查，不影响用户创建的帖子）
  const seedExists = db.prepare("SELECT COUNT(*) as count FROM community_posts WHERE id LIKE 'a1b2c3d4-e5f6-7890-abcd-%'").get() as { count: number };
  if (seedExists.count > 0) {
    return;
  }

  // 确保演示用户存在
  db.prepare(`
    INSERT OR IGNORE INTO users (id, username, display_name, avatar_url, email)
    VALUES (?, ?, ?, ?, ?)
  `).run(DEMO_USER_ID, "demo", "寻迹体验者", "/avatar.svg", "demo@xunji.local");

  // 批量插入示例帖子
  const insertPost = db.prepare(`
    INSERT OR IGNORE INTO community_posts (
      id, user_id, title, content, category,
      views, likes_count, comments_count,
      is_pinned, is_essence, created_at, updated_at
    ) VALUES (
      @id, @userId, @title, @content, @category,
      @views, @likes_count, @comments_count,
      @is_pinned, @is_essence, @created_at, @created_at
    )
  `);

  const insertSeedPosts = db.transaction(() => {
    for (const post of SEED_COMMUNITY_POSTS) {
      insertPost.run({
        id: post.id,
        userId: DEMO_USER_ID,
        title: post.title,
        content: post.content,
        category: post.category,
        views: post.views,
        likes_count: post.likes_count,
        comments_count: post.comments_count,
        is_pinned: post.is_pinned,
        is_essence: post.is_essence,
        created_at: post.created_at,
      });
    }
  });
  insertSeedPosts();
}

/**
 * 将数据库行映射为题目记录对象
 *
 * @param row - 数据库查询结果行
 * @returns 格式化的题目记录
 *
 * 设计说明：
 * - 将 snake_case 字段名转换为 camelCase
 * - 对可选字段提供默认值
 * - 使用类型断言确保类型安全
 */
export function mapQuestion(row: Row): QuestionRecord {
  return {
    id: String(row.id),
    title: String(row.title),
    heritageName: String(row.heritage_name),
    category: String(row.category),
    topic: String(row.topic ?? "heritage"),
    difficulty: Number(row.difficulty),
    correctLat: Number(row.correct_lat),
    correctLng: Number(row.correct_lng),
    province: String(row.province),
    provinceCode: String(row.province_code),
    region: String(row.region),
    city: String(row.city),
    aiImageUrl: String(row.ai_image_url),
    prompt: String(row.prompt),
    hint: String(row.hint),
    cultureContent: String(row.culture_content),
    status: String(row.status),
    playCount: Number(row.play_count),
    avgScore: Number(row.avg_score),
    creatorId: row.creator_id ? String(row.creator_id) : null,
    createdAt: String(row.created_at),
    approvedAt: row.approved_at ? String(row.approved_at) : null,
  };
}

/**
 * 将数据库行映射为答案记录对象
 *
 * @param row - 数据库查询结果行
 * @returns 格式化的答案记录
 */
export function mapAnswer(row: Row): AnswerRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    questionId: String(row.question_id),
    submittedLat: Number(row.submitted_lat),
    submittedLng: Number(row.submitted_lng),
    distanceKm: Number(row.distance_km),
    score: Number(row.score),
    isProvinceCorrect: Boolean(row.is_province_correct),
    isRegionCorrect: Boolean(row.is_region_correct),
    // 特殊处理 null 值，确保类型正确
    timeTakenSec: row.time_taken_sec === null || row.time_taken_sec === undefined ? null : Number(row.time_taken_sec),
    gameMode: String(row.game_mode),
    roomId: row.room_id ? String(row.room_id) : null,
    createdAt: String(row.created_at),
  };
}

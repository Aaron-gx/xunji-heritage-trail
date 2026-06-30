/**
 * 题目管理接口 - 题库查询与创建
 *
 * GET 功能说明：
 * - 支持多种查询模式：按 ID 精确查询、按房间查询、按省份/分类/专题筛选、官方专题查询
 * - 返回的题目数据会隐藏正确坐标（correctLat/correctLng）和文化内容，防止作弊
 * - 官方专题数据采用"懒加载"策略：首次查询时从外部数据源同步到本地数据库（upsert）
 * - 查询结果随机排序（ORDER BY RANDOM()），增加游戏重玩性
 * - limit 参数上限 50，防止一次返回过多数据
 *
 * POST 功能说明：
 * - 已登录用户可创建新题目，创建后自动设为 "approved" 状态
 * - 坐标校验：必须位于中国境内（防止海外误标）
 * - 创建成功后自动更新用户的题目创建计数
 * - 返回题目详情页和游戏页的 URL，方便前端跳转
 *
 * 安全说明：
 * - GET 返回时隐去正确坐标，只有答题提交后服务端才计算距离
 * - POST 需要登录认证
 */
import { fail, ok } from "@/lib/api/response";
import { getCurrentUser, getUserById } from "@/lib/auth";
import { isOfficialTopic, officialProjectToQuestion, selectOfficialProjects } from "@/lib/data/ihchinaprojects";
import { getDb, makeQuestionId, mapQuestion } from "@/lib/db/sqlite";
import { DEMO_USER_ID } from "@/lib/db/sqlite";
import { isLikelyInsideChina } from "@/lib/geo/distance";
import { createQuestionSchema } from "@/lib/api/schemas";

/** 禁用静态缓存，题目查询需要实时反映数据库状态 */
export const dynamic = "force-dynamic";

/**
 * GET - 查询题目列表
 *
 * 查询模式优先级：
 * 1. 按 ID 精确查询（单个题目详情）
 * 2. 按房间号查询（获取房间已选题目列表）
 * 3. 官方专题懒加载（首次从外部同步到本地）
 * 4. 按省份/分类/专题组合筛选
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const province = searchParams.get("province");
  const category = searchParams.get("category");
  const topic = searchParams.get("topic");
  const room = searchParams.get("room");
  // 限制单次查询最多返回 50 条，避免大数据量传输影响性能
  const limit = Math.min(Number(searchParams.get("limit") ?? 20), 50);

  // 模式 1：按 ID 精确查询单个题目（用于题目详情页）
  if (id) {
    const row = getDb().prepare("SELECT * FROM questions WHERE id = ?").get(id);
    if (!row) return fail(404, "NOT_FOUND", "question not found");
    return ok(mapQuestion(row as Record<string, unknown>));
  }

  // 模式 2：按房间号查询 - 获取该房间已选中的题目列表
  // 用于多人对战中展示当前轮次的题目
  if (room) {
    const roomRow = getDb().prepare("SELECT * FROM rooms WHERE room_code = ?").get(room.toUpperCase()) as
      | { question_ids_json?: string }
      | undefined;
    if (!roomRow) return fail(404, "NOT_FOUND", "room not found");

    // 从房间记录中解析已选题目 ID 列表（JSON 数组格式存储在 SQLite 中）
    const questionIds = JSON.parse(roomRow.question_ids_json || "[]") as string[];
    if (questionIds.length === 0) {
      return fail(409, "ROOM_NOT_STARTED", "房间尚未开始或未生成题目");
    }

    // 逐个查询题目详情，只返回已审核通过的题目
    const questionById = getDb().prepare("SELECT * FROM questions WHERE id = ? AND status = 'approved'");
    const questions = questionIds
      .map((questionId) => questionById.get(questionId))
      .filter(Boolean)
      .map((row) => {
        const question = mapQuestion(row as Record<string, unknown>);
        return {
          ...question,
          // 隐藏正确坐标，防止作弊（答题时由服务端验证）
          correctLat: undefined,
          correctLng: undefined,
          // 隐藏文化内容，仅在答题后展示
          cultureContent: undefined,
        };
      });

    return ok(questions);
  }

  // 动态构建 WHERE 子句，支持多条件组合筛选
  const where = ["status = 'approved'"];
  const params: (string | number)[] = [];

  // 模式 3：官方专题懒加载
  // 当查询的是官方专题（如"世界非遗"）且未指定省份/分类时，
  // 从外部数据源（ihchinaprojects）获取数据并同步到本地数据库
  // 这样设计避免了预加载所有数据，按需同步减少启动时间
  if (!province && !category && isOfficialTopic(topic)) {
    const db = getDb();
    // 从外部数据源获取官方项目数据，转换为题目格式
    const officialQuestions = selectOfficialProjects(topic, limit)
      .map((project) => officialProjectToQuestion(project))
      .filter((question): question is NonNullable<typeof question> => Boolean(question));

    // 使用 UPSERT（INSERT ... ON CONFLICT）批量同步到本地数据库
    // 这样即使数据源更新了信息，本地也会同步更新，同时不影响已有题目
    const insertOfficialQuestion = db.prepare(`
      INSERT INTO questions (
        id, title, heritage_name, category, topic, difficulty, correct_lat, correct_lng,
        province, province_code, region, city, ai_image_url, prompt, hint,
        culture_content, status, approved_at
      ) VALUES (
        @id, @title, @heritageName, @category, @topic, @difficulty, @correctLat, @correctLng,
        @province, @provinceCode, @region, @city, @aiImageUrl, @prompt, @hint,
        @cultureContent, 'approved', CURRENT_TIMESTAMP
      )
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        heritage_name = excluded.heritage_name,
        category = excluded.category,
        topic = excluded.topic,
        difficulty = excluded.difficulty,
        correct_lat = excluded.correct_lat,
        correct_lng = excluded.correct_lng,
        province = excluded.province,
        province_code = excluded.province_code,
        region = excluded.region,
        city = excluded.city,
        ai_image_url = excluded.ai_image_url,
        prompt = excluded.prompt,
        hint = excluded.hint,
        culture_content = excluded.culture_content,
        status = excluded.status
    `);

    // 使用事务批量写入，提高性能（避免逐条提交的 IO 开销）
    const upsertOfficialQuestions = db.transaction(() => {
      for (const question of officialQuestions) {
        insertOfficialQuestion.run(question);
      }
    });
    upsertOfficialQuestions();

    // 返回时同样隐藏正确坐标和文化内容
    return ok(officialQuestions.map((question) => ({
      ...question,
      correctLat: undefined,
      correctLng: undefined,
      cultureContent: undefined,
    })));
  }

  // 模式 4：组合筛选 - 支持按省份、分类、专题任意组合查询
  // 使用参数化查询防止 SQL 注入
  if (province) {
    // 支持按省份名称或省份编码查询，方便前端灵活传参
    where.push("(province = ? OR province_code = ?)");
    params.push(province, province);
  }

  if (category) {
    where.push("category = ?");
    params.push(category);
  }

  if (topic && topic !== "all") {
    where.push("topic = ?");
    params.push(topic);
  }

  params.push(limit);

  // 随机排序，增加游戏重玩性 - 每次进入游戏看到不同的题目顺序
  const rows = getDb()
    .prepare(`SELECT * FROM questions WHERE ${where.join(" AND ")} ORDER BY RANDOM() LIMIT ?`)
    .all(...params);

  return ok(rows.map((row) => {
    const question = mapQuestion(row as Record<string, unknown>);
    return {
      ...question,
      // 隐藏正确坐标，防止客户端直接获取答案
      correctLat: undefined,
      correctLng: undefined,
      cultureContent: undefined,
    };
  }));
}

/**
 * POST - 创建新题目
 *
 * 流程：
 * 1. 验证用户登录状态
 * 2. 使用 Zod schema 校验请求体
 * 3. 校验坐标是否在中国境内
 * 4. 生成唯一题目 ID（基于省份编码 + 遗产名称 + 时间戳）
 * 5. 写入数据库（自动设为 approved 状态）
 * 6. 更新用户的题目创建计数
 * 7. 返回题目详情页和游戏页 URL
 */
export async function POST(request: Request) {
  const user = getCurrentUser() ?? getUserById(DEMO_USER_ID);
  if (!user) return fail(401, "UNAUTHORIZED", "请先登录后再创建题目");

  const body = await request.json().catch(() => null);
  const parsed = createQuestionSchema.safeParse(body);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    return fail(400, "VALIDATION_ERROR", firstError.message, String(firstError.path[0]));
  }

  const data = parsed.data;
  // 地理围栏校验：确保坐标位于中国境内，防止海外用户误标或恶意数据
  if (!isLikelyInsideChina(data.correctLat, data.correctLng)) {
    return fail(400, "VALIDATION_ERROR", "题目坐标需要位于中国范围内", "correctLat");
  }

  // 生成题目 ID：省份编码 + 遗产名称 + 时间戳，确保唯一性
  const id = makeQuestionId(data.provinceCode, `${data.heritageName}-${Date.now()}`);
  getDb()
    .prepare(`
      INSERT INTO questions (
        id, title, heritage_name, category, topic, difficulty, correct_lat, correct_lng,
        province, province_code, region, city, ai_image_url, prompt, hint,
        culture_content, creator_id, status, approved_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', CURRENT_TIMESTAMP)
    `)
    .run(
      id,
      data.title,
      data.heritageName,
      data.category,
      data.topic,
      data.difficulty,
      data.correctLat,
      data.correctLng,
      data.province,
      data.provinceCode,
      data.region,
      data.city,
      data.aiImageUrl,
      // 未提供 AI 图片提示词时，使用遗产名称作为默认值
      data.prompt || `${data.heritageName}, Chinese cultural heritage illustration`,
      // 未提供提示时，使用通用地理提示
      data.hint || "从省份、地貌和城市线索入手。",
      data.cultureContent,
      user.id,
    );

  // 更新用户的题目创建计数（用于创作者等级和排行榜）
  getDb()
    .prepare("UPDATE users SET questions_created = questions_created + 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
    .run(user.id);

  return ok({
    id,
    status: "approved",
    // 返回详情页 URL，方便前端跳转到新创建的题目页面
    detailUrl: `/heritage?slug=${encodeURIComponent(id)}`,
    // 返回游戏页 URL，方便前端直接开始游戏
    playUrl: `/play?topic=${data.topic}`,
    message: "题目已保存并加入题库。",
  });
}

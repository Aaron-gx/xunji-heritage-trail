/**
 * 房间管理接口 - 创建房间和查询房间状态
 *
 * POST 功能说明（创建房间）：
 * - 已登录用户可创建游戏房间，自动成为房主
 * - 生成 6 位数字房间号（100000-999999），用于其他玩家加入
 * - 支持配置：最大玩家数（2-8）、题目数量、每轮时间（30/60/90秒）、题目分类筛选
 * - 创建者自动加入房间玩家列表
 *
 * GET 功能说明（查询房间）：
 * - 根据房间号查询房间完整状态
 * - 返回：房间配置、玩家列表、观战者列表、当前轮次、题目 ID 列表
 * - 判断当前用户是否为房主或观战者
 *
 * 安全说明：
 * - 创建房间需要登录认证
 * - 查询房间无需登录（方便分享房间链接）
 * - 玩家列表和观战者列表使用 JSON 存储在 SQLite 中（非关系型设计，适合小规模对战）
 */
import { fail, ok } from "@/lib/api/response";
import { getCurrentUser, getUserById, roomPlayerFor } from "@/lib/auth";
import { getDb, RoomRecord, DEMO_USER_ID } from "@/lib/db/sqlite";
import { createRoomSchema } from "@/lib/api/schemas";
import { z } from "zod";

/** 禁用静态缓存，房间数据需要实时同步 */
export const dynamic = "force-dynamic";

/**
 * 生成 6 位随机房间号
 * 范围 100000-999999，确保是 6 位数，方便玩家输入和分享
 * 注意：理论上存在碰撞可能，但 90 万种组合对于小规模应用足够
 */
function makeRoomCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

/**
 * 标准化每轮时间参数
 * 只允许 30、60、90 秒三个合法值，其他值默认为 60 秒
 * 这样设计避免了任意时间值导致的游戏体验问题（太短来不及思考，太长失去紧张感）
 */
function normalizeRoundTime(value: unknown) {
  const seconds = Number(value ?? 60);
  return [30, 60, 90].includes(seconds) ? seconds : 60;
}

/** 查询房间的参数校验 schema */
const getRoomSchema = z.object({
  code: z.string().trim().min(1, "请输入房间号"),
});

/**
 * POST - 创建新房间
 *
 * 流程：
 * 1. 验证用户登录状态
 * 2. 校验请求体参数（题目数量、分类筛选等）
 * 3. 生成唯一房间号和房间 ID
 * 4. 标准化配置参数（玩家数限制、时间限制）
 * 5. 将创建者加入玩家列表
 * 6. 写入数据库
 * 7. 返回房间信息（包含 isHost=true 标识创建者身份）
 */
export async function POST(request: Request) {
  const user = getCurrentUser() ?? getUserById(DEMO_USER_ID);
  if (!user) return fail(401, "UNAUTHORIZED", "请先登录后再创建房间");

  const body = await request.json().catch(() => ({}));
  const parsed = createRoomSchema.safeParse(body);
  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    return fail(400, "VALIDATION_ERROR", firstError.message, String(firstError.path[0]));
  }

  const roomCode = makeRoomCode();
  const id = crypto.randomUUID();
  // 限制最大玩家数在 2-8 之间，默认 2 人对战
  const maxPlayers = Math.max(2, Math.min(8, Number(body.maxPlayers ?? 2)));
  const questionCount = parsed.data.questionCount;
  const roundTimeSec = normalizeRoundTime(body.roundTimeSec);
  // 创建者自动成为第一个玩家
  const players = [roomPlayerFor(user)];

  // 将玩家列表序列化为 JSON 存储（SQLite 不支持数组类型）
  getDb()
    .prepare(`
      INSERT INTO rooms (id, room_code, host_id, max_players, question_count, round_time_sec, category_filter, players_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      id,
      roomCode,
      user.id,
      maxPlayers,
      questionCount,
      roundTimeSec,
      parsed.data.categoryFilter ?? null,
      JSON.stringify(players),
    );

  return ok({
    roomId: id,
    roomCode,
    status: "waiting",      // 新建房间初始状态为"等待中"
    maxPlayers,
    questionCount,
    roundTimeSec,
    players,
    isHost: true,            // 告知前端当前用户是房主
  });
}

/**
 * GET - 查询房间状态
 *
 * 根据房间号查询完整房间信息，用于：
 * - 玩家加入房间后轮询房间状态
 * - 房主等待其他玩家加入
 * - 观战者查看房间信息
 */
export async function GET(request: Request) {
  const user = getCurrentUser() ?? getUserById(DEMO_USER_ID);
  const url = new URL(request.url);
  const parsed = getRoomSchema.safeParse({ code: url.searchParams.get("code") });
  if (!parsed.success) {
    return fail(400, "VALIDATION_ERROR", parsed.error.issues[0].message, "code");
  }

  // 房间号统一转大写查询（确保大小写不敏感）
  const row = getDb().prepare("SELECT * FROM rooms WHERE room_code = ?").get(parsed.data.code.toUpperCase()) as RoomRecord | undefined;
  if (!row) return fail(404, "NOT_FOUND", "room not found");

  const room = row;

  // 安全的 JSON 解析：使用 try-catch 防止数据库中 JSON 格式损坏导致崩溃
  // 这种防御性编程在生产环境中非常重要
  let questionIds: string[] = [];
  let players: any[] = [];
  let spectators: any[] = [];
  try {
    questionIds = JSON.parse(room.question_ids_json || "[]");
  } catch {
    questionIds = [];
  }
  try {
    players = JSON.parse(room.players_json || "[]");
  } catch {
    players = [];
  }
  try {
    spectators = JSON.parse(room.spectators_json || "[]");
  } catch {
    spectators = [];
  }

  // 判断当前用户是否为观战者（用于前端展示不同 UI）
  const isSpectator = user ? spectators.some((s: any) => s.id === user.id) : false;

  return ok({
    id: room.id,
    roomCode: room.room_code,
    status: room.status,                // waiting / playing / finished
    maxPlayers: room.max_players,
    questionCount: room.question_count,
    roundTimeSec: room.round_time_sec ?? 60,
    categoryFilter: room.category_filter,
    currentRound: room.current_round,   // 当前轮次（游戏开始后从 1 递增）
    questionIds,                         // 已选题目 ID 列表
    players,                             // 玩家列表
    spectators,                          // 观战者列表
    isHost: Boolean(user && room.host_id === user.id),   // 是否为房主
    isSpectator,                         // 是否为观战者
    createdAt: room.created_at,
  });
}

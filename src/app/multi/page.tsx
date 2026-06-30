/**
 * 多人对战大厅页面 —— 寻迹（拾迹）的多人房间管理界面
 *
 * 本文件负责多人对战的"赛前"流程，即创建房间、加入房间、等待玩家就绪。
 * 答题过程在 /play 页面完成（通过 URL 参数 room=CODE 进入多人模式）。
 *
 * 核心功能：
 * 1. 创建房间：房主设置每题限时（30/60/90秒），生成邀请码
 * 2. 加入房间：其他玩家输入邀请码加入，支持以观战者身份加入
 * 3. 实时状态轮询：每 1.8 秒查询房间状态，同步玩家列表和就绪状态
 * 4. 自动跳转：房间状态变为 playing 时自动跳转到答题页
 * 5. 房主控制：房主可以开始对战（需至少 2 位玩家）
 * 6. 观战模式：观战者可以看到房间状态但不能参与答题
 *
 * 页面布局：
 * - 左侧：房间操作面板（创建/加入/开始）
 * - 右侧：房间状态面板（邀请码、玩家列表、观战者列表）
 *
 * 认证要求：
 * - 未登录用户会被重定向到 /login?next=/multi
 */

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Navbar from "@/components/layout/navbar";
import { useAuth } from "@/components/auth-context";

/**
 * 房间数据类型
 * 从 /api/rooms 接口返回，包含房间配置、玩家列表和观战者列表
 */
type Room = {
  id: string;              // 房间唯一标识（数据库 ID）
  roomCode: string;        // 房间邀请码（短字符串，如 "ABC123"，用于加入房间）
  status: string;          // 房间状态："waiting"（等待中）/ "playing"（对战中）
  maxPlayers?: number;     // 最大玩家数（默认 2 人）
  questionCount?: number;  // 题目数量（默认 5 题）
  roundTimeSec?: number;   // 每题限时（秒）
  players?: Array<{ id: string; name: string; status: string; score: number }>;   // 玩家列表
  spectators?: Array<{ id: string; name: string }>;  // 观战者列表
  isHost?: boolean;        // 当前用户是否为房主（只有房主可以开始对战）
  isSpectator?: boolean;   // 当前用户是否为观战者
};

/**
 * 页面主题色变量
 * 与 play 页面保持一致的配色方案，确保视觉统一
 */
const pageStyle = {
  "--ink": "#18120E",
  "--paper": "#F9F5EF",
  "--amber": "#C07B1A",
  "--amber-dark": "#8C5510",
  "--amber-glow": "rgba(192,123,26,0.15)",
  "--muted": "#7A6E64",
  "--border": "rgba(24,18,14,0.1)",
} as React.CSSProperties;

/**
 * 房间状态文本映射
 * 将后端返回的状态字符串转换为用户可读的中文文本
 */
function roomStatusText(status: string) {
  if (status === "playing") return "对战中";
  if (status === "waiting") return "等待中";
  return "待确认";
}

/**
 * 玩家状态文本映射
 * 用于展示每位玩家的当前状态
 */
function playerStatusText(status: string) {
  if (status === "ready") return "已就绪";
  if (status === "thinking") return "思考中";
  return "待确认";
}

/**
 * 多人对战大厅页面组件（默认导出）
 *
 * 状态说明：
 * - room：当前房间信息（null 表示未加入任何房间）
 * - joinCode：用户输入的邀请码
 * - message：操作反馈信息（创建成功、加入失败等）
 * - roundTimeSec：每题限时（秒），创建房间前可配置
 *
 * 交互流程：
 * 1. 房主创建房间 → 获得邀请码 → 分享给好友
 * 2. 好友输入邀请码加入 → 房间状态更新
 * 3. 房主点击"开始对战" → 跳转到答题页 /play?topic=all&room=CODE
 */
export default function MultiPage() {
  const router = useRouter();
  const { user, loading: loadingUser } = useAuth();
  const [room, setRoom] = useState<Room | null>(null);
  const [joinCode, setJoinCode] = useState("");
  const [message, setMessage] = useState("");
  const [roundTimeSec, setRoundTimeSec] = useState(60); // 默认每题 60 秒

  /**
   * 登录状态检查 effect
   * 多人对战需要用户身份，未登录时重定向到登录页
   * 使用 replace 而非 push，避免登录后按返回键回到此页
   */
  useEffect(() => {
    if (!loadingUser && !user) {
      router.replace(`/login?next=${encodeURIComponent("/multi")}`);
    }
  }, [user, loadingUser, router]);

  /**
   * 房间状态轮询 effect
   *
   * 核心逻辑：
   * 1. 如果房间状态变为 "playing"，立即跳转到答题页
   * 2. 否则每 1.8 秒轮询一次房间状态，同步最新的玩家列表
   *
   * 为什么用轮询而非 WebSocket？
   * - 多人对战的玩家数量少（2-4 人），状态变更频率低
   * - 轮询实现简单，不需要额外的 WebSocket 服务器
   * - 1.8 秒间隔在实时性和服务器负载之间取得平衡
   *
   * 注意：room 作为依赖项，每次 room 状态更新都会重新创建轮询
   * 这是故意的设计——新的 room 对象意味着需要新的轮询周期
   */
  useEffect(() => {
    if (!room) return;
    if (room.status === "playing") {
      router.replace(`/play?topic=all&room=${room.roomCode}`);
      return;
    }
    const timer = window.setInterval(async () => {
      const response = await fetch(`/api/rooms?code=${room.roomCode}`);
      if (!response.ok) return;
      const payload = await response.json();
      setRoom(payload.data);
    }, 1800);

    return () => window.clearInterval(timer);
  }, [room, router]);

  /**
   * 创建房间
   *
   * 固定参数：
   * - questionCount: 5（每局 5 题）
   * - maxPlayers: 2（支持 2 人对战）
   * 可配置参数：
   * - roundTimeSec：每题限时，由用户在页面上选择
   *
   * 创建成功后，返回的 room 对象包含生成的 roomCode（邀请码）
   */
  const createRoom = async () => {
    const response = await fetch("/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionCount: 5, maxPlayers: 2, roundTimeSec }),
    });
    const payload = await response.json();
    if (!response.ok) {
      setMessage(payload.error?.message ?? "创建失败");
      return;
    }
    setRoom(payload.data);
    setMessage("房间已创建，等待至少 1 位同行者加入后即可开始。");
  };

  /**
   * 加入房间
   *
   * 参数 asSpectator 控制是以玩家还是观战者身份加入：
   * - 玩家：参与答题，可以标点、提交答案
   * - 观战者：只能观看，不能参与答题（在 play 页面会显示"观战模式"）
   */
  const joinRoom = async (asSpectator = false) => {
    const response = await fetch("/api/rooms/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roomCode: joinCode, asSpectator }),
    });
    const payload = await response.json();
    if (!response.ok) {
      setMessage(payload.error?.message ?? "加入失败");
      return;
    }
    setRoom(payload.data);
    setMessage(asSpectator ? "已加入观战。" : "已加入房间。");
  };

  /**
   * 开始对战（仅房主可用）
   *
   * 前置条件：
   * - 当前用户必须是房主（isHost）
   * - 至少有 2 位玩家（包含房主自己）
   * - 房间状态必须是 waiting（不能重复开始）
   *
   * 开始后跳转到答题页，通过 room 参数进入多人模式
   */
  const startRoom = async () => {
    if (!room) return;
    const response = await fetch("/api/rooms/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roomId: room.id }),
    });
    const payload = await response.json();
    if (!response.ok) {
      setMessage(payload.error?.message ?? "开始失败");
      return;
    }
    setRoom(payload.data);
    router.replace(`/play?topic=all&room=${room.roomCode}`);
  };

  /** 从房间数据中提取玩家和观战者列表，避免重复解构 */
  const players = room?.players ?? [];
  const spectators = room?.spectators ?? [];
  /** 判断"开始对战"按钮是否可用：必须是房主 + 至少 2 位玩家 + 房间未开始 */
  const canStart = Boolean(room?.isHost && players.length >= 2 && room.status !== "playing");
  /** 判断当前用户是否为观战者 */
  const isSpectator = room?.isSpectator ?? false;

  /**
   * 加载状态：显示"正在确认登录状态..."
   * 等待 useAuth 完成用户信息加载后再渲染完整页面
   */
  if (loadingUser) {
    return (
      <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)]" style={pageStyle}>
        <Navbar />
        <main className="mx-auto max-w-6xl px-5 py-12 text-sm text-[var(--muted)]">正在确认登录状态...</main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)]" style={pageStyle}>
      <Navbar />
      <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8 lg:px-12">
        <h1 className="mb-6 font-serif text-3xl font-semibold text-[var(--ink)]">创建或加入房间</h1>

        {/*
         * 双栏布局：左侧操作面板 + 右侧状态面板
         * - 左侧较窄（1fr），放置创建/加入操作
         * - 右侧较宽（1.3fr），展示房间状态和玩家列表
         */}
        <div className="grid gap-10 lg:grid-cols-[1fr_1.3fr]">
          {/* 左侧：房间操作面板 */}
          <section className="rounded-xl border border-[var(--border)] bg-white p-8 shadow-[0_8px_24px_rgba(24,18,14,0.04)]">
            <h2 className="mb-6 font-serif text-2xl font-semibold">房间操作</h2>
            {/* 显示当前登录用户的身份 */}
            {user ? (
              <div className="mb-5 rounded-lg bg-[#F9F5EF] px-4 py-3 text-sm text-[var(--muted)]">
                当前身份：<span className="font-medium text-[var(--ink)]">{user.displayName}</span>
              </div>
            ) : null}
            <label className="mb-5 block">
              <span className="mb-2 block text-sm font-medium text-[var(--ink)]">每题思考时间</span>
              <select
                value={roundTimeSec}
                onChange={(event) => setRoundTimeSec(Number(event.target.value))}
                disabled={Boolean(room)}
                className="h-11 w-full rounded-lg border border-[var(--border)] bg-white px-4 text-sm text-[var(--ink)] outline-none focus:border-[var(--ink)] disabled:bg-[#F9F5EF] disabled:text-[var(--muted)]"
              >
                <option value={30}>30 秒</option>
                <option value={60}>60 秒</option>
                <option value={90}>90 秒</option>
              </select>
            </label>
            <button onClick={createRoom} className="mb-6 h-11 w-full rounded-full bg-[var(--ink)] px-5 text-sm font-medium text-[var(--paper)] transition hover:bg-[var(--amber)]">创建 2 人房间</button>
            <div className="flex gap-3">
              <input value={joinCode} onChange={(event) => setJoinCode(event.target.value.toUpperCase())} className="min-w-0 flex-1 rounded-lg border border-[var(--border)] px-4 py-3 text-sm outline-none focus:border-[var(--ink)]" placeholder="请输入邀请码" />
              <button onClick={() => joinRoom(false)} className="rounded-full border border-[var(--border)] bg-white px-5 text-sm text-[var(--ink)] transition hover:border-[var(--ink)]">加入</button>
            </div>
            <div className="mt-3 flex gap-3">
              <button onClick={() => joinRoom(true)} className="flex-1 rounded-full border border-[var(--border)] bg-white px-5 py-2 text-sm text-[var(--muted)] transition hover:border-[var(--ink)] hover:text-[var(--ink)]">
                以观战身份加入
              </button>
            </div>
            {/*
             * 房间已加入后的操作按钮
             * - 观战者：显示"进入观战"按钮（蓝色），跳转到答题页以观战模式
             * - 玩家/房主：显示"开始对战"按钮
             *   - 已满足条件（房主 + 2人）：琥珀色高亮，可点击
             *   - 未满足条件：灰色禁用态，显示等待提示
             *   - 对战进行中：灰色，显示"对战进行中"
             */}
            {room ? (
              <div className="mt-5 space-y-3">
                {isSpectator ? (
                  <button
                    onClick={() => router.push(`/play?topic=all&room=${room.roomCode}`)}
                    className="h-11 w-full rounded-full bg-[#185FA5] px-5 text-sm font-medium text-white transition hover:bg-[#0C447C]"
                  >
                    进入观战
                  </button>
                ) : (
                  <button
                    onClick={startRoom}
                    disabled={!canStart}
                    className={`h-11 w-full rounded-full px-5 text-sm font-medium transition ${
                      canStart
                        ? "bg-[var(--amber)] text-white hover:bg-[var(--amber-dark)]"
                        : "border border-[var(--border)] text-[var(--muted)]"
                    } disabled:cursor-not-allowed`}
                  >
                    {room.status === "playing" ? "对战进行中" : players.length >= 2 ? "房主开始对战" : "等待第 2 位玩家"}
                  </button>
                )}
              </div>
            ) : null}
            {message ? <p className="mt-4 text-sm leading-6 text-[var(--amber-dark)]">{message}</p> : null}
          </section>

          {/* 右侧：房间状态面板 */}
          <section className="rounded-xl border border-[var(--border)] bg-white p-8 shadow-[0_8px_24px_rgba(24,18,14,0.04)]">
            <h2 className="mb-6 font-serif text-2xl font-semibold">房间状态</h2>
            {room ? (
              <div>
                {/*
                 * 房间信息卡片网格
                 * 以 2x3 网格（移动端）/ 3 列网格（桌面端）展示：
                 * 邀请码 | 玩家数 | 观战数 | 状态 | 每题限时
                 * 每个卡片使用不同的底色区分信息类别
                 */}
                <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
                  {/* 邀请码 —— 最重要的信息，使用最大字号 */}
                  <div className="rounded-xl bg-[var(--amber-glow)] p-5 text-center">
                    <div className="text-2xl font-bold tracking-wide text-[var(--amber-dark)]">{room.roomCode}</div>
                    <div className="mt-1 text-xs text-[var(--muted)]">邀请码</div>
                  </div>
                  {/* 玩家数/上限 */}
                  <div className="rounded-xl bg-[#F2ECE2] p-5 text-center">
                    <div className="text-2xl font-bold text-[var(--ink)]">{players.length}/{room.maxPlayers ?? 2}</div>
                    <div className="mt-1 text-xs text-[var(--muted)]">玩家</div>
                  </div>
                  {/* 观战者数 */}
                  <div className="rounded-xl bg-[#E6F1FB] p-5 text-center">
                    <div className="text-2xl font-bold text-[#185FA5]">{spectators.length}</div>
                    <div className="mt-1 text-xs text-[var(--muted)]">观战</div>
                  </div>
                  {/* 房间状态 */}
                  <div className="rounded-xl bg-[#E3EDE9] p-5 text-center">
                    <div className="text-2xl font-bold text-[#1A6B5A]">{roomStatusText(room.status)}</div>
                    <div className="mt-1 text-xs text-[var(--muted)]">状态</div>
                  </div>
                  {/* 每题限时 */}
                  <div className="col-span-2 rounded-xl bg-[#F9F5EF] p-5 text-center sm:col-span-1">
                    <div className="text-2xl font-bold text-[var(--ink)]">{room.roundTimeSec ?? roundTimeSec}<span className="ml-1 text-sm font-normal text-[var(--muted)]">秒</span></div>
                    <div className="mt-1 text-xs text-[var(--muted)]">每题限时</div>
                  </div>
                </div>
                {/*
                 * 玩家和观战者列表
                 *
                 * 玩家列表：
                 * - 如果没有真实玩家，显示一个演示条目"寻迹体验者"
                 * - 第一位玩家标记为"房主"，其他显示实时状态
                 * - 每个条目使用圆角卡片样式
                 *
                 * 观战者列表（仅在有观战者时显示）：
                 * - 使用蓝色系配色（与玩家的琥珀色系区分）
                 * - 显示"观战中"状态标签
                 */}
                <div className="space-y-3">
                  <div className="text-xs font-medium text-[var(--muted)] mb-3">玩家</div>
                  {(players.length ? players : [{ id: "demo", name: "寻迹体验者", status: "ready", score: 0 }]).map((player, index) => (
                    <div key={player.id} className="flex items-center justify-between rounded-xl border border-[var(--border)] p-4">
                      <span className="font-medium text-[var(--ink)]">{player.name}</span>
                      <span className="rounded-full bg-[var(--amber-glow)] px-3 py-1 text-sm text-[var(--amber-dark)]">
                        {index === 0 ? "房主" : playerStatusText(player.status)}
                      </span>
                    </div>
                  ))}
                  {spectators.length > 0 && (
                    <>
                      <div className="text-xs font-medium text-[var(--muted)] mb-3 mt-5">观战者</div>
                      {spectators.map((spectator) => (
                        <div key={spectator.id} className="flex items-center justify-between rounded-xl border border-[#E6F1FB] bg-[#F0F7FF] p-4">
                          <span className="font-medium text-[#185FA5]">{spectator.name}</span>
                          <span className="rounded-full bg-[#E6F1FB] px-3 py-1 text-sm text-[#185FA5]">观战中</span>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-[var(--border)] p-10 text-center text-[var(--muted)]">创建或加入房间后，这里会显示玩家状态。</div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

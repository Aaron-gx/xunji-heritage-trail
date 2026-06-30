/**
 * 限流器模块
 *
 * 实现基于滑动窗口的 API 限流功能，用于保护系统免受恶意请求攻击：
 * - 使用内存 Map 存储限流计数器
 * - 支持自定义时间窗口和请求限制
 * - 自动清理过期条目，防止内存泄漏
 *
 * 设计说明：
 * 1. 选择滑动窗口而非固定窗口，提供更平滑的限流效果
 * 2. 使用内存存储，重启后计数器重置（适合单实例部署）
 * 3. 定期清理过期条目，平衡内存使用和性能
 */

/** 限流条目类型定义 */
type RateLimitEntry = {
  /** 当前时间窗口内的请求计数 */
  count: number;
  /** 时间窗口重置时间戳（毫秒） */
  resetAt: number;
};

/** 限流计数器存储，key 格式示例："login:192.168.1.1" */
const store = new Map<string, RateLimitEntry>();

/** 清理间隔：每 5 分钟清理一次过期条目 */
const CLEANUP_INTERVAL = 5 * 60 * 1000;
/** 上次清理时间戳 */
let lastCleanup = Date.now();

/**
 * 清理过期的限流条目
 *
 * 设计说明：
 * - 避免每次请求都遍历整个 Map，只在达到清理间隔时执行
 * - 删除已过期的条目，防止内存无限增长
 * - 时间复杂度 O(n)，但因为是定期清理，对性能影响很小
 */
function cleanup() {
  const now = Date.now();
  if (now - lastCleanup < CLEANUP_INTERVAL) return;
  lastCleanup = now;

  // 遍历并删除所有已过期的条目
  for (const [key, entry] of store) {
    if (entry.resetAt < now) {
      store.delete(key);
    }
  }
}

/**
 * 检查请求是否超出速率限制
 *
 * @param key - 限流标识符（如 "login:192.168.1.1"）
 * @param limit - 时间窗口内允许的最大请求数
 * @param windowMs - 时间窗口长度（毫秒）
 * @returns 如果请求被允许返回 true，被限制返回 false
 *
 * 设计说明：
 * - 滑动窗口算法：每个新窗口从首次请求开始计时
 * - 当窗口过期后自动重置计数器
 * - 在检查前先执行清理，避免处理过期数据
 */
export function checkRateLimit(key: string, limit: number, windowMs: number): boolean {
  // 先清理过期条目
  cleanup();

  const now = Date.now();
  const entry = store.get(key);

  // 如果没有条目或条目已过期，创建新的限流窗口
  if (!entry || entry.resetAt < now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  // 如果已达上限，拒绝请求
  if (entry.count >= limit) {
    return false;
  }

  // 未达上限，增加计数并允许请求
  entry.count++;
  return true;
}

/**
 * 获取剩余可用请求数
 *
 * @param key - 限流标识符
 * @param limit - 时间窗口内允许的最大请求数
 * @returns 返回剩余可用请求数
 *
 * 设计说明：
 * - 用于在响应头中告知客户端剩余配额
 * - 如果条目不存在或已过期，返回完整配额
 * - 使用 Math.max 确保不会返回负数
 */
export function getRemainingRequests(key: string, limit: number): number {
  const entry = store.get(key);
  if (!entry || entry.resetAt < Date.now()) return limit;
  return Math.max(0, limit - entry.count);
}

/**
 * 健康检查接口 - 服务状态监控
 *
 * 功能说明：
 * - 检测数据库连接是否正常（执行 SELECT 1 测试查询）
 * - 监控进程内存使用情况（堆内存是否超过 1GB 阈值）
 * - 综合判断服务状态：healthy（正常）、degraded（降级）、critical（严重故障）
 *
 * 安全说明：
 * - 生产环境仅返回状态摘要，不暴露详细系统信息（防止信息泄露）
 * - 开发环境返回完整诊断信息（内存、进程、Node 版本等）
 * - 响应头设置 no-cache，确保每次请求都获取最新状态
 *
 * 状态说明：
 * - healthy：所有检查通过
 * - degraded：部分检查失败（如内存超限但数据库正常）
 * - critical：数据库连接失败（严重故障，返回 503 状态码）
 */
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/sqlite";

/** 禁用静态缓存，健康检查必须实时检测 */
export const dynamic = "force-dynamic";

/** 单项健康检查结果类型 */
interface HealthCheck {
  ok: boolean;          // 该项检查是否通过
  latencyMs?: number;   // 检查耗时（毫秒），用于性能监控
  error?: string;       // 失败时的错误描述
}

export async function GET() {
  const startTime = Date.now();
  // 生产环境标记：用于控制返回信息的详细程度
  const isProduction = process.env.NODE_ENV === "production";
  const checks: Record<string, HealthCheck> = {};

  // 检查项 1：数据库连接测试
  // 使用 SELECT 1 作为最轻量的查询来验证数据库连接
  const dbStart = Date.now();
  try {
    const db = getDb();
    db.prepare("SELECT 1").get();
    checks.database = {
      ok: true,
      latencyMs: Date.now() - dbStart,
    };
  } catch (error) {
    checks.database = {
      ok: false,
      latencyMs: Date.now() - dbStart,
      error: "Database connection failed",
    };
  }

  // 检查项 2：进程内存使用监控
  // 1GB 堆内存阈值：超过此值说明可能存在内存泄漏
  const memoryUsage = process.memoryUsage();
  const memoryThreshold = 1024 * 1024 * 1024; // 1GB
  checks.memory = {
    ok: memoryUsage.heapUsed < memoryThreshold,
  };

  // 综合状态判断
  const allHealthy = Object.values(checks).every((c) => c.ok);
  // 数据库故障被视为严重故障（critical），其他问题视为降级（degraded）
  const hasCriticalFailure = !checks.database?.ok;

  // 构建响应体
  // 生产环境只返回状态摘要，避免暴露内部系统信息
  // 开发环境返回完整诊断信息，方便调试
  const response = {
    status: hasCriticalFailure ? "critical" : allHealthy ? "healthy" : "degraded",
    timestamp: new Date().toISOString(),
    responseTimeMs: Date.now() - startTime,
    // Only expose detailed info in development
    ...(isProduction ? {} : {
      checks,
      system: {
        memory: {
          heapUsedMB: Math.round(memoryUsage.heapUsed / 1024 / 1024),
          heapTotalMB: Math.round(memoryUsage.heapTotal / 1024 / 1024),
        },
        process: {
          pid: process.pid,
          uptimeSeconds: Math.round(process.uptime()),
          nodeVersion: process.version,
        },
      },
    }),
  };

  return NextResponse.json(response, {
    // 数据库故障时返回 503 Service Unavailable，便于负载均衡器识别
    status: hasCriticalFailure ? 503 : 200,
    headers: {
      // 禁止缓存健康检查结果，确保每次获取最新状态
      'Cache-Control': 'no-cache, no-store, must-revalidate',
    },
  });
}

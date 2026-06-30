/**
 * API 响应辅助函数模块
 *
 * 提供统一的 API 响应格式，确保前后端数据交互的一致性：
 * - 成功响应：包含 data 和 meta 信息
 * - 错误响应：包含 error 详细信息和 HTTP 状态码
 *
 * 设计说明：
 * 1. 所有响应都包含 request_id，便于日志追踪和问题排查
 * 2. 使用泛型支持任意数据类型
 * 3. 错误响应区分错误类型（type）和具体字段（field）
 */

import { NextResponse } from "next/server";

/**
 * 返回成功响应
 *
 * @param data - 响应数据（泛型）
 * @param meta - 可选的元数据
 * @returns 标准化的成功响应
 *
 * 响应格式：
 * ```json
 * {
 *   "code": 200,
 *   "data": { ... },
 *   "meta": { "request_id": "uuid" }
 * }
 * ```
 */
export function ok<T>(data: T, meta: Record<string, unknown> = {}) {
  return NextResponse.json({
    code: 200,
    data,
    meta: {
      // 生成唯一请求 ID，用于日志追踪
      request_id: crypto.randomUUID(),
      ...meta,
    },
  });
}

/**
 * 返回错误响应
 *
 * @param status - HTTP 状态码（如 400、401、500）
 * @param type - 错误类型（如 "validation_error"、"auth_error"）
 * @param message - 错误描述信息（用户可读）
 * @param field - 可选的错误字段名（用于表单验证错误）
 * @returns 标准化的错误响应
 *
 * 响应格式：
 * ```json
 * {
 *   "code": 400,
 *   "error": { "type": "validation_error", "message": "...", "field": "username" },
 *   "meta": { "request_id": "uuid" }
 * }
 * ```
 */
export function fail(status: number, type: string, message: string, field?: string) {
  return NextResponse.json(
    {
      code: status,
      error: { type, message, field },
      meta: { request_id: crypto.randomUUID() },
    },
    { status },
  );
}

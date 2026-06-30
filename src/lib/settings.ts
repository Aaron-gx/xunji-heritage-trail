/**
 * 系统设置辅助模块
 *
 * 提供 settings 表的读写辅助函数：
 * - isRegistrationEnabled: 检查注册功能是否开启
 * - setRegistrationEnabled: 设置注册开关
 * - getSetting: 通用读取函数
 * - setSetting: 通用写入函数
 */

import { getDb } from "@/lib/db/sqlite";

/**
 * 读取系统设置
 * @param key - 设置键名
 * @param defaultValue - 键不存在时的默认值
 * @returns 设置值字符串
 */
export function getSetting(key: string, defaultValue: string = ""): string {
  const row = getDb()
    .prepare("SELECT value FROM settings WHERE key = ?")
    .get(key) as { value: string } | undefined;
  return row?.value ?? defaultValue;
}

/**
 * 写入系统设置（UPSERT）
 * @param key - 设置键名
 * @param value - 设置值
 */
export function setSetting(key: string, value: string): void {
  getDb()
    .prepare(
      `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP`
    )
    .run(key, value);
}

/**
 * 检查注册功能是否开启
 * @returns true 表示注册开启
 */
export function isRegistrationEnabled(): boolean {
  return getSetting("registration_enabled", "true") === "true";
}

/**
 * 设置注册开关
 * @param enabled - true 开启，false 关闭
 */
export function setRegistrationEnabled(enabled: boolean): void {
  setSetting("registration_enabled", enabled ? "true" : "false");
}

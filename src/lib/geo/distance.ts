/**
 * 球面距离计算模块
 *
 * 使用 Haversine 公式计算地球上两点之间的最短距离（大圆距离）：
 * - 适用于地理定位应用中的距离计算
 * - 精度足以满足日常应用需求（误差约 0.3%）
 *
 * 设计说明：
 * 1. 选择 Haversine 公式而非 Vincenty 公式，因为前者计算更简单且精度足够
 * 2. 地球半径使用 6371 km（平均半径），而非赤道或极地半径
 * 3. 同时提供中国范围判断函数，用于数据清洗和验证
 */

/** 地球平均半径（公里） */
const EARTH_RADIUS_KM = 6371;

/**
 * 角度转弧度
 *
 * @param value - 角度值
 * @returns 返回弧度值
 *
 * 设计说明：
 * - JavaScript 的三角函数使用弧度制
 * - π 弧度 = 180 度
 */
function toRadians(value: number) {
  return (value * Math.PI) / 180;
}

/**
 * 使用 Haversine 公式计算两点间的球面距离
 *
 * @param a - 第一个点（纬度和经度）
 * @param b - 第二个点（纬度和经度）
 * @returns 返回距离（公里）
 *
 * 算法原理：
 * Haversine 公式考虑了地球的球形特性，比简单的欧几里得距离更准确
 * 公式：d = 2r * arcsin(sqrt(sin²(Δlat/2) + cos(lat1) * cos(lat2) * sin²(Δlng/2)))
 */
export function haversineDistanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
) {
  // 计算纬度和经度差值（弧度）
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  // 转换纬度为弧度
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  // Haversine 公式核心计算
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;

  // 返回距离（公里）
  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/**
 * 判断坐标是否在中国境内
 *
 * @param lat - 纬度
 * @param lng - 经度
 * @returns 如果坐标在中国大致范围内返回 true
 *
 * 设计说明：
 * - 使用简化的矩形边界判断，覆盖中国领土的主要范围
 * - 纬度范围：18°N（曾母暗沙）到 54°N（漠河）
 * - 经度范围：73°E（帕米尔高原）到 135°E（黑龙江与乌苏里江交汇处）
 * - 该判断为粗略估计，不考虑国界线的精确形状
 */
export function isLikelyInsideChina(lat: number, lng: number) {
  return lat >= 18 && lat <= 54 && lng >= 73 && lng <= 135;
}

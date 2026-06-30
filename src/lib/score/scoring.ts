/**
 * 距离评分算法模块
 *
 * 根据用户提交的坐标与正确答案的距离计算得分：
 * - 距离越近，得分越高
 * - 支持省份和地区判断的加分机制
 * - 使用分段函数确保评分的公平性和可预测性
 *
 * 评分规则：
 * 1. 距离 < 50km：满分 100 分
 * 2. 距离 50-200km：80-95 分（线性插值）
 * 3. 距离 200-500km：60-80 分（线性插值）
 * 4. 距离 > 500km：0-30 分（线性衰减）
 * 5. 省份正确：最低 60 分
 * 6. 地区正确：最低 30 分
 */

import { haversineDistanceKm } from "@/lib/geo/distance";

/**
 * 评分输入参数类型
 */
export type ScoreInput = {
  /** 用户提交的纬度 */
  submittedLat: number;
  /** 用户提交的经度 */
  submittedLng: number;
  /** 正确答案纬度 */
  correctLat: number;
  /** 正确答案经度 */
  correctLng: number;
  /** 省份是否判断正确（可选） */
  provinceCorrect?: boolean;
  /** 地区是否判断正确（可选） */
  regionCorrect?: boolean;
};

/**
 * 计算用户得分
 *
 * @param input - 评分输入参数
 * @returns 返回距离（公里）和得分（0-100）
 *
 * 评分算法设计：
 * - 使用分段线性函数，确保评分规则简单透明
 * - 距离阈值（50/200/500km）经过实际测试调整
 * - 加分机制鼓励用户至少判断对大区域
 */
export function calculateScore(input: ScoreInput) {
  // 计算用户提交坐标与正确答案的距离
  const distanceKm = haversineDistanceKm(
    { lat: input.submittedLat, lng: input.submittedLng },
    { lat: input.correctLat, lng: input.correctLng },
  );

  // 根据距离分段计算基础分数
  let baseScore: number;
  if (distanceKm < 50) {
    // 50km 以内：满分
    baseScore = 100;
  } else if (distanceKm < 200) {
    // 50-200km：80-95 分线性插值
    baseScore = 80 + ((200 - distanceKm) / 150) * 15;
  } else if (distanceKm < 500) {
    // 200-500km：60-80 分线性插值
    baseScore = 60 + ((500 - distanceKm) / 300) * 20;
  } else {
    // 500km 以上：0-30 分线性衰减
    baseScore = Math.max(0, 30 - distanceKm / 100);
  }

  // 应用省份和地区判断的加分机制
  let minScore = baseScore;
  if (input.provinceCorrect) minScore = Math.max(minScore, 60);
  if (input.regionCorrect) minScore = Math.max(minScore, 30);

  return {
    // 距离保留一位小数
    distanceKm: Math.round(distanceKm * 10) / 10,
    // 得分限制在 0-100 之间，取整
    score: Math.max(0, Math.min(100, Math.round(Math.max(baseScore, minScore)))),
  };
}

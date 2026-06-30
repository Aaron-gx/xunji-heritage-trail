/**
 * 非遗地理编码模块
 *
 * 将非遗项目的文本地址转换为地理坐标：
 * - 支持从预处理的地理编码文件中查找坐标
 * - 提供降级方案：使用省会城市坐标作为近似值
 * - 返回坐标精度信息，便于评估数据质量
 *
 * 设计说明：
 * 1. 地理编码文件包含预先处理好的坐标数据
 * 2. 三级精度：区县级 > 市级 > 省级
 * 3. 使用缓存避免重复读取文件
 */

import fs from "node:fs";
import path from "node:path";
import { provinceCenterByAdminCode } from "@/lib/data/provincecenters";

/**
 * 项目位置信息类型（输入参数）
 */
type ProjectWithLocation = {
  /** 省份文本描述 */
  province_text: string;
  /** 原始地址信息 */
  raw?: {
    address?: string;
    city?: string;
    area?: string;
  };
};

/**
 * 非遗地理编码数据类型
 */
export type HeritageGeocode = {
  /** 位置关键词（用于查找） */
  key: string;
  /** 显示标签（如地区名称） */
  label: string;
  /** 行政区划代码 */
  adcode: string;
  /** 匹配到的行政区划代码 */
  matchedAdcode: string;
  /** 坐标精度（district=区县级, city=市级, province=省级） */
  precision: "district" | "city" | "province";
  /** 纬度 */
  lat: number;
  /** 经度 */
  lng: number;
  /** 数据来源 */
  source: string;
  /** 置信度（0-1） */
  confidence: number;
  /** 关联项目数量 */
  projectCount: number;
};

/**
 * 地理编码文件格式
 */
type HeritageGeocodeFile = {
  geocodes?: Record<string, HeritageGeocode>;
};

/** 地理编码缓存，避免重复读取文件 */
let geocodeCache: Record<string, HeritageGeocode> | null = null;

/**
 * 标准化位置关键词
 *
 * @param value - 原始位置字符串
 * @returns 标准化后的字符串（去除空格）
 *
 * 设计说明：
 * - 去除所有空白字符，确保匹配的一致性
 */
export function normalizeLocationKey(value: string | undefined) {
  return String(value || "").replace(/\s+/g, "").trim();
}

/**
 * 加载地理编码数据
 *
 * 从 JSON 文件中读取预处理的地理编码数据
 *
 * 设计说明：
 * - 使用缓存避免重复读取
 * - 文件不存在时返回空对象，不抛出错误
 */
function loadGeocodes() {
  if (geocodeCache) return geocodeCache;
  const filePath = path.join(process.cwd(), "data", "geo", "heritage-geocodes.json");
  try {
    const content = fs.readFileSync(filePath, "utf8");
    geocodeCache = (JSON.parse(content) as HeritageGeocodeFile).geocodes ?? {};
  } catch {
    // 文件不存在或解析失败时使用空对象
    geocodeCache = {};
  }
  return geocodeCache;
}

/**
 * 将精度级别转换为中文描述
 *
 * @param precision - 精度级别
 * @returns 返回中文描述
 */
export function precisionText(precision: HeritageGeocode["precision"]) {
  if (precision === "district") return "区县级";
  if (precision === "city") return "市级";
  return "省级";
}

/**
 * 判断精度是否达到地图展示级别
 *
 * @param precision - 精度级别
 * @returns 如果是区县级或市级返回 true
 *
 * 设计说明：
 * - 省级精度的坐标在地图上展示价值较低
 * - 区县级和市级精度更适合在地图上标注
 */
export function isMapGradePrecision(precision: HeritageGeocode["precision"]) {
  return precision === "district" || precision === "city";
}

/**
 * 解析非遗项目的地理位置
 *
 * @param project - 项目位置信息
 * @returns 返回地理编码数据，未找到返回 null
 *
 * 降级策略：
 * 1. 优先从预处理文件中查找精确坐标
 * 2. 如果找不到，使用省会城市坐标作为近似值
 * 3. 省级坐标的置信度为 0.55，表示数据质量一般
 */
export function resolveHeritageProjectLocation(project: ProjectWithLocation): HeritageGeocode | null {
  // 尝试从预处理文件中查找
  const key = normalizeLocationKey(project.province_text);
  const geocode = loadGeocodes()[key];
  if (geocode) return geocode;

  // 降级方案：使用省会城市坐标
  const provinceCenter = provinceCenterByAdminCode(project.raw?.address);
  if (!provinceCenter) return null;
  return {
    key,
    label: project.province_text || provinceCenter.name,
    adcode: project.raw?.address ?? "",
    matchedAdcode: project.raw?.address ?? "",
    precision: "province",
    lat: provinceCenter.lat,
    lng: provinceCenter.lng,
    source: "local-province-center",
    confidence: 0.55,
    projectCount: 1,
  };
}

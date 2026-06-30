/**
 * 官方非遗项目数据加载模块
 *
 * 从中国非物质文化遗产网加载官方项目数据：
 * - 提供项目查询和筛选功能
 * - 将官方项目转换为题目格式
 * - 支持按专题分类筛选
 *
 * 设计说明：
 * 1. 数据来源：中国非物质文化遗产网（ihchina.cn）
 * 2. 使用缓存避免重复读取文件
 * 3. 只有达到地图展示级别的项目才会被选中
 */

import fs from "node:fs";
import path from "node:path";
import { isMapGradePrecision, precisionText, resolveHeritageProjectLocation } from "@/lib/data/heritagegeocodes";
import { provinceCenterByAdminCode } from "@/lib/data/provincecenters";
import type { QuestionRecord } from "@/lib/db/sqlite";

/**
 * 官方非遗项目数据类型
 */
export type IhchinaProject = {
  /** 项目来源 ID */
  source_id: string;
  /** 项目来源 URL */
  source_url: string;
  /** 项目名称 */
  title: string;
  /** 项目类别（如传统技艺、民俗等） */
  category: string;
  /** 项目类型 */
  project_type: string;
  /** 入选批次（如第一批、第二批） */
  batch: string;
  /** 项目编号 */
  project_number: string;
  /** 申报省份文本 */
  province_text: string;
  /** 保护单位 */
  protect_unit: string;
  /** 项目内容文本 */
  content_text: string;
  /** 原始地址信息 */
  raw?: {
    address?: string;
  };
};

/**
 * 专题分类与官方类别的映射关系
 *
 * 设计说明：
 * - "all" 对应 null，表示不限制类别
 * - 其他专题对应一个或多个官方类别
 */
export const officialTopicCategories = {
  all: null,
  craft: ["传统技艺"],
  festival: ["民俗"],
  stage: ["传统戏剧", "曲艺"],
  "music-dance": ["传统音乐", "传统舞蹈"],
  story: ["民间文学"],
} as const;

/** 项目数据缓存 */
let projectCache: IhchinaProject[] | null = null;

/**
 * 获取所有官方非遗项目
 *
 * @returns 返回项目数组
 *
 * 设计说明：
 * - 使用缓存避免重复读取文件
 * - 文件路径：data/ihchina/projects.json
 */
export function getIhchinaProjects() {
  if (!projectCache) {
    const filePath = path.join(process.cwd(), "data", "ihchina", "projects.json");
    projectCache = JSON.parse(fs.readFileSync(filePath, "utf8")) as IhchinaProject[];
  }
  return projectCache;
}

/**
 * 判断专题是否为官方专题
 *
 * @param topic - 专题代码
 * @returns 如果是官方专题返回 true
 */
export function isOfficialTopic(topic: string | null | undefined) {
  return Boolean(topic && topic in officialTopicCategories);
}

/**
 * 根据来源 ID 查找官方项目
 *
 * @param sourceId - 项目来源 ID
 * @returns 返回匹配的项目，未找到返回 null
 */
export function findOfficialProject(sourceId: string) {
  return getIhchinaProjects().find((project) => project.source_id === sourceId) ?? null;
}

/**
 * 按专题筛选官方项目
 *
 * @param topic - 专题代码
 * @param limit - 返回数量限制
 * @returns 返回随机筛选的项目数组
 *
 * 设计说明：
 * - 使用随机排序，每次调用返回不同的项目组合
 * - 只有达到地图展示级别的项目才会被选中
 */
export function selectOfficialProjects(topic: string | null | undefined, limit: number) {
  // 获取专题对应的类别列表
  const categories = topic && topic in officialTopicCategories
    ? officialTopicCategories[topic as keyof typeof officialTopicCategories]
    : null;

  // 筛选符合条件的项目
  const candidates = getIhchinaProjects().filter((project) => {
    // 检查类别是否匹配
    if (categories && !(categories as readonly string[]).includes(project.category)) return false;
    // 检查地理精度是否达到地图展示级别
    const location = resolveHeritageProjectLocation(project);
    return Boolean(location && isMapGradePrecision(location.precision));
  });

  // 随机排序并返回指定数量
  return candidates
    .map((project) => ({ project, rank: Math.random() }))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map((item) => item.project);
}

/**
 * 生成官方题目 ID
 *
 * @param sourceId - 项目来源 ID
 * @returns 返回格式化的题目 ID（如 "official-12345"）
 */
export function officialQuestionId(sourceId: string) {
  return `official-${sourceId}`;
}

/**
 * 将官方项目转换为题目格式
 *
 * @param project - 官方项目数据
 * @returns 返回题目记录，无法转换返回 null
 *
 * 设计说明：
 * - 只有达到地图展示级别的项目才能成功转换
 * - 题目标题自动生成，包含项目名称和地区信息
 * - 难度根据坐标精度自动设置
 */
export function officialProjectToQuestion(project: IhchinaProject): QuestionRecord | null {
  // 获取省份信息
  const province = provinceCenterByAdminCode(project.raw?.address);
  // 获取地理位置信息
  const location = resolveHeritageProjectLocation(project);
  // 必须同时有省份和地图级别的坐标
  if (!province || !location || !isMapGradePrecision(location.precision)) return null;

  return {
    id: officialQuestionId(project.source_id),
    title: `请在地图上标出"${project.title}"的申报地区：${location.label}。`,
    heritageName: project.title,
    category: project.category,
    topic: "heritage",
    // 区县级精度难度为 2，市级为 1
    difficulty: location.precision === "district" ? 2 : 1,
    correctLat: location.lat,
    correctLng: location.lng,
    province: province.name,
    provinceCode: province.provinceCode,
    region: province.region,
    city: location.label,
    aiImageUrl: "/heritageimages/intoduction.png",
    prompt: `${project.title}，${project.category}，${project.province_text}`,
    hint: `官方申报地区或单位：${project.province_text}；本题按${precisionText(location.precision)}坐标计分。`,
    cultureContent: `${project.content_text}\n\n资料来源：中国非物质文化遗产网国家级非遗代表性项目名录。保护单位：${project.protect_unit || "未标注"}。`,
    status: "approved",
    playCount: 0,
    avgScore: 0,
    creatorId: null,
    createdAt: "",
    approvedAt: "",
  };
}

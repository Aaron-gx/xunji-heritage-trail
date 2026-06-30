/**
 * 非遗知识图谱构建模块
 *
 * 为每个非遗项目构建关系图谱：
 * - 项目基本信息（名称、类别、批次）
 * - 申报地区关系（包含地理坐标和精度信息）
 * - 保护单位关系
 * - 入选批次关系
 *
 * 设计说明：
 * 1. 知识图谱用于前端的可视化展示
 * 2. 关系类型包括：申报地区、项目类别、保护单位、入选批次
 * 3. 地理信息包含精度和置信度，便于评估数据质量
 */

import { resolveHeritageProjectLocation } from "@/lib/data/heritagegeocodes";
import { findOfficialProject } from "@/lib/data/ihchinaprojects";

/**
 * 非遗项目关系类型
 */
export type HeritageGraphRelation = {
  /** 关系类型 */
  type: "申报地区" | "项目类别" | "保护单位" | "入选批次";
  /** 关系目标（如地区名称、类别名称） */
  target: string;
  /** 可选的元数据（如地理坐标、精度等） */
  meta?: Record<string, string | number>;
};

/**
 * 获取非遗项目知识图谱
 *
 * @param sourceId - 项目来源 ID
 * @returns 返回项目信息和关系列表，未找到返回 null
 *
 * 设计说明：
 * - 关系按重要性排序：申报地区 > 项目类别 > 保护单位 > 入选批次
 * - 申报地区关系包含地理坐标，支持地图展示
 */
export function getHeritageProjectGraph(sourceId: string) {
  // 查找官方项目数据
  const project = findOfficialProject(sourceId);
  if (!project) return null;

  // 解析项目的地理位置
  const location = resolveHeritageProjectLocation(project);
  const relations: HeritageGraphRelation[] = [
    {
      type: "项目类别",
      target: project.category,
    },
    {
      type: "入选批次",
      target: project.batch || "未标注",
    },
  ];

  // 添加申报地区关系（包含地理信息）
  if (location) {
    relations.unshift({
      type: "申报地区",
      target: location.label,
      meta: {
        precision: location.precision,
        confidence: location.confidence,
        lat: location.lat,
        lng: location.lng,
      },
    });
  }

  // 添加保护单位关系
  if (project.protect_unit) {
    relations.push({
      type: "保护单位",
      target: project.protect_unit,
    });
  }

  return {
    project: {
      sourceId: project.source_id,
      title: project.title,
      category: project.category,
      batch: project.batch,
      projectNumber: project.project_number,
      sourceUrl: project.source_url,
      // 截取内容摘要（180 字符），用于前端展示
      summary: project.content_text.replace(/\s+/g, " ").slice(0, 180),
    },
    relations,
  };
}

/**
 * 结果地图客户端包装器
 * 功能：展示答题结果地图（只读模式，不可交互）
 * 设计说明：使用 dynamic import 禁用 SSR，因为 Leaflet 依赖浏览器 DOM API
 *          这是 Next.js 中使用 Leaflet 的标准做法
 */

"use client";

import dynamic from "next/dynamic";

// 动态导入 ClickMap，ssr: false 确保只在客户端渲染
const ClickMap = dynamic(() => import("@/components/map/clickmap"), { ssr: false });

/** 地理坐标点类型 */
type Point = { lat: number; lng: number };

/**
 * ResultMapClient 组件
 * 功能：以只读模式展示用户选择点与正确答案点的对比地图
 * 用法：在答题结果页使用，展示用户标注与正确位置的差距
 */
export default function ResultMapClient({ selected, correct }: { selected: Point; correct: Point }) {
  return <ClickMap readonly selected={selected} correct={correct} heightClass="h-[420px]" />;
}

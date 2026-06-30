/**
 * 工坊作品画廊页面 - 已合并到社区
 *
 * 画廊功能已合并到社区"作品"分类。
 * 此页面自动重定向到社区页面并带"作品"分类筛选。
 */

import { redirect } from "next/navigation";

export default function GalleryPage() {
  redirect("/community?category=作品");
}

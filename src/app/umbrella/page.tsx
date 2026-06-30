/**
 * 油纸伞工坊页面
 * 功能：混合 2D 绘画 + 3D 预览的油纸伞手工体验
 * 设计说明：
 *   - 步骤 1-4 使用 2D Canvas（选伞型、底色纸质、绘制图案、添加装饰）
 *   - 步骤 5 使用 three.js 3D 预览（旋转查看成品）
 *   - 传统中式美学：宣纸背景、墨色文字、金色点缀
 */

import Navbar from "@/components/layout/navbar";
import UmbrellaWorkshop from "@/components/umbrella/umbrella-workshop";

/**
 * UmbrellaPage 组件
 * 功能：油纸伞工坊页面，混合 2D+3D 体验
 */
export default function UmbrellaPage() {
  return (
    <>
      <Navbar />
      <UmbrellaWorkshop />
    </>
  );
}

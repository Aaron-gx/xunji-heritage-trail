/**
 * 首页入口文件
 * 功能：Next.js 路由约定，/ 路径对应此文件
 * 设计说明：将实际实现委托给 index.tsx，保持 page.tsx 简洁
 *          这是 Next.js App Router 的标准做法，page.tsx 只做路由映射
 */

import IndexPage from "./index";
import AnnouncementBanner from "@/components/home/AnnouncementBanner";

/**
 * Page 组件
 * 功能：渲染首页内容（含公告横幅）
 */
export default function Page() {
  return (
    <>
      <AnnouncementBanner />
      <IndexPage />
    </>
  );
}

/**
 * 漆扇工坊页面
 * 混合方案：2D 画布绘画（步骤 1-4）+ 3D 预览（步骤 5）
 */

import Navbar from "@/components/layout/navbar";
import QishanWorkshop from "@/components/qishan/qishan-workshop";

export default function QishanPage() {
  return (
    <main className="min-h-screen bg-[#F9F5EF] text-[#18120E]">
      <Navbar />
      <section className="h-[calc(100vh-64px)] bg-[#F9F5EF]">
        <QishanWorkshop />
      </section>
    </main>
  );
}

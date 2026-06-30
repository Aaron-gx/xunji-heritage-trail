/**
 * 全局布局文件
 * 功能：定义 HTML 文档结构、加载全局样式和字体、包裹客户端 Provider
 * 设计说明：
 *   - Next.js App Router 的根布局，所有页面共享
 *   - 使用 Google Fonts 加载思源宋体（Noto Serif SC）和思源黑体（Noto Sans SC）
 *   - preconnect 预连接 Google Fonts 服务器，减少首次加载延迟
 *   - crossOrigin="" 确保字体请求跨域正确
 */

import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import ClientProviders from "@/components/client-providers";

/** 页面元数据（SEO + 浏览器标签） */
export const metadata: Metadata = {
  title: "寻迹 - 非遗文化地图互动平台",
  description: "以地图互动和智能生成图像为核心的非遗文化传承平台",
  icons: {
    icon: "/logo.png",
  },
};

/**
 * RootLayout 组件
 * 功能：渲染 HTML 骨架，加载字体，包裹客户端 Provider
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <head>
        {/* 预连接 Google Fonts 服务器，加速字体加载 */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/**
         * 加载思源宋体（标题/衬线）和思源黑体（正文/无衬线）
         * 设计说明：衬线字体用于标题营造文化感，无衬线字体用于正文保证可读性
         * 性能说明：
         *   - rel="preload" 提前以高优先级拉取字体样式表，减少首屏阻塞
         *   - display=swap 确保字体文件本身不阻塞文本渲染（先用回退字体）
         */}
        <link
          rel="preload"
          as="style"
          href="https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@300;400;600;700;900&family=Noto+Sans+SC:wght@300;400;500&display=swap"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@300;400;600;700;900&family=Noto+Sans+SC:wght@300;400;500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        {/* ClientProviders 包裹所有子组件，提供认证上下文 */}
        <ClientProviders>
          {/*
           * Suspense 边界：让页面内容可以流式渲染，避免子树中的异步依赖
           * 阻塞整个文档的首屏输出，从而减少页面切换/导航时的等待感
           */}
          <Suspense>{children}</Suspense>
        </ClientProviders>
      </body>
    </html>
  );
}

/**
 * 非遗社区 - 社区首页
 *
 * 设计参考 Twitter / 知乎等大厂社区：
 * 1. 紧凑型页面头部：标题 + 统计 + 搜索（轻量，不占用过多纵向空间）
 * 2. 宽容器布局（max-w-[1440px]），充分利用屏幕宽度
 * 3. 响应式三栏布局：
 *    - 桌面 lg:grid-cols-[200px_1fr_240px]
 *    - 平板 md:grid-cols-[180px_1fr]（隐藏右栏）
 *    - 移动端单栏
 * 4. 左栏：板块分类导航 + 社区规范
 * 5. 中栏：排序栏 + 帖子卡片流 + 分页
 * 6. 右栏：发帖引导 + 热门话题
 *
 * 全部使用寻迹配色方案，不使用任何 emoji，图标均为内联 SVG。
 */

"use client";

import { Fragment, Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Navbar from "@/components/layout/navbar";
import { useAuth } from "@/components/auth-context";

/* ────────────────────────────  SVG 图标  ──────────────────────────── */

const IconGrid = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="7" height="7" rx="1" />
    <rect x="14" y="3" width="7" height="7" rx="1" />
    <rect x="14" y="14" width="7" height="7" rx="1" />
    <rect x="3" y="14" width="7" height="7" rx="1" />
  </svg>
);

const IconDiscussion = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
);

const IconShare = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
    <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
  </svg>
);

const IconQA = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
    <line x1="12" y1="17" x2="12.01" y2="17" />
  </svg>
);

const IconNews = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2" />
    <path d="M18 14h-8M15 18h-5M10 6h8v4h-8V6z" />
  </svg>
);

const IconSearch = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8" />
    <path d="M21 21l-4.35-4.35" />
  </svg>
);

const IconClose = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 6L6 18M6 6l12 12" />
  </svg>
);

const IconPlus = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

const IconEye = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const IconComment = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
);

const IconLike = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" />
  </svg>
);

const IconPin = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
    <path d="M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z" />
  </svg>
);

const IconStar = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6z" />
  </svg>
);

const IconBook = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
  </svg>
);

const IconFlame = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
  </svg>
);

const IconEdit = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
  </svg>
);

const IconTrash = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    <line x1="10" y1="11" x2="10" y2="17" />
    <line x1="14" y1="11" x2="14" y2="17" />
  </svg>
);

const IconChevronLeft = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="15 18 9 12 15 6" />
  </svg>
);

const IconChevronRight = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="9 18 15 12 9 6" />
  </svg>
);

const IconInbox = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
    <path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
  </svg>
);

/* ────────────────────────────  中国文化装饰组件  ──────────────────────────── */

/**
 * 回纹装饰线 - 用于 header 底部，repeat-x 平铺
 * 回纹（雷纹）是中国传统装饰纹样，呈方形螺旋连续排列
 */
const FretPattern = () => (
  <svg className="w-full text-[#C07B1A]" height="6" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <pattern id="fret-pattern" x="0" y="0" width="24" height="6" patternUnits="userSpaceOnUse">
        <path
          d="M0,3 L6,3 L6,1 L10,1 L10,5 L14,5 L14,3 L20,3 L20,1 L24,1"
          fill="none"
          stroke="currentColor"
          strokeWidth="0.7"
          opacity="0.5"
        />
      </pattern>
    </defs>
    <rect width="100%" height="6" fill="url(#fret-pattern)" />
  </svg>
);

/**
 * 书法笔触竖线 - 用于置顶帖左侧，模拟毛笔书写的不规则边缘
 */
const BrushStrokeVertical = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="3" height="100%" viewBox="0 0 3 100" preserveAspectRatio="none" aria-hidden="true">
    <path
      d="M1.5,0 C0.8,8 2.2,16 1.2,24 C0.5,32 2.5,40 1.5,48 C0.8,56 2.2,64 1.2,72 C0.5,80 2.2,88 1.5,96 C1.2,98 1.5,100 1.5,100"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

/**
 * 书法笔触分隔线 - 用于区块之间，中间粗两端细
 * 增强版：更明显的墨迹效果，含飞白（干笔触）与浓淡变化
 */
const BrushStrokeDivider = ({ className = "" }: { className?: string }) => (
  <svg className={`w-full ${className}`} height="6" viewBox="0 0 200 6" preserveAspectRatio="none" aria-hidden="true">
    {/* 主墨迹 - 中间浓两端淡，模拟毛笔一挥而就 */}
    <path
      d="M0,3 C18,2.4 38,1.6 58,1.3 C80,1 100,1 122,1.5 C142,2 162,2.6 182,3 C190,3.2 200,3 200,3 C200,3 190,3.5 182,3.7 C162,4.2 142,4.8 122,5 C100,5.2 80,5.1 58,4.7 C38,4.3 18,3.6 0,3 Z"
      fill="currentColor"
    />
    {/* 飞白 - 模拟干笔触留下的断续墨痕 */}
    <path
      d="M28,2.9 Q48,2.7 68,2.8 M88,2.6 Q108,2.5 128,2.7 M148,2.9 Q168,2.8 184,3"
      fill="none"
      stroke="currentColor"
      strokeWidth="0.35"
      opacity="0.45"
    />
    {/* 落墨点 - 起笔处的浓墨 */}
    <ellipse cx="4" cy="3" rx="2.5" ry="1.8" fill="currentColor" opacity="0.6" />
  </svg>
);

/**
 * 回纹角标 - 用于帖子卡片四角，中式装饰
 * 回纹（雷纹）呈方形螺旋，象征吉利深长
 */
const FretCorner = ({ position }: { position: "tl" | "tr" | "bl" | "br" }) => {
  const positionClass = {
    tl: "left-1.5 top-1.5",
    tr: "right-1.5 top-1.5 scale-x-[-1]",
    bl: "left-1.5 bottom-1.5 scale-y-[-1]",
    br: "right-1.5 bottom-1.5 scale-x-[-1] scale-y-[-1]",
  }[position];
  return (
    <svg
      className={`pointer-events-none absolute ${positionClass} text-[#C07B1A]`}
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      stroke="currentColor"
      strokeWidth="0.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M1,1 L5,1 L5,5 L3,5 L3,3 L1,3" opacity="0.4" />
      <path d="M1,1 L5,1 L5,5 L3,5 L3,3 L1,3 M1,1 L1,5" opacity="0.3" />
    </svg>
  );
};

/**
 * 云纹装饰 - 用于页面底部，传统祥云纹样
 */
const CloudPattern = () => (
  <svg
    className="pointer-events-none w-full text-[#C07B1A]"
    height="40"
    preserveAspectRatio="xMidYMid meet"
    aria-hidden="true"
  >
    <defs>
      <pattern id="cloud-pattern" x="0" y="0" width="80" height="40" patternUnits="userSpaceOnUse">
        {/* 祥云纹样 */}
        <path
          d="M10,25 Q5,20 12,18 Q8,12 18,15 Q22,10 28,16 Q35,12 33,20 Q40,18 36,25 Q30,28 25,24 Q20,28 15,25 Q12,28 10,25 Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="0.6"
          opacity="0.25"
        />
        <path
          d="M50,28 Q45,23 52,21 Q48,15 58,18 Q62,13 68,19 Q75,15 73,23 Q80,21 76,28 Q70,31 65,27 Q60,31 55,28 Q52,31 50,28 Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="0.6"
          opacity="0.2"
        />
      </pattern>
    </defs>
    <rect width="100%" height="40" fill="url(#cloud-pattern)" />
  </svg>
);

/**
 * 卷轴顶部装饰 - 用于热门话题区域顶部，模拟卷轴展开效果
 */
const ScrollTopDecor = () => (
  <svg
    className="pointer-events-none w-full text-[#9F3E2F]"
    height="10"
    viewBox="0 0 200 10"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    {/* 卷轴轴杆 */}
    <rect x="0" y="3" width="200" height="4" fill="currentColor" opacity="0.15" rx="2" />
    {/* 卷轴两端 */}
    <ellipse cx="2" cy="5" rx="3" ry="4" fill="currentColor" opacity="0.25" />
    <ellipse cx="198" cy="5" rx="3" ry="4" fill="currentColor" opacity="0.25" />
    {/* 卷轴展开的弧线 */}
    <path d="M5,3 Q100,0 195,3" fill="none" stroke="currentColor" strokeWidth="0.5" opacity="0.2" />
  </svg>
);

/**
 * 印章装饰组件 (SealStamp) - 模拟传统印章效果
 * 红色方印 + 白色文字，边缘做旧模拟印泥不均匀的钤印质感
 * 用于标题旁的大型印章、卡片左上角的小型分类印章
 */
const SealStamp = ({
  text = "印",
  color = "#9F3E2F",
  size = 44,
  className = "",
  rotate = -3,
}: {
  text?: string;
  color?: string;
  size?: number;
  className?: string;
  rotate?: number;
}) => {
  // 根据字数自适应字号，保证印章内文字居中可读
  const charCount = text.length;
  const fontSize = charCount === 1 ? 20 : charCount === 2 ? 14 : 10;
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 44 44"
      style={{ transform: `rotate(${rotate}deg)` }}
      aria-hidden="true"
    >
      {/* 印章主体 - 方形印面 */}
      <rect x="2" y="2" width="40" height="40" fill={color} rx="1.5" />
      {/* 做旧缺口 - 模拟印泥钤印时不均匀的边缘残缺 */}
      <circle cx="1" cy="11" r="1.8" fill="#F9F5EF" opacity="0.55" />
      <circle cx="43" cy="31" r="2.2" fill="#F9F5EF" opacity="0.5" />
      <circle cx="22" cy="0.5" r="1.2" fill="#F9F5EF" opacity="0.45" />
      <circle cx="36" cy="44" r="1.6" fill="#F9F5EF" opacity="0.5" />
      <circle cx="3" cy="38" r="1" fill="#F9F5EF" opacity="0.4" />
      {/* 内边框 - 传统印章的回纹边 */}
      <rect x="5" y="5" width="34" height="34" fill="none" stroke="white" strokeWidth="1.1" opacity="0.75" />
      <rect x="6.5" y="6.5" width="31" height="31" fill="none" stroke="white" strokeWidth="0.4" opacity="0.4" />
      {/* 印章文字 - 单字居中，两字竖排上下 */}
      <text
        x="22"
        y={charCount === 2 ? 16 : 22}
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily="'Noto Serif SC', serif"
        fontWeight="700"
        fontSize={fontSize}
        fill="white"
      >
        {charCount === 2 ? text.charAt(0) : text}
      </text>
      {charCount === 2 && (
        <text
          x="22"
          y="32"
          textAnchor="middle"
          dominantBaseline="central"
          fontFamily="'Noto Serif SC', serif"
          fontWeight="700"
          fontSize={fontSize}
          fill="white"
        >
          {text.slice(1)}
        </text>
      )}
    </svg>
  );
};

/**
 * 墨滴装饰组件 (InkDrop) - 模拟墨滴落在宣纸上的晕染效果
 * 用于帖子之间的分隔装饰，中间浓四周淡
 */
const InkDrop = ({ className = "", color = "#18120E", size = 24 }: { className?: string; color?: string; size?: number }) => (
  <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <defs>
      <radialGradient id="ink-drop-grad" cx="50%" cy="45%" r="55%">
        <stop offset="0%" stopColor={color} stopOpacity="0.35" />
        <stop offset="60%" stopColor={color} stopOpacity="0.12" />
        <stop offset="100%" stopColor={color} stopOpacity="0" />
      </radialGradient>
    </defs>
    {/* 外层晕染 */}
    <circle cx="12" cy="11" r="11" fill="url(#ink-drop-grad)" />
    {/* 墨滴主体 */}
    <path
      d="M12,3 C13.5,7 16,9 16,13 C16,16.3 14.2,18.5 12,18.5 C9.8,18.5 8,16.3 8,13 C8,9 10.5,7 12,3 Z"
      fill={color}
      opacity="0.5"
    />
    {/* 高光 */}
    <ellipse cx="10.5" cy="12" rx="1.2" ry="2" fill="white" opacity="0.25" />
  </svg>
);

/**
 * 底部山水画背景 (MountainFooterBg) - 页面底部淡雅的水墨远山
 * 与顶部 InkMountainBg 呼应，营造山水画卷的整体意境
 */
const MountainFooterBg = () => (
  <svg
    className="pointer-events-none absolute inset-0 h-full w-full"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="footer-mountain-fade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#F9F5EF" stopOpacity="1" />
        <stop offset="40%" stopColor="#F9F5EF" stopOpacity="0.3" />
        <stop offset="100%" stopColor="#F9F5EF" stopOpacity="0" />
      </linearGradient>
    </defs>
    {/* 远山 - 最淡 */}
    <path
      d="M0,80 Q180,50 360,70 Q520,45 700,68 Q860,48 1040,72 Q1200,52 1380,74 Q1560,56 1800,70 L1800,120 L0,120 Z"
      fill="#7A6E64"
      opacity="0.05"
    />
    {/* 中山 */}
    <path
      d="M0,95 Q220,65 440,85 Q600,60 800,82 Q960,64 1160,86 Q1320,66 1520,88 Q1680,70 1800,85 L1800,120 L0,120 Z"
      fill="#3D352E"
      opacity="0.04"
    />
    {/* 近山 - 稍浓 */}
    <path
      d="M0,108 Q260,82 520,100 Q720,78 920,98 Q1120,80 1320,100 Q1520,82 1720,100 L1800,98 L1800,120 L0,120 Z"
      fill="#18120E"
      opacity="0.035"
    />
    {/* 顶部渐变遮罩，确保与内容平滑过渡 */}
    <rect x="0" y="0" width="100%" height="100%" fill="url(#footer-mountain-fade)" />
  </svg>
);

/* ────────────────────────────  类型定义  ──────────────────────────── */

/** 帖子数据结构 */
type Post = {
  id: string;
  userId: string;
  title: string;
  content: string;
  category: string;
  views: number;
  likesCount: number;
  commentsCount: number;
  isPinned: boolean;
  isEssence: boolean;
  createdAt: string;
  updatedAt: string;
  workImageUrl: string | null;
  author: {
    username: string;
    displayName: string;
    avatarUrl: string | null;
  };
};

/** 社区统计数据 */
type Stats = {
  totalPosts: number;
  totalMembers: number;
  todayPosts: number;
  categoryCounts: Record<string, number>;
};

/** 热门话题条目 */
type HotTopic = {
  id: string;
  title: string;
  views: number;
};

/* ────────────────────────────  常量配置  ──────────────────────────── */

/** 分类筛选选项（SVG 图标组件） */
const CATEGORIES = [
  { value: "", label: "全部", Icon: IconGrid },
  { value: "讨论", label: "讨论", Icon: IconDiscussion },
  { value: "分享", label: "分享", Icon: IconShare },
  { value: "问答", label: "问答", Icon: IconQA },
  { value: "资讯", label: "资讯", Icon: IconNews },
  { value: "作品", label: "作品", Icon: IconShare },
];

/** 排序选项 */
const SORTS = [
  { value: "newest", label: "最新" },
  { value: "hot", label: "热门" },
  { value: "essence", label: "精华" },
] as const;

/** 每页帖子数量 */
const PAGE_SIZE = 10;

/** 分类标签颜色映射 - 印章风格：实色背景 + 白色文字（旋转与边框在使用处统一处理） */
const CATEGORY_COLORS: Record<string, string> = {
  讨论: "bg-[#7A6E64] text-white",
  分享: "bg-[#C07B1A] text-white",
  问答: "bg-[#1A6B5A] text-white",
  资讯: "bg-[#9F3E2F] text-white",
  作品: "bg-[#8C5510] text-white",
};

/** 分类印章配置 - 用于卡片左上角 SVG 印章装饰，取分类首字 + 传统配色 */
const CATEGORY_SEAL: Record<string, { text: string; color: string }> = {
  讨论: { text: "讨", color: "#7A6E64" },
  分享: { text: "享", color: "#C07B1A" },
  问答: { text: "问", color: "#1A6B5A" },
  资讯: { text: "资", color: "#9F3E2F" },
  作品: { text: "作", color: "#8C5510" },
};

/** 头像背景色候选（寻迹配色） */
const AVATAR_COLORS = ["#C07B1A", "#1A6B5A", "#9F3E2F", "#8C5510", "#3D352E"];

/** 宣纸质感背景 - 微妙径向渐变模拟宣纸纹理与泛黄质感 */
const PAPER_BG =
  "radial-gradient(ellipse at top, rgba(192,123,26,0.04), transparent 50%), radial-gradient(ellipse at bottom, rgba(26,107,90,0.03), transparent 50%), #F9F5EF";

/** 帖子卡片暖白背景 - 比页面底色更亮，带极淡的纸张渐变 */
const CARD_BG =
  "radial-gradient(ellipse at top left, rgba(255,254,251,1), rgba(255,253,250,0.96)), #FFFEFB";

/* ────────────────────────────  工具函数  ──────────────────────────── */

/**
 * 格式化时间为相对时间
 */
function formatTime(dateStr: string): string {
  const date = new Date(dateStr + (dateStr.includes("Z") ? "" : "Z"));
  const now = new Date();
  const diff = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diff < 60) return "刚刚";
  if (diff < 3600) return `${Math.floor(diff / 60)}分钟前`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}小时前`;
  if (diff < 2592000) return `${Math.floor(diff / 86400)}天前`;
  return date.toLocaleDateString("zh-CN");
}

/**
 * 清理 Markdown 语法，用于帖子列表预览
 * 将图片语法 ![alt](url) 替换为 alt 文本，移除其他 Markdown 标记
 */
function stripMarkdown(text: string): string {
  return text
    // ── HTML 内容（新 WYSIWYG 编辑器产出） ──
    // 先移除 <img> 整标签（避免 base64 数据污染摘要）
    .replace(/<img[^>]*>/gi, "")
    // 移除 <script>/<style> 内容
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    // 块级闭合标签与 <br> 转为换行，保留段落结构
    .replace(/<\/(p|div|h[1-6]|li|tr|blockquote|pre|ul|ol|table)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    // 剥离剩余所有 HTML 标签
    .replace(/<[^>]+>/g, "")
    // 解码常见 HTML 实体
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    // ── Markdown 内容（旧帖子） ──
    // 将 Markdown 图片 ![alt](url) 替换为 alt 文本
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    // 移除 Markdown 链接 [text](url) → text
    .replace(/\[([^\]]*)\]\([^)]+\)/g, "$1")
    // 移除标题标记
    .replace(/^#{1,6}\s+/gm, "")
    // 移除加粗/斜体标记
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    // 移除引用标记
    .replace(/^>\s+/gm, "")
    // 移除列表标记
    .replace(/^[-*]\s+/gm, "")
    .replace(/^\d+\.\s+/gm, "")
    // 移除代码块标记
    .replace(/```[\s\S]*?```/g, "")
    .replace(/`([^`]+)`/g, "$1")
    // 移除水平线
    .replace(/^---+$/gm, "")
    // 压缩多余空行
    .replace(/\n{2,}/g, "\n")
    .trim();
}

/**
 * 根据显示名生成首字母头像样式（稳定的颜色映射）
 */
function getAvatarStyle(name: string): { char: string; color: string } {
  const char = (name?.trim()?.charAt(0) || "?").toUpperCase();
  let hash = 0;
  for (let i = 0; i < (name ?? "").length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const color = AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
  return { char, color };
}

/**
 * 首字母头像组件
 */
function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const { char, color } = getAvatarStyle(name);
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full font-serif font-semibold text-white"
      style={{ width: size, height: size, backgroundColor: color, fontSize: size * 0.4 }}
    >
      {char}
    </div>
  );
}

/* ────────────────────────────  主组件  ──────────────────────────── */

/**
 * 社区列表页组件
 * 使用 Suspense 包裹，因为 useSearchParams 需要 Suspense 边界
 */
export default function CommunityPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" style={{ background: PAPER_BG }} />}>
      <CommunityPageInner />
    </Suspense>
  );
}

/**
 * 社区列表页内部组件
 */
function CommunityPageInner() {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [posts, setPosts] = useState<Post[]>([]);
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState<string>("newest");
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState<Stats | null>(null);
  const [hotTopics, setHotTopics] = useState<HotTopic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletedIds, setDeletedIds] = useState<Set<string>>(new Set());

  const totalPages = Math.ceil(total / PAGE_SIZE);

  /**
   * 加载帖子列表
   */
  const loadPosts = useCallback(async (pageNum: number, cat: string, sortMode: string, keyword: string) => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(pageNum),
        pageSize: String(PAGE_SIZE),
        sort: sortMode,
      });
      if (cat) params.set("category", cat);
      if (keyword) params.set("search", keyword);

      const res = await fetch(`/api/community/posts?${params}`);
      const json = await res.json();
      if (json.code === 200) {
        setPosts(json.data.items);
        setTotal(json.data.total);
        setStats(json.data.stats ?? null);
        setHotTopics(json.data.hotTopics ?? []);
      } else {
        setError(json.error?.message ?? "加载失败");
      }
    } catch {
      setError("网络错误，请稍后重试");
    } finally {
      setLoading(false);
    }
  }, []);

  // 初始加载 - 支持 URL 查询参数筛选（如 ?category=作品）
  useEffect(() => {
    const urlCategory = searchParams.get("category") ?? "";
    setCategory(urlCategory);
    loadPosts(1, urlCategory, "newest", "");
  }, [loadPosts, searchParams]);

  /**
   * 切换分类
   */
  function handleCategoryChange(cat: string) {
    setCategory(cat);
    setPage(1);
    loadPosts(1, cat, sort, search);
  }

  /**
   * 切换排序
   */
  function handleSortChange(sortMode: string) {
    setSort(sortMode);
    setPage(1);
    loadPosts(1, category, sortMode, search);
  }

  /**
   * 执行搜索
   */
  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const keyword = searchInput.trim();
    setSearch(keyword);
    setPage(1);
    loadPosts(1, category, sort, keyword);
  }

  /**
   * 清除搜索
   */
  function handleClearSearch() {
    setSearchInput("");
    setSearch("");
    setPage(1);
    loadPosts(1, category, sort, "");
  }

  /**
   * 翻页
   */
  function handlePageChange(newPage: number) {
    setPage(newPage);
    loadPosts(newPage, category, sort, search);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /**
   * 删除帖子 - 调用 DELETE API，成功后从列表中移除
   */
  async function handleDeletePost(postId: string) {
    if (!window.confirm("确定要删除这篇帖子吗？删除后无法恢复。")) return;
    try {
      const res = await fetch(`/api/community/posts/${postId}`, { method: "DELETE" });
      const json = await res.json();
      if (json.code === 200) {
        setDeletedIds((prev) => {
          const next = new Set(prev);
          next.add(postId);
          return next;
        });
      } else {
        window.alert(json.error?.message ?? "删除失败，请稍后重试");
      }
    } catch {
      window.alert("网络错误，删除失败");
    }
  }

  /**
   * 编辑帖子 - 跳转到发帖页并携带 edit 参数
   */
  function handleEditPost(postId: string) {
    router.push(`/community/create?edit=${postId}`);
  }

  /** 分类计数辅助 */
  const countFor = (cat: string) => stats?.categoryCounts?.[cat] ?? 0;

  return (
    <div className="min-h-screen" style={{ background: PAPER_BG }}>
      <Navbar />

      {/* ──────────────  社区顶部文化视觉区  ────────────── */}
      <header className="relative overflow-hidden border-b border-[rgba(24,18,14,0.08)] bg-gradient-to-b from-white to-[#F9F5EF]">
        <div className="relative mx-auto max-w-[1680px] px-4 sm:px-6 lg:px-8 2xl:max-w-[1800px]">
          <div className="flex flex-col gap-4 py-6 md:flex-row md:items-center md:justify-between">
            {/* 左侧：主标题 + 副标题 */}
            <div>
              <h1 className="font-serif text-2xl font-bold tracking-wide text-[#18120E] md:text-4xl">
                非遗社区
              </h1>
              <p className="mt-1 font-serif text-sm tracking-[0.2em] text-[#7A6E64]">
                传承 · 交流 · 共建
              </p>
            </div>

            {/* 右侧：统计信息 + 搜索框 + 发帖按钮 */}
            <div className="flex flex-col items-end gap-2.5">
              {/* 统计信息 - 文化感展示：共计帖 · 同道人 · 今日新 */}
              <div className="hidden items-center gap-2 font-serif text-sm text-[#7A6E64] sm:flex">
                <span>
                  共计帖 <span className="font-bold text-[#18120E]">{stats?.totalPosts ?? 0}</span>
                </span>
                <span className="text-[rgba(24,18,14,0.15)]">·</span>
                <span>
                  同道人 <span className="font-bold text-[#18120E]">{stats?.totalMembers ?? 0}</span>
                </span>
                <span className="text-[rgba(24,18,14,0.15)]">·</span>
                <span>
                  今日新 <span className="font-bold text-[#C07B1A]">{stats?.todayPosts ?? 0}</span>
                </span>
              </div>
              {/* 搜索框 + 发帖按钮 */}
              <div className="flex items-center gap-2">
                <form onSubmit={handleSearch} className="relative">
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="搜索帖子..."
                    className="w-40 rounded-full border border-[rgba(24,18,14,0.12)] bg-[#F9F5EF] py-2 pl-9 pr-8 text-sm text-[#18120E] outline-none transition focus:w-56 focus:border-[#18120E] focus:bg-white sm:w-48"
                  />
                  <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7A6E64]" />
                  {searchInput && (
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7A6E64] transition hover:text-[#18120E]"
                    >
                      <IconClose />
                    </button>
                  )}
                </form>
                <Link
                  href="/community/create"
                  prefetch
                  className="flex shrink-0 items-center gap-1.5 rounded-full bg-[#18120E] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#2A1F18]"
                >
                  <IconPlus />
                  发帖
                </Link>
              </div>
            </div>
          </div>

          {/* 搜索状态提示 */}
          {search && (
            <div className="flex items-center gap-2 pb-3 text-sm text-[#7A6E64]">
              <span>
                搜索 &ldquo;<span className="font-medium text-[#18120E]">{search}</span>&rdquo; 的结果，共 {total} 篇
              </span>
              <button
                type="button"
                onClick={handleClearSearch}
                className="rounded-full border border-[rgba(24,18,14,0.12)] px-2.5 py-0.5 text-xs text-[#7A6E64] transition hover:border-[#18120E] hover:text-[#18120E]"
              >
                清除
              </button>
            </div>
          )}
        </div>
        {/* 回纹装饰线 - header 底部 */}
        <FretPattern />
      </header>

      {/* ──────────────  主体三栏布局  ────────────── */}
      <div className="mx-auto max-w-[1680px] px-4 py-6 sm:px-6 lg:px-8 2xl:max-w-[1800px]">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-[200px_1fr] lg:grid-cols-[220px_1fr_280px]">

          {/* ─── 左栏 - 分类导航 ─── */}
          <aside className="hidden md:block">
            <div className="sticky top-20 space-y-3">
              {/* 板块分类 */}
              <div className="rounded-xl border border-[rgba(24,18,14,0.08)] bg-white p-3">
                <h3 className="mb-2 flex items-center gap-1.5 px-2 font-serif text-xs font-bold text-[#18120E]">
                  <span className="text-[#9F3E2F]">卷</span>
                  <span className="text-[rgba(24,18,14,0.2)]">·</span>
                  板块
                </h3>
                <nav className="space-y-0.5">
                  {CATEGORIES.map((cat) => {
                    const isActive = category === cat.value;
                    return (
                      <button
                        key={cat.value}
                        type="button"
                        onClick={() => handleCategoryChange(cat.value)}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-sm transition ${
                          isActive
                            ? "bg-[#18120E] text-white"
                            : "text-[#7A6E64] hover:bg-[rgba(24,18,14,0.04)] hover:text-[#18120E]"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <cat.Icon className={isActive ? "text-white" : "text-[#7A6E64]"} />
                          {cat.label}
                        </span>
                        <span className={`text-xs ${isActive ? "text-white/60" : "text-[#7A6E64]"}`}>
                          {countFor(cat.value)}
                        </span>
                      </button>
                    );
                  })}
                </nav>
              </div>

              {/* 社区规范小卡片 */}
              <div className="rounded-xl border border-[rgba(24,18,14,0.08)] bg-white p-3">
                <h3 className="mb-2 flex items-center gap-1.5 font-serif text-xs font-bold text-[#18120E]">
                  <IconBook className="text-[#1A6B5A]" />
                  社区规范
                </h3>
                <ul className="space-y-1 text-xs leading-relaxed text-[#7A6E64]">
                  <li className="flex gap-1.5"><span className="text-[#1A6B5A]">·</span> 友善交流，尊重他人</li>
                  <li className="flex gap-1.5"><span className="text-[#1A6B5A]">·</span> 内容原创，拒绝抄袭</li>
                  <li className="flex gap-1.5"><span className="text-[#1A6B5A]">·</span> 聚焦非遗，文明讨论</li>
                  <li className="flex gap-1.5"><span className="text-[#1A6B5A]">·</span> 遵守法律法规</li>
                </ul>
              </div>
            </div>
          </aside>

          {/* ─── 中栏 - 帖子流 ─── */}
          <main className="min-w-0">
            {/* 移动端分类横向滚动条 */}
            <div className="mb-4 flex gap-2 overflow-x-auto pb-1 md:hidden">
              {CATEGORIES.map((cat) => {
                const isActive = category === cat.value;
                return (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => handleCategoryChange(cat.value)}
                    className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition ${
                      isActive
                        ? "bg-[#18120E] text-white"
                        : "border border-[rgba(24,18,14,0.12)] bg-white text-[#7A6E64]"
                    }`}
                  >
                    <cat.Icon className="h-4 w-4" />
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {/* 排序标签栏 */}
            <div className="mb-2 flex items-center gap-5">
              {SORTS.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => handleSortChange(s.value)}
                  className={`relative pb-2.5 text-sm font-medium transition ${
                    sort === s.value ? "text-[#18120E]" : "text-[#7A6E64] hover:text-[#18120E]"
                  }`}
                >
                  {s.label}
                  {sort === s.value && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[#C07B1A]" />
                  )}
                </button>
              ))}
            </div>
            {/* 书法笔触分隔线 */}
            <BrushStrokeDivider className="mb-4 text-[rgba(24,18,14,0.15)]" />

            {/* 帖子列表 */}
            {loading ? (
              /* 加载态 - 骨架屏（3 个灰色卡片） */
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => (
                  <div
                    key={i}
                    className="animate-pulse rounded-xl border border-[rgba(24,18,14,0.08)] bg-white p-4"
                  >
                    <div className="flex gap-3">
                      <div className="h-9 w-9 shrink-0 rounded-full bg-[rgba(24,18,14,0.06)]" />
                      <div className="flex-1">
                        <div className="mb-2 h-3.5 w-1/3 rounded bg-[rgba(24,18,14,0.06)]" />
                        <div className="mb-2.5 h-4 w-2/3 rounded bg-[rgba(24,18,14,0.06)]" />
                        <div className="mb-3 h-3.5 w-full rounded bg-[rgba(24,18,14,0.04)]" />
                        <div className="flex gap-4">
                          <div className="h-3.5 w-14 rounded bg-[rgba(24,18,14,0.04)]" />
                          <div className="h-3.5 w-14 rounded bg-[rgba(24,18,14,0.04)]" />
                          <div className="h-3.5 w-14 rounded bg-[rgba(24,18,14,0.04)]" />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : error ? (
              /* 错误态 */
              <div className="rounded-xl border border-[rgba(24,18,14,0.08)] bg-white p-10 text-center">
                <p className="text-[#7A6E64]">{error}</p>
                <button
                  type="button"
                  onClick={() => loadPosts(page, category, sort, search)}
                  className="mt-3 rounded-full border border-[rgba(24,18,14,0.12)] px-4 py-1.5 text-sm text-[#18120E] transition hover:border-[#18120E]"
                >
                  重新加载
                </button>
              </div>
            ) : posts.length === 0 ? (
              /* 空状态 */
              <div className="rounded-xl border border-[rgba(24,18,14,0.08)] bg-white p-12 text-center">
                <div className="mb-3 flex justify-center text-[#7A6E64]">
                  <IconInbox />
                </div>
                <p className="text-[#7A6E64]">
                  {search ? "没有找到相关帖子" : "还没有帖子，快来发第一篇吧"}
                </p>
                {user && (
                  <Link
                    href="/community/create"
                    prefetch
                    className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#18120E] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#2A1F18]"
                  >
                    <IconPlus />
                    立即发帖
                  </Link>
                )}
              </div>
            ) : (
              /* 帖子卡片流 */
              <div>
                {posts.filter((p) => !deletedIds.has(p.id)).map((post, idx) => (
                  <Fragment key={post.id}>
                    {idx > 0 && (
                      <div className="mb-3 flex items-center justify-center">
                        <InkDrop size={14} className="opacity-50" />
                      </div>
                    )}
                  <Link
                    href={`/community/post/${post.id}`}
                    prefetch
                    className={`group relative mb-3 block overflow-hidden rounded-xl border p-4 transition-all duration-300 hover:shadow-[0_10px_28px_rgba(24,18,14,0.10)] ${
                      post.isPinned
                        ? "border-[rgba(192,123,26,0.25)] hover:border-[rgba(192,123,26,0.5)]"
                        : "border-[rgba(24,18,14,0.08)] hover:border-[rgba(24,18,14,0.25)]"
                    }`}
                    style={{ background: CARD_BG }}
                  >
                    {/* 回纹角标装饰 - 四角 */}
                    <FretCorner position="tl" />
                    <FretCorner position="tr" />
                    <FretCorner position="bl" />
                    <FretCorner position="br" />

                    {/* 左上角分类印章 - 根据分类配色，钤印质感 */}
                    <SealStamp
                      text={CATEGORY_SEAL[post.category]?.text ?? "帖"}
                      color={CATEGORY_SEAL[post.category]?.color ?? "#7A6E64"}
                      size={26}
                      rotate={-5}
                      className="absolute left-2.5 top-2.5 z-10"
                    />

                    {/* 置顶帖左侧书法笔触竖线 */}
                    {post.isPinned && (
                      <span className="absolute left-0 top-4 bottom-4 w-[3px] text-[#C07B1A]">
                        <BrushStrokeVertical className="h-full w-full" />
                      </span>
                    )}

                    <div className="flex gap-3 pl-9">
                      {/* 作者头像 */}
                      <Avatar name={post.author.displayName} size={36} />

                      {/* 内容区 */}
                      <div className="min-w-0 flex-1">
                        {/* 第一行：作者名 · 时间 · 分类标签 */}
                        <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="text-sm font-medium text-[#18120E]">
                            {post.author.displayName}
                          </span>
                          <span className="text-xs text-[#7A6E64]">·</span>
                          <span className="text-xs text-[#7A6E64]">{formatTime(post.createdAt)}</span>
                          <span
                            className={`ml-1 inline-flex flex-col items-center justify-center rotate-[-2deg] border border-white/25 px-1.5 py-1 text-xs font-medium leading-none shadow-sm ${
                              CATEGORY_COLORS[post.category] ?? "bg-[#7A6E64] text-white"
                            }`}
                          >
                            {post.category.split("").map((ch, idx) => (
                              <span key={idx}>{ch}</span>
                            ))}
                          </span>
                          {post.isPinned && (
                            <span className="flex items-center gap-0.5 rounded-full bg-[rgba(192,123,26,0.12)] px-1.5 py-0.5 text-xs font-medium text-[#8C5510]">
                              <IconPin />
                              置顶
                            </span>
                          )}
                          {/* 编辑/删除按钮 - 仅当前用户自己的帖子显示 */}
                          {post.userId === user?.id && (
                            <div className="ml-auto flex items-center gap-3">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  handleEditPost(post.id);
                                }}
                                className="flex items-center gap-1 text-xs text-[#7A6E64] transition hover:text-[#18120E]"
                              >
                                <IconEdit className="h-3 w-3" />
                                编辑
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  handleDeletePost(post.id);
                                }}
                                className="flex items-center gap-1 text-xs text-[#7A6E64] transition hover:text-[#9F3E2F]"
                              >
                                <IconTrash className="h-3 w-3" />
                                删除
                              </button>
                            </div>
                          )}
                        </div>

                        {/* 第二行：标题 */}
                        <h2 className="mb-1 flex items-start gap-1.5 font-serif text-lg font-medium leading-snug text-[#18120E] transition group-hover:text-[#C07B1A]">
                          {post.isEssence && (
                            <IconStar className="mt-0.5 shrink-0 text-[#C07B1A]" />
                          )}
                          <span className="line-clamp-1">{post.title}</span>
                        </h2>

                        {/* 第三行：内容摘要 + 作品缩略图 */}
                        {post.workImageUrl ? (
                          <div className="mb-2.5 flex gap-3">
                            <p className="line-clamp-2 flex-1 text-base leading-relaxed text-[#7A6E64]">
                              {stripMarkdown(post.content)}
                            </p>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={post.workImageUrl}
                              alt={post.title}
                              className="h-16 w-16 shrink-0 rounded-lg border border-[rgba(24,18,14,0.08)] object-cover"
                            />
                          </div>
                        ) : (
                          <p className="mb-2.5 line-clamp-2 text-base leading-relaxed text-[#7A6E64]">
                            {stripMarkdown(post.content)}
                          </p>
                        )}

                        {/* 底行：统计图标行 + 承古传今印语 */}
                        <div className="flex items-center gap-4 text-xs text-[#7A6E64]">
                          <span className="flex items-center gap-1.5 transition group-hover:text-[#18120E]">
                            <IconEye />
                            {post.views}
                          </span>
                          <span className="flex items-center gap-1.5 transition group-hover:text-[#18120E]">
                            <IconComment />
                            {post.commentsCount}
                          </span>
                          <span className="flex items-center gap-1.5 transition group-hover:text-[#9F3E2F]">
                            <IconLike />
                            {post.likesCount}
                          </span>
                          <span className="ml-auto font-serif text-[10px] tracking-[0.3em] text-[rgba(24,18,14,0.22)]">
                            —— 承古传今 ——
                          </span>
                        </div>
                      </div>
                    </div>
                  </Link>
                  </Fragment>
                ))}
              </div>
            )}

            {/* 分页 */}
            {!loading && !error && totalPages > 1 && (
              <>
              <BrushStrokeDivider className="mt-6 mb-4 text-[rgba(24,18,14,0.12)]" />
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => handlePageChange(page - 1)}
                  className="flex items-center gap-1 rounded-lg border border-[rgba(24,18,14,0.12)] bg-white px-3 py-1.5 text-sm text-[#18120E] transition hover:border-[#18120E] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <IconChevronLeft />
                  上一页
                </button>
                <span className="px-3 text-sm text-[#7A6E64]">
                  {page} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => handlePageChange(page + 1)}
                  className="flex items-center gap-1 rounded-lg border border-[rgba(24,18,14,0.12)] bg-white px-3 py-1.5 text-sm text-[#18120E] transition hover:border-[#18120E] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  下一页
                  <IconChevronRight />
                </button>
              </div>
              </>
            )}
          </main>

          {/* ─── 右栏 - 侧边栏 ─── */}
          <aside className="hidden lg:block">
            <div className="sticky top-20 space-y-3">
              {/* 发帖引导卡片 */}
              <div className="overflow-hidden rounded-xl border border-[rgba(24,18,14,0.08)] bg-gradient-to-br from-[#18120E] to-[#2A1F18] p-4">
                {user ? (
                  <>
                    <div className="mb-3 flex items-center gap-2.5">
                      <Avatar name={user.displayName} size={32} />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-white">
                          {user.displayName}
                        </div>
                        <div className="text-xs text-white/50">分享你的非遗故事</div>
                      </div>
                    </div>
                    <Link
                      href="/community/create"
                      prefetch
                      className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#C07B1A] py-2 text-sm font-medium text-white transition hover:bg-[#8C5510]"
                    >
                      <IconEdit />
                      发布新帖
                    </Link>
                  </>
                ) : (
                  <div className="text-center">
                    <div className="mb-2 flex justify-center text-white/70">
                      <IconEdit />
                    </div>
                    <p className="mb-3 text-sm text-white/60">登录后即可发帖参与讨论</p>
                    <Link
                      href="/login"
                      prefetch
                      className="block rounded-full bg-[#C07B1A] py-2 text-center text-sm font-medium text-white transition hover:bg-[#8C5510]"
                    >
                      请先登录
                    </Link>
                  </div>
                )}
              </div>

              {/* 热门话题卡片 - 卷轴展开效果 */}
              <div className="overflow-hidden rounded-xl border border-[rgba(24,18,14,0.08)] bg-white">
                {/* 卷轴顶部装饰 */}
                <ScrollTopDecor />
                <div className="p-4">
                <h3 className="mb-1 flex items-center gap-1.5 font-serif text-sm font-bold text-[#9F3E2F]">
                  <IconFlame className="text-[#9F3E2F]" />
                  墨 · 热议
                </h3>
                {/* 印谱装饰性下划线 */}
                <div className="mb-2.5 h-[2px] w-16 rounded-full bg-gradient-to-r from-[#9F3E2F] to-transparent" />
                {hotTopics.length === 0 ? (
                  <p className="py-3 text-center text-xs text-[#7A6E64]">暂无热门话题</p>
                ) : (
                  <ul className="space-y-2">
                    {hotTopics.slice(0, 5).map((topic, idx) => (
                      <li key={topic.id}>
                        <Link
                          href={`/community/post/${topic.id}`}
                          prefetch
                          className="group flex items-start gap-2"
                        >
                          <span
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded text-xs font-bold ${
                              idx < 3
                                ? "bg-[#9F3E2F] text-white"
                                : "bg-[#7A6E64] text-white"
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <span className="line-clamp-2 text-xs leading-relaxed text-[#7A6E64] transition group-hover:text-[#18120E]">
                            {topic.title}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                </div>
              </div>

              {/* 社区规范卡片 */}
              <div className="rounded-xl border border-[rgba(24,18,14,0.08)] bg-white p-4">
                <h3 className="mb-2 flex items-center gap-1.5 font-serif text-xs font-bold text-[#18120E]">
                  <IconBook className="text-[#1A6B5A]" />
                  社区规范
                </h3>
                <ul className="space-y-1.5 text-xs leading-relaxed text-[#7A6E64]">
                  <li className="flex gap-1.5"><span className="text-[#1A6B5A]">·</span> 友善交流，尊重每一位成员</li>
                  <li className="flex gap-1.5"><span className="text-[#1A6B5A]">·</span> 内容原创，拒绝抄袭搬运</li>
                  <li className="flex gap-1.5"><span className="text-[#1A6B5A]">·</span> 聚焦非遗，文明理性讨论</li>
                  <li className="flex gap-1.5"><span className="text-[#1A6B5A]">·</span> 遵守国家法律法规</li>
                </ul>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* ──────────────  页面底部山水画 + 云纹装饰  ────────────── */}
      <footer className="relative mt-4 overflow-hidden border-t border-[rgba(24,18,14,0.06)] bg-[#F9F5EF]">
        {/* 底部水墨山水背景 */}
        <MountainFooterBg />
        <div className="relative mx-auto max-w-[1680px] px-4 py-6 sm:px-6 lg:px-8 2xl:max-w-[1800px]">
          <CloudPattern />
          <p className="mt-2 text-center text-xs text-[#7A6E64]">
            寻迹 · 非遗文化传承社区
          </p>
        </div>
      </footer>
    </div>
  );
}

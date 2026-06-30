/**
 * SolarTermCanvas — 全屏粒子动效组件
 *
 * 功能：
 * 1. Canvas 2D 全屏渲染二十四节气独立粒子动效
 * 2. 鼠标交互：粒子在鼠标周围 100px 范围内产生排斥力
 * 3. 节气切换时：旧粒子渐隐(0.5s)，新粒子渐入(0.5s)
 * 4. 中央文字层：节气名称、日期区间、简介（打字机效果）
 *
 * 性能：使用 requestAnimationFrame，粒子数不超过 80
 */

"use client";

import { useEffect, useRef, useState, useCallback } from "react";

// ── 类型定义 ──

/** 季节类型 */
type Season = "spring" | "summer" | "autumn" | "winter";

/** 粒子类型 */
type ParticleType =
  | "petal"
  | "firefly"
  | "leaf"
  | "snow"
  | "raindrop"
  | "lightning"
  | "heat"
  | "spark"
  | "frost"
  | "dewdrop";

/** 粒子数据结构 */
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  opacity: number;
  rotation: number;
  rotationSpeed: number;
  type: ParticleType;
  color: string;
  /** 摆动相位，用于左右摆动效果 */
  swayPhase: number;
  /** 闪烁相位，用于萤火虫/闪电闪烁 */
  flickerPhase: number;
  /** 目标透明度（用于渐入渐出） */
  targetOpacity: number;
  /** 摆动幅度 */
  swayAmplitude: number;
  /** 摆动速度 */
  swaySpeed: number;
}

/** 节气粒子配置 */
interface TermParticleConfig {
  /** 粒子类型（支持混合多种） */
  types: ParticleType[];
  /** 粒子总数 */
  count: number;
  /** 颜色列表 */
  colors: string[];
  /** 背景渐变 */
  bgGradient: [string, string];
  /** 文字颜色 */
  textColor: string;
  /** 最小尺寸 */
  sizeMin: number;
  /** 最大尺寸 */
  sizeMax: number;
  /** 垂直速度范围 */
  vyRange: [number, number];
  /** 水平速度范围 */
  vxRange: [number, number];
  /** 摆动幅度 */
  swayAmplitude: number;
  /** 摆动速度 */
  swaySpeed: number;
  /** 最小透明度 */
  opacityMin: number;
  /** 最大透明度 */
  opacityMax: number;
  /** 旋转速度因子 */
  rotationSpeedFactor: number;
  /** 是否上升（热浪/火焰） */
  rise: boolean;
}

// ── 二十四节气独立粒子配置 ──

/** 春季默认背景 */
const SPRING_BG: [string, string] = ["#F0F7E8", "#E8F5E0"];
const SPRING_TEXT = "#5B8C5A";
/** 夏季默认背景 */
const SUMMER_BG: [string, string] = ["#FFF8E8", "#FFF0D0"];
const SUMMER_TEXT = "#C07B1A";
/** 秋季默认背景 */
const AUTUMN_BG: [string, string] = ["#FDF5E8", "#F5E8D0"];
const AUTUMN_TEXT = "#9F3E2F";
/** 冬季默认背景 */
const WINTER_BG: [string, string] = ["#F0F5FA", "#E0EAF5"];
const WINTER_TEXT = "#4A6FA5";

/**
 * 二十四节气粒子配置映射表
 *
 * 每个节气拥有独特的粒子类型、颜色、大小、速度、数量和行为参数，
 * 通过参数变化区分同季节的节气，而非创建全新的粒子类型。
 */
const TERM_PARTICLE_CONFIG: Record<string, TermParticleConfig> = {
  // ── 春季 ──
  lichun: {
    // 立春：冰融水滴粒子（小圆形+下落+渐变透明）
    types: ["raindrop"], count: 35,
    colors: ["#A8D8EA", "#B8E0F0", "#C8E8F8"],
    bgGradient: SPRING_BG, textColor: SPRING_TEXT,
    sizeMin: 2, sizeMax: 4, vyRange: [0.8, 1.5], vxRange: [-0.1, 0.1],
    swayAmplitude: 0.2, swaySpeed: 0.02, opacityMin: 0.4, opacityMax: 0.8,
    rotationSpeedFactor: 0.02, rise: false,
  },
  yushui: {
    // 雨水：雨滴粒子（细长条+快速下落）
    types: ["raindrop"], count: 55,
    colors: ["#7EC8E3", "#5BB5D8", "#9DD4ED"],
    bgGradient: SPRING_BG, textColor: SPRING_TEXT,
    sizeMin: 1, sizeMax: 3, vyRange: [3, 5], vxRange: [-0.3, 0.3],
    swayAmplitude: 0.1, swaySpeed: 0.01, opacityMin: 0.3, opacityMax: 0.7,
    rotationSpeedFactor: 0.01, rise: false,
  },
  jingzhe: {
    // 惊蛰：闪电粒子（黄色闪烁线条）
    types: ["lightning"], count: 12,
    colors: ["#FFE066", "#FFD43B", "#FFF099"],
    bgGradient: SPRING_BG, textColor: SPRING_TEXT,
    sizeMin: 8, sizeMax: 16, vyRange: [0, 0.1], vxRange: [-0.05, 0.05],
    swayAmplitude: 0, swaySpeed: 0, opacityMin: 0.3, opacityMax: 0.9,
    rotationSpeedFactor: 0, rise: false,
  },
  chunfen: {
    // 春分：花瓣粒子（粉色椭圆+旋转飘落）— 保持现有
    types: ["petal"], count: 40,
    colors: ["#FFB7C5", "#FF8FA3", "#FFC4D6"],
    bgGradient: SPRING_BG, textColor: SPRING_TEXT,
    sizeMin: 4, sizeMax: 10, vyRange: [0.3, 0.9], vxRange: [-0.15, 0.15],
    swayAmplitude: 0.5, swaySpeed: 0.02, opacityMin: 0.6, opacityMax: 1.0,
    rotationSpeedFactor: 0.04, rise: false,
  },
  qingming: {
    // 清明：柳絮粒子（白色小圆+缓慢飘浮+左右摆动大）
    types: ["spark"], count: 35,
    colors: ["#FFFFFF", "#F0F0E8", "#E8E8E0"],
    bgGradient: SPRING_BG, textColor: SPRING_TEXT,
    sizeMin: 2, sizeMax: 5, vyRange: [-0.2, 0.3], vxRange: [-0.2, 0.2],
    swayAmplitude: 1.5, swaySpeed: 0.015, opacityMin: 0.4, opacityMax: 0.8,
    rotationSpeedFactor: 0.01, rise: false,
  },
  guyu: {
    // 谷雨：雨滴+花瓣混合
    types: ["raindrop", "petal"], count: 45,
    colors: ["#7EC8E3", "#FFB7C5", "#FF8FA3", "#9DD4ED"],
    bgGradient: SPRING_BG, textColor: SPRING_TEXT,
    sizeMin: 2, sizeMax: 8, vyRange: [0.5, 2.5], vxRange: [-0.2, 0.2],
    swayAmplitude: 0.4, swaySpeed: 0.02, opacityMin: 0.4, opacityMax: 0.9,
    rotationSpeedFactor: 0.03, rise: false,
  },

  // ── 夏季 ──
  lixia: {
    // 立夏：绿色叶片粒子（嫩绿+小+快速旋转）
    types: ["leaf"], count: 35,
    colors: ["#7CC576", "#8FD884", "#6BBE6A"],
    bgGradient: SUMMER_BG, textColor: SUMMER_TEXT,
    sizeMin: 3, sizeMax: 7, vyRange: [0.4, 1.0], vxRange: [-0.15, 0.15],
    swayAmplitude: 0.6, swaySpeed: 0.03, opacityMin: 0.5, opacityMax: 0.9,
    rotationSpeedFactor: 0.08, rise: false,
  },
  xiaoman: {
    // 小满：麦穗粒子（金色+细长+缓慢摆动）
    types: ["spark"], count: 30,
    colors: ["#E8C547", "#D4A017", "#F0D060"],
    bgGradient: SUMMER_BG, textColor: SUMMER_TEXT,
    sizeMin: 3, sizeMax: 6, vyRange: [0.1, 0.4], vxRange: [-0.1, 0.1],
    swayAmplitude: 0.8, swaySpeed: 0.01, opacityMin: 0.5, opacityMax: 0.9,
    rotationSpeedFactor: 0.02, rise: false,
  },
  mangzhong: {
    // 芒种：金色粒子（小圆+密集+缓慢下落）
    types: ["spark"], count: 55,
    colors: ["#FFD700", "#FFC04D", "#FFE680"],
    bgGradient: SUMMER_BG, textColor: SUMMER_TEXT,
    sizeMin: 1, sizeMax: 3, vyRange: [0.2, 0.6], vxRange: [-0.1, 0.1],
    swayAmplitude: 0.3, swaySpeed: 0.015, opacityMin: 0.4, opacityMax: 0.8,
    rotationSpeedFactor: 0.01, rise: false,
  },
  xiazhi: {
    // 夏至：萤火虫粒子（保持现有，最经典）
    types: ["firefly"], count: 50,
    colors: ["#FFD580", "#FFC04D", "#FFE6A0"],
    bgGradient: SUMMER_BG, textColor: SUMMER_TEXT,
    sizeMin: 4, sizeMax: 10, vyRange: [-0.25, 0.25], vxRange: [-0.25, 0.25],
    swayAmplitude: 0.3, swaySpeed: 0.01, opacityMin: 0.6, opacityMax: 1.0,
    rotationSpeedFactor: 0.04, rise: false,
  },
  xiaoshu: {
    // 小暑：热浪粒子（红色+透明+上升+波动）
    types: ["heat"], count: 30,
    colors: ["#FF6B6B", "#FF8E72", "#FFA07A"],
    bgGradient: SUMMER_BG, textColor: SUMMER_TEXT,
    sizeMin: 3, sizeMax: 8, vyRange: [0.3, 0.8], vxRange: [-0.1, 0.1],
    swayAmplitude: 1.0, swaySpeed: 0.03, opacityMin: 0.2, opacityMax: 0.5,
    rotationSpeedFactor: 0.01, rise: true,
  },
  dashu: {
    // 大暑：火焰粒子（橙红+闪烁+上升）
    types: ["heat"], count: 40,
    colors: ["#FF4500", "#FF6347", "#FF8C00"],
    bgGradient: SUMMER_BG, textColor: SUMMER_TEXT,
    sizeMin: 4, sizeMax: 10, vyRange: [0.5, 1.2], vxRange: [-0.15, 0.15],
    swayAmplitude: 0.8, swaySpeed: 0.04, opacityMin: 0.3, opacityMax: 0.7,
    rotationSpeedFactor: 0.02, rise: true,
  },

  // ── 秋季 ──
  liqiu: {
    // 立秋：落叶粒子（保持现有枫叶）
    types: ["leaf"], count: 35,
    colors: ["#C07B1A", "#9F3E2F", "#D4943A"],
    bgGradient: AUTUMN_BG, textColor: AUTUMN_TEXT,
    sizeMin: 4, sizeMax: 10, vyRange: [0.3, 0.8], vxRange: [-0.15, 0.15],
    swayAmplitude: 0.5, swaySpeed: 0.02, opacityMin: 0.6, opacityMax: 1.0,
    rotationSpeedFactor: 0.04, rise: false,
  },
  chushu: {
    // 处暑：金色粒子（小圆+缓慢飘落）
    types: ["spark"], count: 35,
    colors: ["#D4A017", "#E8C547", "#F0D060"],
    bgGradient: AUTUMN_BG, textColor: AUTUMN_TEXT,
    sizeMin: 2, sizeMax: 4, vyRange: [0.2, 0.5], vxRange: [-0.1, 0.1],
    swayAmplitude: 0.4, swaySpeed: 0.015, opacityMin: 0.4, opacityMax: 0.8,
    rotationSpeedFactor: 0.01, rise: false,
  },
  bailu: {
    // 白露：露珠粒子（小圆+透明+缓慢下落+闪光）
    types: ["dewdrop"], count: 40,
    colors: ["#B0E0E6", "#E0F0FF", "#C8E8F0"],
    bgGradient: AUTUMN_BG, textColor: AUTUMN_TEXT,
    sizeMin: 2, sizeMax: 5, vyRange: [0.1, 0.4], vxRange: [-0.05, 0.05],
    swayAmplitude: 0.2, swaySpeed: 0.01, opacityMin: 0.4, opacityMax: 0.8,
    rotationSpeedFactor: 0.01, rise: false,
  },
  qiufen: {
    // 秋分：落叶+金色混合
    types: ["leaf", "spark"], count: 40,
    colors: ["#C07B1A", "#D4A017", "#9F3E2F", "#E8C547"],
    bgGradient: AUTUMN_BG, textColor: AUTUMN_TEXT,
    sizeMin: 2, sizeMax: 10, vyRange: [0.2, 0.7], vxRange: [-0.15, 0.15],
    swayAmplitude: 0.5, swaySpeed: 0.02, opacityMin: 0.5, opacityMax: 0.9,
    rotationSpeedFactor: 0.03, rise: false,
  },
  hanlu: {
    // 寒露：蓝色粒子（小圆+缓慢下落+冷色调）
    types: ["spark"], count: 35,
    colors: ["#4A90D9", "#6BAED6", "#8FCAE8"],
    bgGradient: AUTUMN_BG, textColor: AUTUMN_TEXT,
    sizeMin: 2, sizeMax: 4, vyRange: [0.2, 0.5], vxRange: [-0.1, 0.1],
    swayAmplitude: 0.3, swaySpeed: 0.012, opacityMin: 0.4, opacityMax: 0.8,
    rotationSpeedFactor: 0.01, rise: false,
  },
  shuangjiang: {
    // 霜降：霜花粒子（白色六角形+缓慢下落）
    types: ["frost"], count: 35,
    colors: ["#FFFFFF", "#E8F0F8", "#D0E0F0"],
    bgGradient: AUTUMN_BG, textColor: AUTUMN_TEXT,
    sizeMin: 3, sizeMax: 7, vyRange: [0.2, 0.5], vxRange: [-0.1, 0.1],
    swayAmplitude: 0.3, swaySpeed: 0.01, opacityMin: 0.5, opacityMax: 0.9,
    rotationSpeedFactor: 0.02, rise: false,
  },

  // ── 冬季 ──
  lidong: {
    // 立冬：雪花粒子（保持现有）
    types: ["snow"], count: 60,
    colors: ["#FFFFFF", "#E8F0F8", "#D0E0F0"],
    bgGradient: WINTER_BG, textColor: WINTER_TEXT,
    sizeMin: 2, sizeMax: 5, vyRange: [0.5, 1.3], vxRange: [-0.15, 0.15],
    swayAmplitude: 0.3, swaySpeed: 0.01, opacityMin: 0.6, opacityMax: 1.0,
    rotationSpeedFactor: 0.01, rise: false,
  },
  xiaoxue: {
    // 小雪：小雪花（比大雪更小更少）
    types: ["snow"], count: 35,
    colors: ["#FFFFFF", "#E8F0F8"],
    bgGradient: WINTER_BG, textColor: WINTER_TEXT,
    sizeMin: 1, sizeMax: 3, vyRange: [0.3, 0.8], vxRange: [-0.1, 0.1],
    swayAmplitude: 0.2, swaySpeed: 0.01, opacityMin: 0.5, opacityMax: 0.9,
    rotationSpeedFactor: 0.01, rise: false,
  },
  daxue: {
    // 大雪：大雪花（保持现有，增加密度）
    types: ["snow"], count: 75,
    colors: ["#FFFFFF", "#E8F0F8", "#D0E0F0"],
    bgGradient: WINTER_BG, textColor: WINTER_TEXT,
    sizeMin: 3, sizeMax: 6, vyRange: [0.6, 1.5], vxRange: [-0.2, 0.2],
    swayAmplitude: 0.4, swaySpeed: 0.012, opacityMin: 0.6, opacityMax: 1.0,
    rotationSpeedFactor: 0.01, rise: false,
  },
  dongzhi: {
    // 冬至：雪花+暖光粒子混合
    types: ["snow", "firefly"], count: 55,
    colors: ["#FFFFFF", "#FFD580", "#FFC04D", "#E8F0F8"],
    bgGradient: WINTER_BG, textColor: WINTER_TEXT,
    sizeMin: 2, sizeMax: 8, vyRange: [0.3, 1.0], vxRange: [-0.2, 0.2],
    swayAmplitude: 0.4, swaySpeed: 0.015, opacityMin: 0.5, opacityMax: 1.0,
    rotationSpeedFactor: 0.02, rise: false,
  },
  xiaohan: {
    // 小寒：冰晶粒子（蓝色+六角+缓慢旋转下落）
    types: ["frost"], count: 40,
    colors: ["#A0C4E8", "#80A8D0", "#C0D8F0"],
    bgGradient: WINTER_BG, textColor: WINTER_TEXT,
    sizeMin: 3, sizeMax: 6, vyRange: [0.2, 0.5], vxRange: [-0.1, 0.1],
    swayAmplitude: 0.3, swaySpeed: 0.01, opacityMin: 0.4, opacityMax: 0.8,
    rotationSpeedFactor: 0.03, rise: false,
  },
  dahan: {
    // 大寒：冰晶+雪花混合
    types: ["frost", "snow"], count: 50,
    colors: ["#A0C4E8", "#FFFFFF", "#80A8D0", "#E8F0F8"],
    bgGradient: WINTER_BG, textColor: WINTER_TEXT,
    sizeMin: 2, sizeMax: 6, vyRange: [0.3, 0.8], vxRange: [-0.15, 0.15],
    swayAmplitude: 0.3, swaySpeed: 0.01, opacityMin: 0.5, opacityMax: 0.9,
    rotationSpeedFactor: 0.02, rise: false,
  },
};

/** 根据节气 ID 获取粒子配置，找不到时按季节回退 */
function getTermConfig(termId: string, season: Season): TermParticleConfig {
  const config = TERM_PARTICLE_CONFIG[termId];
  if (config) return config;
  // 回退：按季节使用默认配置
  const fallback: Record<Season, TermParticleConfig> = {
    spring: { types: ["petal"], count: 40, colors: ["#FFB7C5", "#FF8FA3", "#FFC4D6"], bgGradient: SPRING_BG, textColor: SPRING_TEXT, sizeMin: 4, sizeMax: 10, vyRange: [0.3, 0.9], vxRange: [-0.15, 0.15], swayAmplitude: 0.5, swaySpeed: 0.02, opacityMin: 0.6, opacityMax: 1.0, rotationSpeedFactor: 0.04, rise: false },
    summer: { types: ["firefly"], count: 50, colors: ["#FFD580", "#FFC04D", "#FFE6A0"], bgGradient: SUMMER_BG, textColor: SUMMER_TEXT, sizeMin: 4, sizeMax: 10, vyRange: [-0.25, 0.25], vxRange: [-0.25, 0.25], swayAmplitude: 0.3, swaySpeed: 0.01, opacityMin: 0.6, opacityMax: 1.0, rotationSpeedFactor: 0.04, rise: false },
    autumn: { types: ["leaf"], count: 35, colors: ["#C07B1A", "#9F3E2F", "#D4943A"], bgGradient: AUTUMN_BG, textColor: AUTUMN_TEXT, sizeMin: 4, sizeMax: 10, vyRange: [0.3, 0.8], vxRange: [-0.15, 0.15], swayAmplitude: 0.5, swaySpeed: 0.02, opacityMin: 0.6, opacityMax: 1.0, rotationSpeedFactor: 0.04, rise: false },
    winter: { types: ["snow"], count: 60, colors: ["#FFFFFF", "#E8F0F8", "#D0E0F0"], bgGradient: WINTER_BG, textColor: WINTER_TEXT, sizeMin: 2, sizeMax: 5, vyRange: [0.5, 1.3], vxRange: [-0.15, 0.15], swayAmplitude: 0.3, swaySpeed: 0.01, opacityMin: 0.6, opacityMax: 1.0, rotationSpeedFactor: 0.01, rise: false },
  };
  return fallback[season];
}

/** 组件 Props */
interface SolarTermCanvasProps {
  season: Season;
  termId: string;
  termName: string;
  termPeriod: string;
  termSummary: string;
}

// ── 粒子工厂函数 ──

/** 创建单个粒子（根据节气配置） */
function createParticle(
  config: TermParticleConfig,
  width: number,
  height: number
): Particle {
  const type = config.types[Math.floor(Math.random() * config.types.length)];
  const color = config.colors[Math.floor(Math.random() * config.colors.length)];
  const vyBase = config.vyRange[0] + Math.random() * (config.vyRange[1] - config.vyRange[0]);
  const vxBase = config.vxRange[0] + Math.random() * (config.vxRange[1] - config.vxRange[0]);

  return {
    x: Math.random() * width,
    y: config.rise
      ? height + Math.random() * 50
      : Math.random() * height,
    vx: vxBase,
    vy: config.rise ? -vyBase : vyBase,
    size: config.sizeMin + Math.random() * (config.sizeMax - config.sizeMin),
    opacity: 0,
    targetOpacity:
      config.opacityMin +
      Math.random() * (config.opacityMax - config.opacityMin),
    rotation: Math.random() * Math.PI * 2,
    rotationSpeed: (Math.random() - 0.5) * config.rotationSpeedFactor,
    type,
    color,
    swayPhase: Math.random() * Math.PI * 2,
    flickerPhase: Math.random() * Math.PI * 2,
    swayAmplitude: config.swayAmplitude,
    swaySpeed: config.swaySpeed,
  };
}

// ── 粒子绘制函数 ──

/** 绘制花瓣（椭圆形 + 旋转） */
function drawPetal(ctx: CanvasRenderingContext2D, p: Particle) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rotation);
  ctx.globalAlpha = p.opacity;
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** 绘制萤火虫（圆形 + 发光） */
function drawFirefly(ctx: CanvasRenderingContext2D, p: Particle) {
  ctx.save();
  ctx.globalAlpha = p.opacity;
  // 外层光晕
  const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 3);
  gradient.addColorStop(0, p.color);
  gradient.addColorStop(0.3, p.color + "80");
  gradient.addColorStop(1, p.color + "00");
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.size * 3, 0, Math.PI * 2);
  ctx.fill();
  // 内核
  ctx.fillStyle = "#FFF8E0";
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** 绘制枫叶（简化五角星路径 + 旋转） */
function drawLeaf(ctx: CanvasRenderingContext2D, p: Particle) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rotation);
  ctx.globalAlpha = p.opacity;
  ctx.fillStyle = p.color;
  ctx.beginPath();
  const r = p.size;
  // 简化的枫叶形状：5 个尖角
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const outerX = Math.cos(angle) * r;
    const outerY = Math.sin(angle) * r;
    const innerAngle = angle + Math.PI / 5;
    const innerX = Math.cos(innerAngle) * r * 0.4;
    const innerY = Math.sin(innerAngle) * r * 0.4;
    if (i === 0) {
      ctx.moveTo(outerX, outerY);
    } else {
      ctx.lineTo(outerX, outerY);
    }
    ctx.lineTo(innerX, innerY);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** 绘制雪花（白色圆形） */
function drawSnow(ctx: CanvasRenderingContext2D, p: Particle) {
  ctx.save();
  ctx.globalAlpha = p.opacity;
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** 绘制雨滴（细长条 + 快速下落） */
function drawRaindrop(ctx: CanvasRenderingContext2D, p: Particle) {
  ctx.save();
  ctx.globalAlpha = p.opacity;
  ctx.strokeStyle = p.color;
  ctx.lineWidth = Math.max(0.5, p.size * 0.6);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x, p.y - p.size * 4);
  ctx.stroke();
  ctx.restore();
}

/** 绘制闪电（黄色闪烁线条） */
function drawLightning(ctx: CanvasRenderingContext2D, p: Particle) {
  ctx.save();
  ctx.globalAlpha = p.opacity;
  ctx.strokeStyle = p.color;
  ctx.lineWidth = 1.5;
  ctx.shadowColor = p.color;
  ctx.shadowBlur = p.size;
  ctx.beginPath();
  const len = p.size * 1.5;
  ctx.moveTo(p.x, p.y - len);
  ctx.lineTo(p.x + p.size * 0.4, p.y - len * 0.3);
  ctx.lineTo(p.x - p.size * 0.3, p.y);
  ctx.lineTo(p.x + p.size * 0.2, p.y + len * 0.3);
  ctx.stroke();
  ctx.restore();
}

/** 绘制热浪/火焰（上升 + 发光 + 半透明） */
function drawHeat(ctx: CanvasRenderingContext2D, p: Particle) {
  ctx.save();
  ctx.globalAlpha = p.opacity;
  const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 2.5);
  gradient.addColorStop(0, p.color);
  gradient.addColorStop(0.5, p.color + "60");
  gradient.addColorStop(1, p.color + "00");
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.size * 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** 绘制光点/金粒（小圆 + 闪烁） */
function drawSpark(ctx: CanvasRenderingContext2D, p: Particle) {
  ctx.save();
  ctx.globalAlpha = p.opacity;
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
  ctx.fill();
  // 闪烁光晕
  const sparkle = Math.sin(p.flickerPhase);
  if (sparkle > 0.7) {
    ctx.globalAlpha = p.opacity * 0.4 * sparkle;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** 绘制霜花/冰晶（六角形 + 旋转） */
function drawFrost(ctx: CanvasRenderingContext2D, p: Particle) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rotation);
  ctx.globalAlpha = p.opacity;
  ctx.strokeStyle = p.color;
  ctx.lineWidth = 1;
  ctx.shadowColor = p.color;
  ctx.shadowBlur = p.size * 0.5;
  // 六角形外框
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const x = Math.cos(angle) * p.size;
    const y = Math.sin(angle) * p.size;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  // 六条辐射线
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(angle) * p.size, Math.sin(angle) * p.size);
    ctx.stroke();
  }
  ctx.restore();
}

/** 绘制露珠（小圆 + 透明 + 高光） */
function drawDewdrop(ctx: CanvasRenderingContext2D, p: Particle) {
  ctx.save();
  ctx.globalAlpha = p.opacity;
  const gradient = ctx.createRadialGradient(
    p.x - p.size * 0.3, p.y - p.size * 0.3, 0,
    p.x, p.y, p.size
  );
  gradient.addColorStop(0, "#FFFFFF");
  gradient.addColorStop(0.5, p.color);
  gradient.addColorStop(1, p.color + "60");
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
  ctx.fill();
  // 高光点
  ctx.globalAlpha = p.opacity * 0.8;
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(p.x - p.size * 0.3, p.y - p.size * 0.3, p.size * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** 根据粒子类型选择绘制函数 */
function drawParticle(ctx: CanvasRenderingContext2D, p: Particle) {
  switch (p.type) {
    case "petal":
      drawPetal(ctx, p);
      break;
    case "firefly":
      drawFirefly(ctx, p);
      break;
    case "leaf":
      drawLeaf(ctx, p);
      break;
    case "snow":
      drawSnow(ctx, p);
      break;
    case "raindrop":
      drawRaindrop(ctx, p);
      break;
    case "lightning":
      drawLightning(ctx, p);
      break;
    case "heat":
      drawHeat(ctx, p);
      break;
    case "spark":
      drawSpark(ctx, p);
      break;
    case "frost":
      drawFrost(ctx, p);
      break;
    case "dewdrop":
      drawDewdrop(ctx, p);
      break;
  }
}

// ── 打字机效果 Hook ──

/** 逐字打字机效果 */
function useTypewriter(text: string, speed: number = 50, deps: unknown[] = []) {
  const [displayed, setDisplayed] = useState("");
  const [isTyping, setIsTyping] = useState(false);

  useEffect(() => {
    setDisplayed("");
    setIsTyping(true);
    let index = 0;
    const timer = setInterval(() => {
      if (index < text.length) {
        setDisplayed(text.slice(0, index + 1));
        index++;
      } else {
        setIsTyping(false);
        clearInterval(timer);
      }
    }, speed);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { displayed, isTyping };
}

// ── 主组件 ──

export default function SolarTermCanvas({
  season,
  termId,
  termName,
  termPeriod,
  termSummary,
}: SolarTermCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const mouseRef = useRef({ x: -1000, y: -1000 });
  const animationRef = useRef<number>(0);

  // 打字机效果
  const { displayed: typedSummary } = useTypewriter(termSummary, 40, [termSummary]);

  const config = getTermConfig(termId, season);

  /** 初始化/更新粒子 */
  const initParticles = useCallback(
    (newConfig: TermParticleConfig, width: number, height: number) => {
      const oldParticles = particlesRef.current;

      // 旧粒子渐隐
      oldParticles.forEach((p) => {
        p.targetOpacity = 0;
      });

      // 创建新粒子
      const newParticles: Particle[] = [];
      const count = Math.min(newConfig.count, 80);
      for (let i = 0; i < count; i++) {
        newParticles.push(
          createParticle(newConfig, width, height)
        );
      }

      // 合并：旧粒子渐隐 + 新粒子渐入
      particlesRef.current = [...oldParticles, ...newParticles];
    },
    []
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    /** 设置 Canvas 尺寸（适配 devicePixelRatio） */
    function resize() {
      if (!canvas) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = canvas.offsetWidth * dpr;
      canvas.height = canvas.offsetHeight * dpr;
      ctx!.scale(dpr, dpr);
    }

    resize();
    window.addEventListener("resize", resize);

    // 初始化粒子
    initParticles(config, canvas.offsetWidth, canvas.offsetHeight);

    /** 鼠标移动事件 */
    function handleMouseMove(e: MouseEvent) {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      mouseRef.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    }

    /** 鼠标离开事件 */
    function handleMouseLeave() {
      mouseRef.current = { x: -1000, y: -1000 };
    }

    canvas.addEventListener("mousemove", handleMouseMove);
    canvas.addEventListener("mouseleave", handleMouseLeave);

    /** 动画循环 */
    function animate() {
      if (!canvas || !ctx) return;
      const width = canvas.offsetWidth;
      const height = canvas.offsetHeight;

      // 绘制背景渐变
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, config.bgGradient[0]);
      grad.addColorStop(1, config.bgGradient[1]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      const mouse = mouseRef.current;
      const particles = particlesRef.current;

      // 更新和绘制粒子
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];

        // 透明度渐变（渐入渐出）
        const opacityDiff = p.targetOpacity - p.opacity;
        p.opacity += opacityDiff * 0.05;

        // 移除完全透明且目标为 0 的旧粒子
        if (p.opacity < 0.01 && p.targetOpacity === 0) {
          particles.splice(i, 1);
          continue;
        }

        // 鼠标排斥力（100px 范围内）
        const dx = p.x - mouse.x;
        const dy = p.y - mouse.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 100 && dist > 0) {
          const force = (100 - dist) / 100;
          p.vx += (dx / dist) * force * 0.5;
          p.vy += (dy / dist) * force * 0.5;
        }

        // 速度阻尼
        p.vx *= 0.98;
        // 雪花/雨滴保持垂直速度（重力效果）
        if (p.type !== "snow" && p.type !== "raindrop") {
          p.vy *= 0.98;
        }

        // 萤火虫闪烁
        if (p.type === "firefly") {
          p.flickerPhase += 0.03;
          p.opacity = p.targetOpacity * (0.5 + 0.5 * Math.sin(p.flickerPhase));
        }

        // 闪电闪烁（更剧烈）
        if (p.type === "lightning") {
          p.flickerPhase += 0.15;
          const flicker = Math.sin(p.flickerPhase);
          p.opacity = p.targetOpacity * (flicker > 0.5 ? 1 : 0.1);
          // 闪电随机移动位置
          if (flicker > 0.9 && Math.random() < 0.1) {
            p.x = Math.random() * width;
            p.y = Math.random() * height * 0.6;
          }
        }

        // 光点闪烁
        if (p.type === "spark") {
          p.flickerPhase += 0.04;
        }

        // 热浪/火焰闪烁 + 波动
        if (p.type === "heat") {
          p.flickerPhase += 0.05;
          p.opacity = p.targetOpacity * (0.6 + 0.4 * Math.sin(p.flickerPhase));
        }

        // 露珠闪烁
        if (p.type === "dewdrop") {
          p.flickerPhase += 0.02;
        }

        // 左右摆动（使用粒子自身的摆动参数）
        if (p.swayAmplitude > 0) {
          p.swayPhase += p.swaySpeed;
          p.x += Math.sin(p.swayPhase) * p.swayAmplitude;
        }

        // 更新位置
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.rotationSpeed;

        // 边界处理
        if (config.rise) {
          // 上升粒子：从底部重新进入
          if (p.y < -30) {
            p.y = height + 20;
            p.x = Math.random() * width;
          }
        } else {
          // 下降/飘浮粒子：从顶部重新进入
          if (p.y > height + 20) {
            p.y = -20;
            p.x = Math.random() * width;
          }
          if (p.y < -30 && p.vy < 0) {
            p.y = height + 20;
          }
        }
        // 左右边界回绕
        if (p.x < -20) p.x = width + 20;
        if (p.x > width + 20) p.x = -20;

        // 绘制粒子
        drawParticle(ctx, p);
      }

      animationRef.current = requestAnimationFrame(animate);
    }

    animate();

    return () => {
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("mousemove", handleMouseMove);
      canvas.removeEventListener("mouseleave", handleMouseLeave);
      cancelAnimationFrame(animationRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [termId]);

  // 节气切换时重新初始化粒子
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    initParticles(config, canvas.offsetWidth, canvas.offsetHeight);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [termId]);

  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* Canvas 粒子层 */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full"
        style={{ display: "block" }}
      />

      {/* 中央文字层 */}
      <div className="absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
        {/* 节气名称 */}
        <h1
          className="font-serif text-6xl font-bold tracking-wide md:text-8xl"
          style={{
            color: config.textColor,
            textShadow: "0 2px 12px rgba(255,255,255,0.6)",
          }}
        >
          {termName}
        </h1>

        {/* 日期区间 */}
        <p className="mt-4 text-lg text-[#7A6E64]">{termPeriod}</p>

        {/* 简介（打字机效果） */}
        <p className="mt-6 max-w-2xl text-base leading-7 text-[#3D352E]">
          {typedSummary}
          <span className="inline-block w-0.5 animate-pulse bg-[#7A6E64]">&nbsp;</span>
        </p>
      </div>
    </div>
  );
}

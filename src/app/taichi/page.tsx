/**
 * 太极拳粒子专题页
 *
 * 设计理念：
 * 1. 以 Canvas 粒子模拟太极阴阳流转、气韵生动
 * 2. 粒子分为黑白两色，沿太极轨迹运动，形成阴阳鱼效果
 * 3. 鼠标交互：靠近粒子时产生排斥力，模拟"以柔克刚"
 * 4. 展示太极拳文化、招式、非遗信息
 */

"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";
import Navbar from "@/components/layout/navbar";

/* ──────────────────────── SVG 图标 ──────────────────────── */

const IconBack = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M19 12H5M12 19l-7-7 7-7" />
  </svg>
);

/* ──────────────────────── 太极粒子系统 ──────────────────────── */

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  type: "yin" | "yang";
  life: number;
  maxLife: number;
}

/** 太极拳招式数据 */
const TAICHI_MOVES = [
  { name: "起势", desc: "两脚开立，两臂前举，屈膝按掌" },
  { name: "野马分鬃", desc: "左右分鬃，弓步分开，如野马奔腾" },
  { name: "白鹤亮翅", desc: "虚步亮掌，两手上下分开，如白鹤展翅" },
  { name: "搂膝拗步", desc: "弓步推掌，一手搂膝，一手前推" },
  { name: "手挥琵琶", desc: "虚步合手，如抱琵琶，蓄势待发" },
  { name: "倒卷肱", desc: "退步推掌，连续后退，如行云流水" },
  { name: "揽雀尾", desc: "掤捋挤按，太极核心手法" },
  { name: "云手", desc: "左右云手，如行云流水，连绵不断" },
  { name: "单鞭", desc: "弓步推掌，一手勾手，如单鞭挥出" },
  { name: "高探马", desc: "虚步探掌，如探马之势" },
  { name: "蹬脚", desc: "独立蹬脚，一腿支撑，一腿蹬出" },
  { name: "收势", desc: "两臂下落，还原站立，气沉丹田" },
];

/** 太极拳文化知识 */
const TAICHI_KNOWLEDGE = [
  {
    title: "源流",
    content: "太极拳发源于河南省温县陈家沟，由陈王廷于明末清初创编。融合了太极阴阳学说、中医经络学说和戚继光拳法，至今已有近四百年历史。",
  },
  {
    title: "核心理念",
    content: "太极拳以「太极」一词命名，取意《易经》「易有太极，是生两仪」。讲究阴阳调和、刚柔并济、以静制动、以柔克刚，是中国传统哲学在武术中的具体体现。",
  },
  {
    title: "主要流派",
    content: "太极拳经过历代传承发展，形成了陈式、杨式、武式、孙式、吴式等主要流派。各流派风格各异，但均以太极理论为指导，强调意、气、体的协调统一。",
  },
  {
    title: "非遗传承",
    content: "2020 年 12 月，太极拳被联合国教科文组织列入人类非物质文化遗产代表作名录。这是中国传统武术项目首次集体入选，标志着太极拳的文化价值获得国际认可。",
  },
];

/* ──────────────────────── 主组件 ──────────────────────── */

export default function TaichiPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>(0);
  const particlesRef = useRef<Particle[]>([]);
  const mouseRef = useRef({ x: 0, y: 0, active: false });
  const timeRef = useRef(0);
  const [selectedMove, setSelectedMove] = useState(0);
  const [showInfo, setShowInfo] = useState(false);

  /** 初始化粒子 */
  const initParticles = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const particles: Particle[] = [];
    const count = 120;

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const radius = 80 + Math.random() * 120;
      const isYin = i % 2 === 0;
      particles.push({
        x: canvas.width / 2 + Math.cos(angle) * radius,
        y: canvas.height / 2 + Math.sin(angle) * radius,
        vx: 0,
        vy: 0,
        size: 1.5 + Math.random() * 3,
        type: isYin ? "yin" : "yang",
        life: Math.random(),
        maxLife: 1,
      });
    }
    particlesRef.current = particles;
  }, []);

  /** 绘制太极图背景 */
  const drawTaichiBg = (ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, rotation: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotation);

    // 外圆
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(24, 18, 14, 0.08)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // 阴阳鱼 S 曲线
    ctx.beginPath();
    ctx.arc(0, 0, radius, -Math.PI / 2, Math.PI / 2);
    ctx.arc(0, radius / 2, radius / 2, Math.PI / 2, -Math.PI / 2, true);
    ctx.arc(0, -radius / 2, radius / 2, Math.PI / 2, -Math.PI / 2);
    ctx.strokeStyle = "rgba(24, 18, 14, 0.06)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();
  };

  /** 动画循环 */
  const animate = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    timeRef.current += 0.008;
    const t = timeRef.current;
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;

    // 清空画布（半透明覆盖，产生拖尾效果）
    ctx.fillStyle = "rgba(249, 245, 239, 0.06)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 绘制旋转的太极图背景
    drawTaichiBg(ctx, cx, cy, 180, t * 0.3);

    // 更新和绘制粒子
    const particles = particlesRef.current;
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];

      // 太极轨迹运动：粒子沿螺旋轨迹运动
      const baseAngle = (i / particles.length) * Math.PI * 2;
      const spiralRadius = 60 + Math.sin(t * 0.5 + i * 0.1) * 80 + (i % 3) * 20;

      // 阴阳粒子分别在不同半圆运动
      const angleOffset = p.type === "yin" ? 0 : Math.PI;
      const targetAngle = baseAngle + t * 0.5 + angleOffset;
      const targetX = cx + Math.cos(targetAngle) * spiralRadius;
      const targetY = cy + Math.sin(targetAngle) * spiralRadius * 0.7; // 椭圆轨迹

      // 平滑移动到目标位置
      p.vx += (targetX - p.x) * 0.02;
      p.vy += (targetY - p.y) * 0.02;

      // 鼠标排斥力
      if (mouseRef.current.active) {
        const dx = p.x - mouseRef.current.x;
        const dy = p.y - mouseRef.current.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 100) {
          const force = (100 - dist) / 100 * 2;
          p.vx += (dx / dist) * force;
          p.vy += (dy / dist) * force;
        }
      }

      // 阻尼
      p.vx *= 0.92;
      p.vy *= 0.92;
      p.x += p.vx;
      p.y += p.vy;

      // 生命值波动
      p.life = 0.5 + Math.sin(t * 2 + i * 0.05) * 0.5;

      // 绘制粒子
      const alpha = p.life * 0.8;
      const size = p.size * (0.8 + p.life * 0.4);

      if (p.type === "yin") {
        // 阴粒子 - 墨色
        ctx.beginPath();
        ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(24, 18, 14, ${alpha})`;
        ctx.fill();

        // 光晕
        ctx.beginPath();
        ctx.arc(p.x, p.y, size * 2.5, 0, Math.PI * 2);
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, size * 2.5);
        grad.addColorStop(0, `rgba(24, 18, 14, ${alpha * 0.15})`);
        grad.addColorStop(1, "rgba(24, 18, 14, 0)");
        ctx.fillStyle = grad;
        ctx.fill();
      } else {
        // 阳粒子 - 暖白
        ctx.beginPath();
        ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 252, 245, ${alpha})`;
        ctx.fill();

        // 光晕
        ctx.beginPath();
        ctx.arc(p.x, p.y, size * 2.5, 0, Math.PI * 2);
        const grad2 = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, size * 2.5);
        grad2.addColorStop(0, `rgba(255, 252, 245, ${alpha * 0.2})`);
        grad2.addColorStop(1, "rgba(255, 252, 245, 0)");
        ctx.fillStyle = grad2;
        ctx.fill();
      }
    }

    // 绘制粒子间连线（近邻连线）
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 50) {
          const alpha = (1 - dist / 50) * 0.1;
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.strokeStyle = particles[i].type === particles[j].type
            ? `rgba(24, 18, 14, ${alpha})`
            : `rgba(192, 123, 26, ${alpha * 1.5})`;
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }
      }
    }

    animationRef.current = requestAnimationFrame(animate);
  }, []);

  // 画布尺寸适配
  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;
    const ctx = canvas.getContext("2d");
    if (ctx) ctx.scale(dpr, dpr);
    // 重新初始化粒子位置
    initParticles();
  }, [initParticles]);

  useEffect(() => {
    resizeCanvas();
    animate();

    const handleResize = () => resizeCanvas();
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      cancelAnimationFrame(animationRef.current);
    };
  }, [resizeCanvas, animate]);

  // 鼠标交互
  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    mouseRef.current = {
      x: (e.clientX - rect.left),
      y: (e.clientY - rect.top),
      active: true,
    };
  };

  const handleMouseLeave = () => {
    mouseRef.current.active = false;
  };

  return (
    <div className="min-h-screen bg-[#F9F5EF]" style={{
      background: "radial-gradient(ellipse at top, rgba(24,18,14,0.02), transparent 60%), radial-gradient(ellipse at bottom, rgba(192,123,26,0.02), transparent 60%), #F9F5EF",
    }}>
      <Navbar />

      {/* ────────────── Hero 区域 ────────────── */}
      <section className="relative overflow-hidden">
        {/* Canvas 粒子动画 */}
        <canvas
          ref={canvasRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          className="absolute inset-0 h-full w-full"
          style={{ touchAction: "none" }}
        />

        {/* 文字叠加 */}
        <div className="relative z-10 flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
          <div className="mb-4 flex items-center gap-3">
            <span className="h-px w-12 bg-[#C07B1A] opacity-40" />
            <span className="font-serif text-sm tracking-[0.3em] text-[#7A6E64]">国家级非物质文化遗产</span>
            <span className="h-px w-12 bg-[#C07B1A] opacity-40" />
          </div>
          <h1 className="mb-4 font-serif text-5xl font-bold tracking-wider text-[#18120E] md:text-7xl">
            太极拳
          </h1>
          <p className="mb-2 font-serif text-lg text-[#3D352E] md:text-xl">
            阴阳开合　刚柔并济　以静制动　以柔克刚
          </p>
          <p className="max-w-xl text-sm leading-relaxed text-[#7A6E64]">
            2020 年列入联合国教科文组织人类非物质文化遗产代表作名录。
            移动鼠标，感受太极粒子的阴阳流转。
          </p>
          <div className="mt-8 flex gap-3">
            <button
              type="button"
              onClick={() => setShowInfo(!showInfo)}
              className="rounded-full border border-[rgba(24,18,14,0.15)] bg-white/60 px-5 py-2 text-sm text-[#18120E] backdrop-blur-sm transition hover:border-[#18120E] hover:bg-white"
            >
              了解更多
            </button>
            <Link
              href="/community?category=讨论"
              prefetch
              className="rounded-full bg-[#18120E] px-5 py-2 text-sm text-white transition hover:bg-[#2A1F18]"
            >
              参与讨论
            </Link>
          </div>
        </div>

        {/* 底部渐变过渡 */}
        <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-b from-transparent to-[#F9F5EF]" />
      </section>

      {/* ────────────── 太极拳招式 ────────────── */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="mb-8 text-center">
          <div className="mb-2 flex items-center justify-center gap-2">
            <span className="font-serif text-xs tracking-[0.2em] text-[#C07B1A]">招式</span>
          </div>
          <h2 className="font-serif text-3xl font-bold text-[#18120E]">十二式太极拳</h2>
          <p className="mt-2 text-sm text-[#7A6E64]">点击招式名称，了解动作要领</p>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {TAICHI_MOVES.map((move, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSelectedMove(idx)}
              className={`group rounded-xl border p-4 text-left transition-all duration-300 ${
                selectedMove === idx
                  ? "border-[#C07B1A] bg-white shadow-[0_4px_20px_rgba(192,123,26,0.08)]"
                  : "border-[rgba(24,18,14,0.08)] bg-white/50 hover:border-[rgba(24,18,14,0.2)] hover:bg-white"
              }`}
            >
              <div className="mb-1 flex items-center gap-2">
                <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                  selectedMove === idx ? "bg-[#C07B1A] text-white" : "bg-[rgba(24,18,14,0.06)] text-[#7A6E64]"
                }`}>
                  {idx + 1}
                </span>
                <h3 className="font-serif text-base font-semibold text-[#18120E]">
                  {move.name}
                </h3>
              </div>
              <p className="text-xs leading-relaxed text-[#7A6E64]">
                {selectedMove === idx ? move.desc : move.desc.slice(0, 12) + "..."}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* ────────────── 太极拳文化知识 ────────────── */}
      <section className="border-t border-[rgba(24,18,14,0.06)] bg-white/40">
        <div className="mx-auto max-w-4xl px-4 py-16">
          <div className="mb-8 text-center">
            <div className="mb-2 flex items-center justify-center gap-2">
              <span className="font-serif text-xs tracking-[0.2em] text-[#C07B1A]">传承</span>
            </div>
            <h2 className="font-serif text-3xl font-bold text-[#18120E]">太极之道</h2>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {TAICHI_KNOWLEDGE.map((item, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[rgba(24,18,14,0.08)] bg-white p-6"
              >
                <div className="mb-3 flex items-center gap-2">
                  <span className="h-4 w-1 rounded-full bg-[#C07B1A]" />
                  <h3 className="font-serif text-lg font-bold text-[#18120E]">
                    {item.title}
                  </h3>
                </div>
                <p className="text-sm leading-[1.9] text-[#3D352E]">
                  {item.content}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ────────────── 底部 ────────────── */}
      <footer className="border-t border-[rgba(24,18,14,0.06)] py-8 text-center">
        <p className="text-xs text-[#7A6E64]">
          寻迹 · 太极拳非物质文化遗产专题 · 以粒子演绎阴阳之道
        </p>
      </footer>
    </div>
  );
}

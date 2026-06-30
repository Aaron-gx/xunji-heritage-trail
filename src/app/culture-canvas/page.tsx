"use client";

import { useEffect, useRef, useState } from "react";
import Navbar from "@/components/layout/navbar";

/* ─── 武形八式 ─── */

const NUMS = ["壹", "贰", "叁", "肆", "伍", "陆", "柒", "捌"];
const CHARS = "武功夫德刚柔巧变精气神静恒势形意拳道禅";
const N = 1400;

type Joints = {
  head: [number, number]; neck: [number, number]; pelvis: [number, number];
  le: [number, number]; lh: [number, number]; re: [number, number]; rh: [number, number];
  lk: [number, number]; lf: [number, number]; rk: [number, number]; rf: [number, number];
};

const POSES: { name: string; line: string; j: Joints }[] = [
  { name: "抱拳起势", line: "以礼始，以礼终，万念归一气沉丹田",
    j: { head:[50,15], neck:[50,24], pelvis:[50,52], le:[40,37], lh:[46,34], re:[60,37], rh:[54,34], lk:[46,68], lf:[45,85], rk:[54,68], rf:[55,85] } },
  { name: "马步冲拳", line: "力从地起，拳似流星，马步如钉扎大地",
    j: { head:[50,24], neck:[50,32], pelvis:[50,54], le:[41,44], lh:[39,50], re:[61,36], rh:[75,33], lk:[34,66], lf:[27,84], rk:[66,66], rf:[73,84] } },
  { name: "白鹤亮翅", line: "虚步亮翅，形展神聚如鹤立水畔",
    j: { head:[50,16], neck:[50,25], pelvis:[50,52], le:[37,20], lh:[25,12], re:[63,20], rh:[75,12], lk:[46,68], lf:[44,85], rk:[55,66], rf:[61,79] } },
  { name: "金鸡独立", line: "提膝独立，稳如磐石单足立乾坤",
    j: { head:[50,13], neck:[50,22], pelvis:[50,50], le:[42,33], lh:[36,40], re:[57,14], rh:[60,4], lk:[42,55], lf:[43,67], rk:[51,66], rf:[51,85] } },
  { name: "弓步推掌", line: "进步推山，其势如潮不可挡",
    j: { head:[44,22], neck:[45,30], pelvis:[47,54], le:[55,41], lh:[66,38], re:[57,33], rh:[69,29], lk:[36,68], lf:[26,82], rk:[61,66], rf:[64,84] } },
  { name: "旋风蹬腿", line: "起腿如风，落步如钉，刚猛迅捷",
    j: { head:[36,24], neck:[38,31], pelvis:[45,54], le:[28,40], lh:[22,47], re:[48,26], rh:[57,20], lk:[42,70], lf:[40,86], rk:[60,46], rf:[77,36] } },
  { name: "仆步穿掌", line: "伏身取势，低走高击柔中寓刚",
    j: { head:[60,38], neck:[60,45], pelvis:[57,63], le:[48,55], lh:[33,64], re:[68,50], rh:[77,40], lk:[40,72], lf:[23,77], rk:[66,68], rf:[63,83] } },
  { name: "单鞭定式", line: "一字单鞭，气贯长虹开合有度",
    j: { head:[50,20], neck:[50,28], pelvis:[50,53], le:[36,26], lh:[23,22], re:[64,26], rh:[78,23], lk:[41,68], lf:[36,85], rk:[59,68], rf:[64,85] } },
];

const BG = "#F3EEE3";
const INK = "#211D17";
const RED = "#9E342B";
const MUTED = "#6B6354";

/* ─── 粒子 ─── */
type P = {
  ch: string; size: number; color: string;
  x: number; y: number; fx: number; fy: number;
  cxp: number; cyp: number; tx: number; ty: number;
  delay: number; dur: number; t0: number; ph: number;
};

/* ─── 离屏Canvas采样 ─── */
function buildTargets(j: Joints, cx: number, cy: number, scale: number): [number, number][] {
  const S = 3;
  const off = document.createElement("canvas");
  off.width = 300; off.height = 300;
  const c = off.getContext("2d")!;
  c.fillStyle = "#000"; c.strokeStyle = "#000";
  c.lineCap = "round"; c.lineJoin = "round";

  const seg = (a: [number,number], b: [number,number], w: number) => {
    c.lineWidth = w * S;
    c.beginPath();
    c.moveTo(a[0] * S, a[1] * S);
    c.lineTo(b[0] * S, b[1] * S);
    c.stroke();
  };

  seg(j.neck, j.pelvis, 13);
  seg(j.neck, j.le, 8.5); seg(j.le, j.lh, 8);
  seg(j.neck, j.re, 8.5); seg(j.re, j.rh, 8);
  seg(j.pelvis, j.lk, 9); seg(j.lk, j.lf, 8.5);
  seg(j.pelvis, j.rk, 9); seg(j.rk, j.rf, 8.5);
  c.beginPath();
  c.arc(j.head[0] * S, j.head[1] * S, 7.5 * S, 0, Math.PI * 2);
  c.fill();

  const data = c.getImageData(0, 0, 300, 300).data;
  const pts: [number, number][] = [];
  for (let y = 0; y < 300; y += 2) {
    for (let x = 0; x < 300; x += 2) {
      if (data[(y * 300 + x) * 4 + 3] > 100) {
        pts.push([
          cx + (x / S - 50 + (Math.random() - 0.5) * 1.6) * scale,
          cy + (y / S - 50 + (Math.random() - 0.5) * 1.6) * scale,
        ]);
      }
    }
  }

  const out: [number, number][] = [];
  if (pts.length >= N) {
    const stride = pts.length / N;
    for (let i = 0; i < N; i++) out.push(pts[Math.floor(i * stride)]);
  } else {
    for (let i = 0; i < N; i++) {
      const p = pts[i % pts.length];
      out.push([p[0] + (Math.random() - 0.5) * 3, p[1] + (Math.random() - 0.5) * 3]);
    }
  }

  // 以质心极角排序，呈现旋聚笔势
  let mx = 0, my = 0;
  out.forEach((p) => { mx += p[0]; my += p[1]; });
  mx /= out.length; my /= out.length;
  out.sort((a, b) => Math.atan2(a[1] - my, a[0] - mx) - Math.atan2(b[1] - my, b[0] - mx));
  return out;
}

/* ─── 页面 ─── */
export default function CultureCanvasPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [current, setCurrent] = useState(0);
  const stateRef = useRef<{
    particles: P[]; buckets: Map<string, { size: number; color: string; idx: number[] }>;
    cx: number; cy: number; scale: number;
    idx: number; lockUntil: number; lastInteract: number; wheelAcc: number;
    fontReady: boolean;
  } | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext("2d")!;
    let raf = 0;

    const sizes = [11, 13, 15, 18];
    const colors = ["rgba(33,29,23,0.92)", "rgba(33,29,23,0.66)", "rgba(74,68,58,0.5)", `rgba(158,52,43,0.9)`];

    const particles: P[] = [];
    for (let i = 0; i < N; i++) {
      const isRed = Math.random() < 0.07;
      const size = sizes[Math.floor(Math.random() * (isRed ? 2 : 4))] + (isRed ? 4 : 0);
      particles.push({
        ch: CHARS[Math.floor(Math.random() * CHARS.length)],
        size,
        color: isRed ? colors[3] : colors[Math.floor(Math.random() * 3)],
        x: Math.random() * window.innerWidth, y: Math.random() * window.innerHeight,
        fx: 0, fy: 0, cxp: 0, cyp: 0, tx: 0, ty: 0,
        delay: 0, dur: 1000, t0: 0,
        ph: Math.random() * Math.PI * 2,
      });
    }

    const buckets = new Map<string, { size: number; color: string; idx: number[] }>();
    particles.forEach((p, i) => {
      const key = p.size + "|" + p.color;
      if (!buckets.has(key)) buckets.set(key, { size: p.size, color: p.color, idx: [] });
      buckets.get(key)!.idx.push(i);
    });

    // 底部导航栏高度（8个招式按钮 + padding），粒子动画需要避开这个区域
    const BOTTOM_BAR_H = 80;
    let W = window.innerWidth, H = window.innerHeight - 64 - BOTTOM_BAR_H;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + "px"; canvas.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let cx = W * 0.56, cy = H * 0.5, sc = Math.min(H * 0.0105, W * 0.0066);

    const state = {
      particles, buckets, cx, cy, scale: sc,
      idx: 0, lockUntil: 0, lastInteract: performance.now(), wheelAcc: 0,
      fontReady: false,
    };
    stateRef.current = state;

    function applyPose(i: number, immediate: boolean) {
      const targets = buildTargets(POSES[i].j, state.cx, state.cy, state.scale);
      const now = performance.now();
      for (let k = 0; k < N; k++) {
        const p = particles[k], t = targets[k];
        p.fx = p.x; p.fy = p.y;
        p.tx = t[0]; p.ty = t[1];
        const mx2 = (p.fx + p.tx) / 2, my2 = (p.fy + p.ty) / 2;
        const dx = p.tx - p.fx, dy = p.ty - p.fy;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const swing = Math.min(d * 0.45, 90) * (Math.random() < 0.5 ? -1 : 1);
        p.cxp = mx2 + (-dy / d) * swing;
        p.cyp = my2 + (dx / d) * swing;
        p.t0 = now;
        p.delay = immediate ? 0 : (k % 70) * 4 + Math.random() * 140;
        p.dur = immediate ? 1 : 850 + Math.random() * 550;
      }
    }

    function step(dir: number) {
      const now = performance.now();
      if (now < state.lockUntil) return;
      state.lockUntil = now + 950;
      state.lastInteract = now;
      state.idx = (state.idx + dir + POSES.length) % POSES.length;
      setCurrent(state.idx);
      applyPose(state.idx, false);
    }

    function onResize() {
      W = window.innerWidth; H = window.innerHeight - 64 - BOTTOM_BAR_H;
      if (!canvas) return;
      canvas.width = W * dpr; canvas.height = H * dpr;
      canvas.style.width = W + "px"; canvas.style.height = H + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      state.cx = W * 0.56; state.cy = H * 0.5;
      state.scale = Math.min(H * 0.0105, W * 0.0066);
      applyPose(state.idx, true);
    }
    window.addEventListener("resize", onResize);

    const onWheel = (e: WheelEvent) => {
      state.wheelAcc += e.deltaY;
      if (Math.abs(state.wheelAcc) > 60) {
        step(state.wheelAcc > 0 ? 1 : -1);
        state.wheelAcc = 0;
      }
    };
    container.addEventListener("wheel", onWheel, { passive: true });

    let touchY: number | null = null;
    const onTouchStart = (e: TouchEvent) => { touchY = e.touches[0].clientY; };
    const onTouchEnd = (e: TouchEvent) => {
      if (touchY == null) return;
      const dy = touchY - e.changedTouches[0].clientY;
      if (Math.abs(dy) > 40) step(dy > 0 ? 1 : -1);
      touchY = null;
    };
    container.addEventListener("touchstart", onTouchStart, { passive: true });
    container.addEventListener("touchend", onTouchEnd, { passive: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown" || e.key === "ArrowRight" || e.key === " ") step(1);
      else if (e.key === "ArrowUp" || e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);

    // 字体就绪后应用第一个招式
    const boot = () => { state.fontReady = true; applyPose(0, false); };
    if (document.fonts && document.fonts.load) {
      Promise.all([
        document.fonts.load("20px 'Ma Shan Zheng'", "武"),
        document.fonts.ready,
      ]).then(boot).catch(boot);
      setTimeout(boot, 2500);
    } else boot();

    const ease = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);

    function loop(t: number) {
      raf = requestAnimationFrame(loop);
      ctx.clearRect(0, 0, W, H);

      // 闲置10秒自动演武
      if (state.fontReady && t - state.lastInteract > 10000 && t > state.lockUntil) {
        state.lastInteract = t;
        step(1);
      }

      // 地面墨影
      const gs = state.scale;
      const g = ctx.createRadialGradient(state.cx, state.cy + 37 * gs, 0, state.cx, state.cy + 37 * gs, 30 * gs);
      g.addColorStop(0, "rgba(33,29,23,0.07)");
      g.addColorStop(1, "rgba(33,29,23,0)");
      ctx.save();
      ctx.translate(state.cx, state.cy + 37 * gs);
      ctx.scale(1, 0.13);
      ctx.translate(-state.cx, -(state.cy + 37 * gs));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(state.cx, state.cy + 37 * gs, 30 * gs, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.textAlign = "center"; ctx.textBaseline = "middle";

      for (const b of state.buckets.values()) {
        ctx.font = b.size + "px 'Ma Shan Zheng', 'SimSun', serif";
        ctx.fillStyle = b.color;
        for (const k of b.idx) {
          const p = particles[k];
          let u = (t - p.t0 - p.delay) / p.dur;
          if (u <= 0) { /* 等待 */ }
          else if (u >= 1) { p.x = p.tx; p.y = p.ty; }
          else {
            const e = ease(u), ie = 1 - e;
            p.x = ie * ie * p.fx + 2 * ie * e * p.cxp + e * e * p.tx;
            p.y = ie * ie * p.fy + 2 * ie * e * p.cyp + e * e * p.ty;
          }
          // 墨息漂浮
          const ax = Math.sin(t * 0.0006 + p.ph) * 0.9;
          const ay = Math.cos(t * 0.0007 + p.ph * 1.3) * 0.9;
          ctx.fillText(p.ch, p.x + ax, p.y + ay);
        }
      }
    }
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      container.removeEventListener("wheel", onWheel);
      container.removeEventListener("touchstart", onTouchStart);
      container.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  function jump(i: number) {
    const s = stateRef.current;
    if (!s || i === s.idx) return;
    const now = performance.now();
    if (now < s.lockUntil) return;
    s.lockUntil = now + 950;
    s.lastInteract = now;
    s.idx = i;
    setCurrent(i);

    const targets = buildTargets(POSES[i].j, s.cx, s.cy, s.scale);
    for (let k = 0; k < N; k++) {
      const p = s.particles[k], t = targets[k];
      p.fx = p.x; p.fy = p.y;
      p.tx = t[0]; p.ty = t[1];
      const mx2 = (p.fx + p.tx) / 2, my2 = (p.fy + p.ty) / 2;
      const dx = p.tx - p.fx, dy = p.ty - p.fy;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const swing = Math.min(d * 0.45, 90) * (Math.random() < 0.5 ? -1 : 1);
      p.cxp = mx2 + (-dy / d) * swing;
      p.cyp = my2 + (dx / d) * swing;
      p.t0 = now;
      p.delay = (k % 70) * 4 + Math.random() * 140;
      p.dur = 850 + Math.random() * 550;
    }
  }

  const pose = POSES[current];

  return (
    <div style={{ background: BG }}>
      <Navbar />
      <div ref={containerRef} style={{ position: "fixed", top: 64, left: 0, right: 0, bottom: 0, background: BG, overflow: "hidden", fontFamily: "'Noto Serif SC', serif", color: INK, overscrollBehavior: "none" }}>
      <link href="https://fonts.googleapis.com/css2?family=Ma+Shan+Zheng&family=Noto+Serif+SC:wght@400;600;900&display=swap" rel="stylesheet" />

      {/* 背景水墨圆 */}
      <div style={{ position: "absolute", left: "56%", top: "50%", width: "min(78vh, 60vw)", height: "min(78vh, 60vw)", transform: "translate(-50%, -50%) rotate(-5deg)", borderRadius: "50%", border: "2px solid rgba(33,29,23,0.1)", pointerEvents: "none" }} />
      <div style={{ position: "absolute", left: "56%", top: "50%", width: "min(84vh, 65vw)", height: "min(84vh, 65vw)", transform: "translate(-50%, -50%)", borderRadius: "50%", border: "12px solid rgba(33,29,23,0.04)", filter: "blur(5px)", pointerEvents: "none" }} />

      {/* 背景水印 */}
      <div className="bg-watermark" style={{ position: "absolute", right: "-2%", bottom: "-8%", fontFamily: "'Ma Shan Zheng', cursive", fontSize: "38vh", color: "rgba(33,29,23,0.03)", lineHeight: 1, pointerEvents: "none", userSelect: "none" }}>武</div>

      <canvas ref={canvasRef} style={{ position: "absolute", inset: 0 }} />

      {/* 顶栏 */}
      <header style={{ position: "absolute", top: 0, left: 0, right: 0, display: "flex", justifyContent: "space-between", alignItems: "center", padding: "32px 48px", pointerEvents: "none" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 34, height: 34, background: RED, color: BG, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Ma Shan Zheng', cursive", fontSize: 20, lineHeight: 1 }}>武</div>
          <div className="header-title" style={{ fontSize: 14, letterSpacing: "0.4em", fontWeight: 600 }}>中国功夫 · 招式谱</div>
        </div>
        <div className="header-right" style={{ fontSize: 12, letterSpacing: "0.35em", color: MUTED }}>字聚成形 · 形随意转</div>
      </header>

      {/* 招式名（左侧竖排） */}
      <div className="pose-sidebar" style={{ position: "absolute", left: 48, top: "50%", transform: "translateY(-50%)", pointerEvents: "none", display: "flex", alignItems: "flex-start", gap: 20 }}>
        {/* 印章 + 竖线 */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
          <div className="pose-seal" style={{ width: 44, height: 44, background: RED, color: BG, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Noto Serif SC', serif", fontWeight: 600, fontSize: 19 }}>
            {NUMS[current]}
          </div>
          <div className="pose-line" style={{ width: 1, height: 70, background: "rgba(33,29,23,0.22)" }} />
        </div>
        {/* 招式名 */}
        <div className="pose-name" style={{ writingMode: "vertical-rl", fontFamily: "'Ma Shan Zheng', cursive", fontWeight: 400, fontSize: "clamp(58px, 11vh, 96px)", lineHeight: 1.08, letterSpacing: "0.08em", color: INK }}>
          {pose.name}
        </div>
        {/* 副标题 */}
        <div className="pose-sub" style={{ writingMode: "vertical-rl", fontSize: 13, letterSpacing: "0.42em", color: MUTED, marginTop: 10 }}>
          {pose.line}
        </div>
      </div>

      {/* 底部导航 — 大写数字 */}
      <div className="bottom-nav" style={{ position: "absolute", bottom: 34, left: "50%", transform: "translateX(-50%)", display: "flex", gap: 22 }}>
        {POSES.map((p, i) => (
          <div key={i} onClick={() => jump(i)} title={p.name}
            style={{ cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 7, padding: "4px 3px", opacity: current === i ? 1 : 0.45, transition: "opacity 0.3s ease" }}>
            <span className="nav-num" style={{ fontSize: 15, letterSpacing: "0.1em", color: current === i ? RED : INK, fontWeight: current === i ? 600 : 400 }}>{NUMS[i]}</span>
            <span className="nav-line" style={{ width: 16, height: 2, background: current === i ? RED : "rgba(33,29,23,0.25)", transition: "background 0.3s ease" }} />
          </div>
        ))}
      </div>

      {/* 左下角计数 */}
      <div className="counter-text" style={{ position: "absolute", left: 48, bottom: 38, fontSize: 12, letterSpacing: "0.35em", color: MUTED, pointerEvents: "none" }}>
        第 <span style={{ color: RED, fontWeight: 600 }}>{NUMS[current]}</span> 式 · 共捌式
      </div>

      {/* 右下角提示 */}
      <div className="hint-text" style={{ position: "absolute", right: 48, bottom: 34, display: "flex", flexDirection: "column", alignItems: "center", gap: 10, pointerEvents: "none" }}>
        <div style={{ writingMode: "vertical-rl", fontSize: 12, letterSpacing: "0.4em", color: MUTED }}>滑 动 换 式</div>
        <div style={{ width: 1, height: 44, background: RED, animation: "hintFloat 2.4s ease-in-out infinite" }} />
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes hintFloat { 0%, 100% { transform: translateY(0); opacity: 0.55; } 50% { transform: translateY(7px); opacity: 1; } }
        @media (max-width: 768px) {
          .pose-sidebar { left: 16px !important; gap: 12px !important; }
          .pose-sidebar .pose-seal { width: 32px !important; height: 32px !important; font-size: 15px !important; }
          .pose-sidebar .pose-line { height: 40px !important; }
          .pose-sidebar .pose-name { font-size: clamp(36px, 8vw, 58px) !important; }
          .pose-sidebar .pose-sub { font-size: 11px !important; letter-spacing: 0.3em !important; margin-top: 6px !important; }
          .bottom-nav { gap: 12px !important; bottom: 20px !important; }
          .bottom-nav .nav-num { font-size: 12px !important; }
          .bottom-nav .nav-line { width: 12px !important; }
          .counter-text { left: 16px !important; bottom: 24px !important; font-size: 10px !important; }
          .hint-text { right: 16px !important; bottom: 20px !important; }
          .header-title { font-size: 11px !important; letter-spacing: 0.2em !important; }
          .header-right { display: none !important; }
          .bg-watermark { font-size: 24vh !important; right: "-8%" !important; bottom: "-12%" !important; }
        }
      `}} />
      </div>
    </div>
  );
}

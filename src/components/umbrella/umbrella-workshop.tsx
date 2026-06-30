"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { UmbrellaPreviewScene, UmbrellaType } from "./umbrella-preview-scene";
import { useAuth } from "@/components/auth-context";

// ══════════════════════════════════════
//  常量
// ══════════════════════════════════════

const UMBRELLA_TYPES: { value: UmbrellaType; label: string; desc: string }[] = [
  { value: "classic", label: "经典圆伞", desc: "传统圆形伞面，弧度优美" },
  { value: "pagoda", label: "宫廷高顶", desc: "高顶伞型，庄重大气" },
  { value: "flat", label: "扁圆浅碟", desc: "扁平伞面，遮阳佳" },
];

const BONE_OPTIONS = [12, 16, 24];

const BASE_COLORS = [
  { name: "本色", c: "#F5EDD8" },
  { name: "柿黄", c: "#F0C060" },
  { name: "朱红", c: "#D45030" },
  { name: "靛青", c: "#3A5A8A" },
  { name: "墨绿", c: "#2A5A3A" },
  { name: "赭石", c: "#A87838" },
  { name: "嫩绿", c: "#D0E8C0" },
  { name: "浅紫", c: "#E0D0E8" },
];

const TEXTURES = [
  { id: "yunlong", icon: "📜", name: "云龙纸", desc: "传统手工纸，纤维感强" },
  { id: "cotton", icon: "🧻", name: "棉纸", desc: "质地柔软，渗色自然" },
  { id: "silk", icon: "🎋", name: "绸纸", desc: "丝绸感，鲜亮通透" },
];

const DRAW_COLORS = [
  "#8B1A10", "#C84010", "#D4920C", "#A87028",
  "#2A6648", "#1A5A8A", "#5A2D8A", "#1A1A1A",
  "#E8D0A0", "#FFFFFF", "#D4607A", "#6A3A2A",
];

const PATTERNS = [
  { id: "plum", icon: "🌸", name: "梅花" },
  { id: "bamboo", icon: "🎋", name: "竹影" },
  { id: "lotus", icon: "🪷", name: "莲花" },
  { id: "wave", icon: "🌊", name: "水波" },
  { id: "cloud", icon: "☁️", name: "祥云" },
  { id: "dragon", icon: "🐉", name: "龙纹" },
];

const STICKERS = ["🌸","🌺","🌼","🍂","🦋","🐉","🪷","🎋","🌿","☁️","⭐","🌙","✨","🏮","🎍","💮"];
const FONTS = ["仿宋", "楷体", "宋体", "隶书"];

const CANVAS_SIZE = 460;
const STEPS = ["选伞型", "底色纸质", "绘制图案", "添加装饰", "3D 预览"];

interface Decoration {
  id: number;
  type: "sticker" | "text";
  content: string;
  x: number;
  y: number;
  font?: string;
}

// ══════════════════════════════════════
//  工具函数
// ══════════════════════════════════════

function hexToRgb(hex: string) {
  const h = hex.replace("#", "");
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

// ══════════════════════════════════════
//  图案绘制函数
// ══════════════════════════════════════

function drawPlumPattern(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  for (let i = 0; i < 12; i++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.random() * r * 0.8;
    const px = cx + Math.cos(angle) * dist;
    const py = cy + Math.sin(angle) * dist;
    const pr = 8 + Math.random() * 14;
    const colors = ["#C84060", "#E86080", "#8B1A30", "#D4607A"];
    ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * Math.PI * 2;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.ellipse(px + Math.cos(pa) * pr * 0.6, py + Math.sin(pa) * pr * 0.6, pr * 0.5, pr * 0.3, pa, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#F0E020";
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(px, py, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawBambooPattern(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.strokeStyle = "#2A6A1A";
  ctx.lineWidth = 3; ctx.globalAlpha = 0.75;
  for (let i = 0; i < 6; i++) {
    const x = cx - r * 0.7 + i * r * 0.28;
    const segH = 28 + Math.random() * 12;
    for (let y = cy - r * 0.8; y < cy + r; y += segH) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + segH * 0.9); ctx.stroke();
      ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x - 3, y + segH * 0.9); ctx.lineTo(x + 3, y + segH * 0.9); ctx.stroke();
      ctx.lineWidth = 3;
    }
  }
  ctx.strokeStyle = "#3A8A2A"; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.6;
  for (let i = 0; i < 20; i++) {
    const lx = cx - r * 0.8 + Math.random() * r * 1.6;
    const ly = cy - r * 0.8 + Math.random() * r * 1.6;
    const la = Math.random() * 0.6 - 0.3;
    ctx.save(); ctx.translate(lx, ly); ctx.rotate(la);
    ctx.beginPath(); ctx.ellipse(0, 0, 18, 6, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawLotusPattern(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  const lColors = ["#E87090", "#F0A0B0", "#D45070", "#F8D0D8"];
  for (let l = 0; l < 5; l++) {
    const la = Math.random() * Math.PI * 2;
    const ld = Math.random() * r * 0.6;
    const lx = cx + Math.cos(la) * ld;
    const ly = cy + Math.sin(la) * ld;
    ctx.fillStyle = lColors[Math.floor(Math.random() * lColors.length)];
    ctx.globalAlpha = 0.75;
    for (let p = 0; p < 6; p++) {
      const pa = (p / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(lx + Math.cos(pa) * 16, ly + Math.sin(pa) * 12, 10, 16, pa, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#F0E060"; ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.arc(lx, ly, 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = "#2A7A50"; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.5;
  for (let i = 0; i < 8; i++) {
    const sx = cx - r * 0.8 + Math.random() * r * 1.6;
    const sy = cy - r * 0.8 + Math.random() * r * 1.6;
    ctx.beginPath(); ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + (Math.random() - 0.5) * 40, sy - 30, sx + (Math.random() - 0.5) * 20, sy - 50);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawWavePattern(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.strokeStyle = "#1A5A8A"; ctx.lineWidth = 2; ctx.globalAlpha = 0.55;
  for (let y = cy - r; y < cy + r; y += 14) {
    ctx.beginPath();
    for (let x = cx - r; x <= cx + r; x += 4) {
      const yy = y + Math.sin((x - cx) * 0.08) * 6;
      x === cx - r ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = "#4A8AAA"; ctx.lineWidth = 1; ctx.globalAlpha = 0.3;
  for (let y = cy - r + 7; y < cy + r; y += 14) {
    ctx.beginPath();
    for (let x = cx - r; x <= cx + r; x += 4) {
      const yy = y + Math.sin((x - cx) * 0.08 + Math.PI) * 4;
      x === cx - r ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawCloudPattern(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.fillStyle = "#FFFFFF"; ctx.globalAlpha = 0.2;
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = Math.random() * r * 0.7;
    const px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d;
    const cr = 12 + Math.random() * 20;
    for (let j = 0; j < 4; j++) {
      ctx.beginPath();
      ctx.arc(px + Math.cos(j * Math.PI / 2) * cr * 0.5, py + Math.sin(j * Math.PI / 2) * cr * 0.3, cr * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = "#D0A840"; ctx.globalAlpha = 0.45;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const d = r * 0.55;
    const px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d;
    ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(px + Math.cos(a + 0.3) * 12, py + Math.sin(a + 0.3) * 12, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawDragonPattern(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.strokeStyle = "#C84010"; ctx.lineWidth = 4; ctx.globalAlpha = 0.65; ctx.lineCap = "round";
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    const angle = t * Math.PI * 4;
    const dist = r * 0.4 * (1 - t * 0.3);
    pts.push({
      x: cx + Math.cos(angle) * dist + Math.sin(angle * 2) * dist * 0.3,
      y: cy + Math.sin(angle) * dist - Math.cos(angle * 2) * dist * 0.2,
    });
  }
  ctx.beginPath();
  pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.stroke();
  ctx.fillStyle = "#E89020"; ctx.globalAlpha = 0.8;
  pts.filter((_, i) => i % 8 === 0).forEach(p => {
    ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
  });
  ctx.globalAlpha = 1;
}

const PATTERN_FUNCS: Record<string, (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) => void> = {
  plum: drawPlumPattern,
  bamboo: drawBambooPattern,
  lotus: drawLotusPattern,
  wave: drawWavePattern,
  cloud: drawCloudPattern,
  dragon: drawDragonPattern,
};

// ══════════════════════════════════════
//  伞形绘制函数
// ══════════════════════════════════════

function drawUmbrellaShape(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number, r: number,
  baseColor: string,
  drawCanvas: HTMLCanvasElement | null,
  bones: number,
  type: UmbrellaType,
  withOil: boolean,
) {
  ctx.save();

  // 伞面剪切路径
  ctx.beginPath();
  if (type === "flat") {
    ctx.ellipse(cx, cy, r, r * 0.55, 0, 0, Math.PI * 2);
  } else if (type === "pagoda") {
    for (let a = 0; a <= Math.PI * 2; a += 0.05) {
      const pr = r * (0.85 + 0.15 * Math.pow(Math.sin(a), 2));
      const vx = cx + Math.cos(a) * pr;
      const vy = cy + Math.sin(a) * pr * 0.65;
      a === 0 ? ctx.moveTo(vx, vy) : ctx.lineTo(vx, vy);
    }
  } else {
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
  }
  ctx.closePath();
  ctx.clip();

  // 底色
  ctx.fillStyle = baseColor;
  ctx.fill();

  // 绘图数据
  if (drawCanvas) {
    ctx.save();
    ctx.globalAlpha = withOil ? 1 : 0.92;
    ctx.drawImage(drawCanvas, cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
  }

  // 桐油光泽
  if (withOil) {
    const g = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.2, 0, cx, cy, r);
    g.addColorStop(0, "rgba(255,220,150,0.18)");
    g.addColorStop(0.5, "rgba(255,200,80,0.06)");
    g.addColorStop(1, "rgba(255,220,150,0.12)");
    ctx.fillStyle = g;
    ctx.fill();
  }

  ctx.restore();

  // 伞骨线
  ctx.save();
  ctx.globalAlpha = 0.3;
  for (let i = 0; i < bones; i++) {
    const angle = (i / bones) * Math.PI * 2;
    let endX: number, endY: number;
    if (type === "flat") {
      endX = cx + Math.cos(angle) * r;
      endY = cy + Math.sin(angle) * r * 0.55;
    } else if (type === "pagoda") {
      const pr = r * (0.85 + 0.15 * Math.pow(Math.sin(angle), 2));
      endX = cx + Math.cos(angle) * pr;
      endY = cy + Math.sin(angle) * pr * 0.65;
    } else {
      endX = cx + Math.cos(angle) * r;
      endY = cy + Math.sin(angle) * r;
    }
    ctx.strokeStyle = "rgba(120,80,20,0.5)";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(endX, endY);
    ctx.stroke();
  }
  ctx.restore();

  // 伞边
  ctx.save();
  ctx.strokeStyle = "rgba(180,130,40,0.4)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (type === "flat") {
    ctx.ellipse(cx, cy, r, r * 0.55, 0, 0, Math.PI * 2);
  } else if (type === "pagoda") {
    for (let a = 0; a <= Math.PI * 2; a += 0.05) {
      const pr = r * (0.85 + 0.15 * Math.pow(Math.sin(a), 2));
      const vx = cx + Math.cos(a) * pr;
      const vy = cy + Math.sin(a) * pr * 0.65;
      a === 0 ? ctx.moveTo(vx, vy) : ctx.lineTo(vx, vy);
    }
  } else {
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // 伞柄
  ctx.save();
  const handleLen = 70;
  const bottomY = type === "flat" ? cy + r * 0.55 : type === "pagoda" ? cy + r * 0.65 : cy + r;
  const grd = ctx.createLinearGradient(cx - 4, bottomY, cx + 4, bottomY + handleLen);
  grd.addColorStop(0, "#6B4A10");
  grd.addColorStop(0.5, "#A87828");
  grd.addColorStop(1, "#6B4A10");
  ctx.fillStyle = grd;
  ctx.beginPath();
  ctx.roundRect(cx - 4, bottomY - 5, 8, handleLen + 5, 3);
  ctx.fill();

  // 伞柄弯钩
  ctx.strokeStyle = "#8B6020";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx - 10, bottomY + handleLen, 10, 0, Math.PI * 0.8);
  ctx.stroke();
  ctx.restore();

  // 顶珠
  ctx.save();
  const topY = type === "flat" ? cy - r * 0.55 : type === "pagoda" ? cy - r * 0.65 : cy - r;
  ctx.fillStyle = "#C8820A";
  ctx.beginPath();
  ctx.arc(cx, topY, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#E8A820";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

/** 绘制伞型路径（仅 trace 路径，不填充也不描边） */
function traceUmbrellaPath(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number, r: number,
  type: UmbrellaType,
) {
  ctx.beginPath();
  if (type === "flat") {
    ctx.ellipse(cx, cy, r, r * 0.55, 0, 0, Math.PI * 2);
  } else if (type === "pagoda") {
    for (let a = 0; a <= Math.PI * 2; a += 0.05) {
      const pr = r * (0.85 + 0.15 * Math.pow(Math.sin(a), 2));
      const vx = cx + Math.cos(a) * pr;
      const vy = cy + Math.sin(a) * pr * 0.65;
      a === 0 ? ctx.moveTo(vx, vy) : ctx.lineTo(vx, vy);
    }
  } else {
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
  }
  ctx.closePath();
}

// ══════════════════════════════════════
//  主组件
// ══════════════════════════════════════

export default function UmbrellaWorkshop() {
  // ── State ──
  const [currentStep, setCurrentStep] = useState(1);
  const [umbType, setUmbType] = useState<UmbrellaType>("classic");
  const [bones, setBones] = useState(12);
  const [baseColor, setBaseColor] = useState("#F5EDD8");
  const [texture, setTexture] = useState("yunlong");
  const [oilApplied, setOilApplied] = useState(false);
  const [drawColor, setDrawColor] = useState("#8B1A10");
  const [brushSize, setBrushSize] = useState(8);
  const [brushAlpha, setBrushAlpha] = useState(85);
  const [tool, setTool] = useState<"brush" | "ink" | "wash" | "eraser">("brush");
  const [decorations, setDecorations] = useState<Decoration[]>([]);
  const [textInput, setTextInput] = useState("");
  const [selectedFont, setSelectedFont] = useState("仿宋");
  const [oiling, setOiling] = useState(false);
  const [paintVersion, setPaintVersion] = useState(0); // 绘画版本号，每次绘画递增以触发3D预览更新
  const [publishing, setPublishing] = useState(false); // 是否正在发布到画廊
  const [publishMsg, setPublishMsg] = useState(""); // 发布结果提示

  // ── 浮动 3D 预览面板拖动状态 ──
  const [previewPos, setPreviewPos] = useState<{ x: number; y: number } | null>(null);
  const [previewDragging, setPreviewDragging] = useState(false);

  // ── 认证 ──
  const { user } = useAuth();

  // ── Refs ──
  const drawCanvasRef = useRef<HTMLCanvasElement>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement>(null);
  const guideCanvasRef = useRef<HTMLCanvasElement>(null);
  const savedDrawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const decorCanvasRef = useRef<HTMLCanvasElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const previewSceneRef = useRef<UmbrellaPreviewScene | null>(null);
  const decorLayerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ id: number; ox: number; oy: number; sx: number; sy: number } | null>(null);
  const decIdRef = useRef(0);
  const isDrawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const undoStackRef = useRef<ImageData[]>([]);
  const drawMoveCountRef = useRef(0); // 绘画移动计数器，用于节流3D预览更新

  // ── Live 3D 预览 Refs ──
  const livePreviewRef = useRef<HTMLDivElement>(null);
  const liveSceneRef = useRef<UmbrellaPreviewScene | null>(null);

  // ── 浮动预览面板拖动 Refs ──
  const previewDragStart = useRef({ x: 0, y: 0, posX: 0, posY: 0 });
  const previewPanelRef = useRef<HTMLDivElement>(null);

  // ── 导航 ──
  const goStep = useCallback((n: number) => {
    // 离开步骤 3 时保存画布快照
    if (currentStep === 3 && n !== 3) {
      const cv = drawCanvasRef.current;
      if (cv) {
        const snap = document.createElement("canvas");
        snap.width = cv.width;
        snap.height = cv.height;
        snap.getContext("2d")!.drawImage(cv, 0, 0);
        savedDrawCanvasRef.current = snap;
      }
    }
    setCurrentStep(n);
  }, [currentStep]);

  // ══════════════════════════════════════
  //  步骤 1 & 2：伞形预览
  // ══════════════════════════════════════

  const drawUmbrellaPreview = useCallback(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawUmbrellaShape(
      ctx, canvas.width / 2, canvas.height * 0.44, canvas.width * 0.38,
      baseColor, null, bones, umbType, false,
    );
  }, [baseColor, bones, umbType]);

  useEffect(() => {
    if (currentStep === 1 || currentStep === 2) {
      setTimeout(() => drawUmbrellaPreview(), 30);
    }
  }, [currentStep, drawUmbrellaPreview]);

  // ══════════════════════════════════════
  //  步骤 3：绘图
  // ══════════════════════════════════════

  const renderBgCanvas = useCallback(() => {
    const bg = bgCanvasRef.current;
    if (!bg) return;
    const ctx = bg.getContext("2d")!;
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    const cx = CANVAS_SIZE / 2;
    const cy = CANVAS_SIZE / 2;
    const r = CANVAS_SIZE * 0.48;

    // 底色：始终绘制圆形，匹配 3D 径向 UV 映射
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = baseColor;
    ctx.fill();
    ctx.restore();

    // 纸质纹理（裁剪到圆形内）
    if (texture === "yunlong") {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.globalAlpha = 0.04;
      for (let i = 0; i < CANVAS_SIZE; i += 3) {
        ctx.strokeStyle = `rgba(100,70,20,${0.3 + Math.random() * 0.3})`;
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(0, i + Math.random() * 2);
        ctx.lineTo(CANVAS_SIZE, i + Math.random() * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 伞骨参考线（圆形均匀分布，匹配 3D 径向 UV）
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.strokeStyle = "rgba(120,80,20,0.8)";
    ctx.lineWidth = 0.8;
    for (let i = 0; i < bones; i++) {
      const angle = (i / bones) * Math.PI * 2;
      const endX = cx + Math.cos(angle) * r;
      const endY = cy + Math.sin(angle) * r;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(endX, endY);
      ctx.stroke();
    }
    ctx.restore();

    // 边圈（圆形）
    ctx.save();
    ctx.strokeStyle = "rgba(180,130,40,0.25)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }, [baseColor, texture, bones, umbType]);

  // 初始化步骤 3 画布
  useEffect(() => {
    if (currentStep !== 3) return;
    renderBgCanvas();

    // 恢复已有绘制
    const drawCv = drawCanvasRef.current;
    if (drawCv) {
      const ctx = drawCv.getContext("2d")!;
      ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      if (savedDrawCanvasRef.current) {
        ctx.drawImage(savedDrawCanvasRef.current, 0, 0);
      }
    }
  }, [currentStep, renderBgCanvas]);

  // 画布坐标转换
  const getCanvasPos = (e: { clientX: number; clientY: number }) => {
    const cv = drawCanvasRef.current;
    if (!cv) return { x: 0, y: 0 };
    const rect = cv.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (CANVAS_SIZE / rect.width),
      y: (e.clientY - rect.top) * (CANVAS_SIZE / rect.height),
    };
  };

  const inDrawArea = (x: number, y: number) => {
    // 始终使用圆形检测，匹配 3D 径向 UV 映射
    const cx = CANVAS_SIZE / 2;
    const cy = CANVAS_SIZE / 2;
    const r = CANVAS_SIZE * 0.48;
    const dx = x - cx;
    const dy = y - cy;
    return Math.sqrt(dx * dx + dy * dy) <= r;
  };

  const applyStroke = (x1: number, y1: number, x2: number, y2: number) => {
    const ctx = drawCanvasRef.current?.getContext("2d");
    if (!ctx) return;

    if (tool === "eraser") {
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      ctx.strokeStyle = "rgba(0,0,0,1)";
      ctx.lineWidth = brushSize * 2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
      return;
    }

    ctx.save();
    const rgb = hexToRgb(drawColor);
    let alpha = brushAlpha / 100;
    let size = brushSize;

    if (tool === "wash") { alpha *= 0.3; size *= 2.5; }
    if (tool === "ink") { alpha = Math.min(1, alpha * 1.2); size *= 0.7; }

    ctx.globalAlpha = alpha;
    ctx.strokeStyle = `rgb(${rgb.r},${rgb.g},${rgb.b})`;
    ctx.lineWidth = size;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (tool === "wash") {
      for (let i = 0; i < 3; i++) {
        const ox = (Math.random() - 0.5) * size;
        const oy = (Math.random() - 0.5) * size;
        ctx.globalAlpha = alpha * 0.4;
        ctx.beginPath();
        ctx.moveTo(x1 + ox, y1 + oy);
        ctx.lineTo(x2 + ox, y2 + oy);
        ctx.stroke();
      }
    }

    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  };

  const saveUndoSnap = () => {
    const ctx = drawCanvasRef.current?.getContext("2d");
    if (!ctx) return;
    if (undoStackRef.current.length > 20) undoStackRef.current.shift();
    undoStackRef.current.push(ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE));
  };

  const undoDraw = () => {
    const ctx = drawCanvasRef.current?.getContext("2d");
    if (!ctx || undoStackRef.current.length === 0) return;
    ctx.putImageData(undoStackRef.current.pop()!, 0, 0);
    setPaintVersion(v => v + 1); // 触发3D预览更新
  };

  const clearDraw = () => {
    const ctx = drawCanvasRef.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    undoStackRef.current = [];
    setPaintVersion(v => v + 1); // 触发3D预览更新
  };

  const stampPattern = (type: string) => {
    const ctx = drawCanvasRef.current?.getContext("2d");
    if (!ctx) return;
    saveUndoSnap();
    const cx = CANVAS_SIZE / 2, cy = CANVAS_SIZE / 2, r = CANVAS_SIZE * 0.46;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    const fn = PATTERN_FUNCS[type];
    if (fn) fn(ctx, cx, cy, r);
    ctx.restore();
    setPaintVersion(v => v + 1); // 触发3D预览更新
  };

  // 鼠标事件
  const onDrawDown = (e: React.MouseEvent) => {
    e.preventDefault();
    isDrawingRef.current = true;
    saveUndoSnap();
    const p = getCanvasPos(e);
    if (!inDrawArea(p.x, p.y)) return;
    lastPtRef.current = p;
    applyStroke(p.x, p.y, p.x, p.y);
  };

  const onDrawUp = () => {
    isDrawingRef.current = false;
    lastPtRef.current = null;
    // 递增版本号触发 3D 预览更新
    setPaintVersion(v => v + 1);
  };

  const onDrawMove = (e: React.MouseEvent) => {
    if (!isDrawingRef.current) return;
    const p = getCanvasPos(e);
    if (!lastPtRef.current) { lastPtRef.current = p; return; }
    if (!inDrawArea(p.x, p.y)) return;
    applyStroke(lastPtRef.current.x, lastPtRef.current.y, p.x, p.y);
    lastPtRef.current = p;
    // 绘画中也实时更新 3D 预览（节流：每 3 次移动更新一次）
    drawMoveCountRef.current++;
    if (drawMoveCountRef.current % 3 === 0) {
      setPaintVersion(v => v + 1);
    }
  };

  // ══════════════════════════════════════
  //  步骤 4：装饰
  // ══════════════════════════════════════

  const renderDecorCanvas = useCallback(() => {
    const cv = decorCanvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext("2d")!;
    ctx.clearRect(0, 0, cv.width, cv.height);
    drawUmbrellaShape(
      ctx, cv.width / 2, cv.height * 0.44, cv.width * 0.42,
      baseColor, savedDrawCanvasRef.current, bones, umbType, oilApplied,
    );
  }, [baseColor, bones, umbType, oilApplied]);

  useEffect(() => {
    if (currentStep === 4) {
      setTimeout(() => renderDecorCanvas(), 30);
    }
  }, [currentStep, renderDecorCanvas]);

  const addSticker = (emoji: string) => {
    const id = ++decIdRef.current;
    setDecorations(prev => [...prev, {
      id, type: "sticker", content: emoji,
      x: 80 + Math.random() * 200,
      y: 60 + Math.random() * 200,
    }]);
  };

  const addText = () => {
    if (!textInput.trim()) return;
    const id = ++decIdRef.current;
    setDecorations(prev => [...prev, {
      id, type: "text", content: textInput.trim(),
      x: 140 + Math.random() * 80,
      y: 50 + Math.random() * 100,
      font: selectedFont,
    }]);
    setTextInput("");
  };

  const removeDecor = (id: number) => {
    setDecorations(prev => prev.filter(d => d.id !== id));
  };

  const onDecorDown = (e: React.MouseEvent, dec: Decoration) => {
    e.preventDefault();
    dragRef.current = {
      id: dec.id,
      ox: dec.x, oy: dec.y,
      sx: e.clientX, sy: e.clientY,
    };
  };

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const dx = e.clientX - d.sx;
      const dy = e.clientY - d.sy;
      setDecorations(prev => prev.map(dec =>
        dec.id === d.id ? { ...dec, x: d.ox + dx, y: d.oy + dy } : dec,
      ));
    };
    const onUp = () => { dragRef.current = null; };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
    return () => {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
    };
  }, []);

  const applyOil = () => {
    setOiling(true);
    setTimeout(() => {
      setOilApplied(true);
      setOiling(false);
      setTimeout(() => renderDecorCanvas(), 50);
    }, 1500);
  };

  // ══════════════════════════════════════
  //  Live 3D 实时预览（步骤 1-4 浮动面板）
  // ══════════════════════════════════════

  // 初始化 live 3D 场景（仅一次）
  useEffect(() => {
    const container = livePreviewRef.current;
    if (!container) return;

    const scene = new UmbrellaPreviewScene(container);
    liveSceneRef.current = scene;

    // 创建初始纯色 canvas 作为纹理
    const initialCanvas = document.createElement("canvas");
    initialCanvas.width = CANVAS_SIZE;
    initialCanvas.height = CANVAS_SIZE;
    const ictx = initialCanvas.getContext("2d")!;
    ictx.fillStyle = baseColor;
    ictx.beginPath();
    ictx.arc(CANVAS_SIZE / 2, CANVAS_SIZE / 2, CANVAS_SIZE * 0.48, 0, Math.PI * 2);
    ictx.fill();

    scene.setUmbrellaType(umbType);
    scene.setBones(bones);
    scene.setOilApplied(oilApplied);
    scene.setBaseColor(baseColor);
    scene.setUmbrellaTexture(initialCanvas);

    return () => {
      scene.dispose();
      liveSceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 更新 live 场景（umbType/bones/baseColor/oilApplied/currentStep/paintVersion 变化时）
  useEffect(() => {
    const scene = liveSceneRef.current;
    if (!scene) return;
    // 步骤 5 时隐藏浮动面板，无需更新
    if (currentStep === 5) return;

    scene.setUmbrellaType(umbType);
    scene.setBones(bones);
    scene.setOilApplied(oilApplied);
    scene.setBaseColor(baseColor);

    // 创建合成 canvas（底色 + 绘画内容）
    const composite = document.createElement("canvas");
    composite.width = CANVAS_SIZE;
    composite.height = CANVAS_SIZE;
    const cctx = composite.getContext("2d")!;
    cctx.fillStyle = baseColor;
    cctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    // 步骤 3 时用实时画布，其他步骤用保存的快照
    const drawSource = currentStep === 3 ? drawCanvasRef.current : savedDrawCanvasRef.current;
    if (drawSource) {
      // 多次绘制以增强图案不透明度（drawCanvas 中 alpha 值较低）
      cctx.drawImage(drawSource, 0, 0);
      cctx.drawImage(drawSource, 0, 0);
      cctx.drawImage(drawSource, 0, 0);
    }
    scene.setUmbrellaTexture(composite);
  }, [umbType, bones, baseColor, oilApplied, currentStep, paintVersion]);

  // ══════════════════════════════════════
  //  浮动预览面板拖动处理
  // ══════════════════════════════════════

  const handlePreviewMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    // 从 DOM 元素捕获当前实际位置，避免从 right/bottom 切换到 left/top 时跳动
    const panel = previewPanelRef.current;
    let posX = 0;
    let posY = 0;
    if (panel) {
      const rect = panel.getBoundingClientRect();
      posX = rect.left;
      posY = rect.top;
    } else if (previewPos) {
      posX = previewPos.x;
      posY = previewPos.y;
    }
    setPreviewPos({ x: posX, y: posY });
    setPreviewDragging(true);
    previewDragStart.current = { x: e.clientX, y: e.clientY, posX, posY };
  }, [previewPos]);

  useEffect(() => {
    if (!previewDragging) return;
    const handleMove = (e: MouseEvent) => {
      const dx = e.clientX - previewDragStart.current.x;
      const dy = e.clientY - previewDragStart.current.y;
      let newX = previewDragStart.current.posX + dx;
      let newY = previewDragStart.current.posY + dy;
      // 限制在视口范围内（面板尺寸 200x200）
      newX = Math.max(0, Math.min(newX, window.innerWidth - 200));
      newY = Math.max(0, Math.min(newY, window.innerHeight - 200));
      setPreviewPos({ x: newX, y: newY });
    };
    const handleUp = () => setPreviewDragging(false);
    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
    };
  }, [previewDragging]);

  // ══════════════════════════════════════
  //  步骤 5：3D 预览
  // ══════════════════════════════════════

  useEffect(() => {
    if (currentStep !== 5) return;
    const container = previewContainerRef.current;
    if (!container) return;

    // 创建合成画布（底色 + 绘画）
    const composite = document.createElement("canvas");
    composite.width = CANVAS_SIZE;
    composite.height = CANVAS_SIZE;
    const cctx = composite.getContext("2d")!;
    cctx.fillStyle = baseColor;
    cctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    if (savedDrawCanvasRef.current) {
      cctx.drawImage(savedDrawCanvasRef.current, 0, 0);
      cctx.drawImage(savedDrawCanvasRef.current, 0, 0);
      cctx.drawImage(savedDrawCanvasRef.current, 0, 0);
    }

    // 将装饰（贴纸/题字）烘焙进纹理
    // 装饰坐标来自步骤4的 380x420 预览空间，需映射到 460x460 纹理空间
    // 预览伞面：中心 (190, 184.8)，半径 159.6 (380*0.42)
    // 纹理伞面：中心 (230, 230)，半径 220.8 (460*0.48)
    const DECOR_CX = 190;
    const DECOR_CY = 420 * 0.44; // 184.8
    const DECOR_R = 380 * 0.42;  // 159.6
    const TEXTURE_R = CANVAS_SIZE * 0.48; // 220.8
    const DECOR_SCALE = TEXTURE_R / DECOR_R; // ~1.3835
    decorations.forEach((dec) => {
      // 将装饰坐标从预览空间映射到纹理空间
      const tx = CANVAS_SIZE / 2 + (dec.x - DECOR_CX) * DECOR_SCALE;
      const ty = CANVAS_SIZE / 2 + (dec.y - DECOR_CY) * DECOR_SCALE;

      cctx.save();
      if (dec.type === "sticker") {
        // 增大字体到 36px，确保在 3D 纹理映射后仍清晰可见
        cctx.font = "36px sans-serif";
        cctx.textAlign = "center";
        cctx.textBaseline = "middle";
        cctx.fillText(dec.content, tx, ty);
      } else if (dec.type === "text") {
        // 增大字体到 24px，确保在 3D 纹理映射后仍清晰可见
        cctx.font = `600 24px '${dec.font || "Noto Serif SC"}', serif`;
        cctx.fillStyle = "#1a1a1a";
        cctx.textAlign = "center";
        cctx.textBaseline = "middle";
        cctx.shadowColor = "rgba(255,255,255,0.5)";
        cctx.shadowOffsetY = 1;
        cctx.shadowBlur = 2;
        cctx.fillText(dec.content, tx, ty);
      }
      cctx.restore();
    });

    const scene = new UmbrellaPreviewScene(container);
    scene.setUmbrellaType(umbType);
    scene.setBones(bones);
    scene.setOilApplied(oilApplied);
    scene.setBaseColor(baseColor);
    scene.setUmbrellaTexture(composite);
    previewSceneRef.current = scene;

    return () => {
      scene.dispose();
      previewSceneRef.current = null;
    };
  }, [currentStep, baseColor, umbType, bones, oilApplied, decorations]);

  const downloadFlatImage = () => {
    const canvas = document.createElement("canvas");
    canvas.width = CANVAS_SIZE;
    canvas.height = CANVAS_SIZE;
    const ctx = canvas.getContext("2d")!;
    // 底色圆
    ctx.fillStyle = baseColor;
    ctx.beginPath();
    ctx.arc(CANVAS_SIZE / 2, CANVAS_SIZE / 2, CANVAS_SIZE * 0.48, 0, Math.PI * 2);
    ctx.fill();
    // 绘画内容
    if (savedDrawCanvasRef.current) {
      ctx.drawImage(savedDrawCanvasRef.current, 0, 0);
    }
    const link = document.createElement("a");
    link.download = `umbrella-flat-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const downloadShareImage = () => {
    const W = 600, H = 800;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d")!;

    // 背景：渐变 + 文化纹理
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, "#FAF6EE");
    bgGrad.addColorStop(0.5, "#F5EDDA");
    bgGrad.addColorStop(1, "#F0E6D0");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 装饰性边角纹样（回纹）
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.strokeStyle = "#C07B1A";
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      ctx.strokeRect(20 + i * 8, 20 + i * 8, 40 - i * 8, 40 - i * 8);
    }
    for (let i = 0; i < 4; i++) {
      ctx.strokeRect(540 - i * 8, 740 - i * 8, 40 - i * 8, 40 - i * 8);
    }
    ctx.restore();

    // 双层边框
    ctx.strokeStyle = "#C07B1A";
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, W - 3, H - 3);
    ctx.strokeStyle = "rgba(192,123,26,0.3)";
    ctx.lineWidth = 1;
    ctx.strokeRect(12, 12, W - 24, H - 24);

    // 标题
    ctx.fillStyle = "#18120E";
    ctx.font = "bold 36px 'Noto Serif SC', serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("我的油纸伞", W / 2, 60);

    // 副标题
    ctx.fillStyle = "#8B7E6A";
    ctx.font = "16px 'Noto Sans SC', sans-serif";
    ctx.fillText("纸伞丹青 · 烟雨江南", W / 2, 95);

    // 中间圆形裁剪画作（400x400），居中在 (300, 350)
    const artSize = 400;
    const artCx = 300, artCy = 350;
    ctx.save();
    ctx.shadowColor = "rgba(24,18,14,0.15)";
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 8;
    ctx.beginPath();
    ctx.arc(artCx, artCy, artSize / 2, 0, Math.PI * 2);
    ctx.clip();
    // 底色
    ctx.fillStyle = baseColor;
    ctx.fillRect(artCx - artSize / 2, artCy - artSize / 2, artSize, artSize);
    // 绘画
    if (savedDrawCanvasRef.current) {
      ctx.drawImage(savedDrawCanvasRef.current, artCx - artSize / 2, artCy - artSize / 2, artSize, artSize);
    }
    ctx.restore();

    // 圆形边框
    ctx.strokeStyle = "rgba(192,123,26,0.3)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(artCx, artCy, artSize / 2, 0, Math.PI * 2);
    ctx.stroke();

    // 信息卡片背景
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.beginPath();
    ctx.roundRect(100, 590, 400, 120, 12);
    ctx.fill();
    ctx.strokeStyle = "rgba(192,123,26,0.2)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    // 下方信息文字：伞型·骨数、底色名称
    const umbLabel = UMBRELLA_TYPES.find(t => t.value === umbType)?.label ?? "";
    const baseColorName = BASE_COLORS.find(c => c.c === baseColor)?.name ?? "";
    ctx.fillStyle = "#3D352E";
    ctx.font = "bold 18px 'Noto Sans SC', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${umbLabel} · ${bones} 骨`, W / 2, 620);
    ctx.fillStyle = "#7A6E64";
    ctx.font = "15px 'Noto Sans SC', sans-serif";
    ctx.fillText(`${baseColorName}  ·  装饰 ${decorations.length} 个`, W / 2, 648);
    ctx.fillText(oilApplied ? "已上桐油" : "未上桐油", W / 2, 678);

    // 底部品牌区域
    ctx.fillStyle = "#C07B1A";
    ctx.font = "bold 16px 'Noto Serif SC', serif";
    ctx.textAlign = "center";
    ctx.fillText("寻迹", W / 2, 750);
    ctx.fillStyle = "#8B7E6A";
    ctx.font = "13px 'Noto Sans SC', sans-serif";
    ctx.fillText("非遗文化地图互动平台", W / 2, 773);
    ctx.fillStyle = "rgba(192,123,26,0.5)";
    ctx.font = "11px 'Noto Sans SC', sans-serif";
    ctx.fillText(" Heritage Trail · 非遗数字工坊", W / 2, 768);

    const link = document.createElement("a");
    link.download = `umbrella-share-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const download3DImage = () => {
    previewSceneRef.current?.download3DImage();
  };

  /**
   * 发布作品到社区
   * 流程：检查登录 → 输入标题 → 获取 3D 画布截图 → 上传到 /api/community/posts
   */
  const publishToGallery = async () => {
    // 检查登录状态
    if (!user) {
      setPublishMsg("请先登录后再发布作品");
      setTimeout(() => setPublishMsg(""), 3000);
      return;
    }

    // 获取 3D 预览画布
    const scene = previewSceneRef.current;
    if (!scene) {
      setPublishMsg("作品尚未生成，请先完成制作");
      setTimeout(() => setPublishMsg(""), 3000);
      return;
    }

    // 弹出标题输入对话框
    const title = window.prompt("请输入作品标题（最多 50 字）", "我的油纸伞");
    if (!title || !title.trim()) return;

    setPublishing(true);
    setPublishMsg("");
    try {
      // 获取 3D 画布并转为 Data URL
      const canvas = scene.get3DCanvas();
      const imageDataUrl = canvas.toDataURL("image/png");

      // 发布到社区"作品"分类
      const res = await fetch("/api/community/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          category: "作品",
          content: `这是我在油纸伞工坊制作的油纸伞作品。\n\n作品采用传统油纸伞工艺，伞面图案精心绘制。点击下方图片可查看大图，也可下载保存。`,
          work_image_url: imageDataUrl,
          work_type: "umbrella",
          work_data: JSON.stringify({
            umbrellaType: umbType,
            boneCount: bones,
            baseColor: baseColor,
            oilApplied: oilApplied,
            texture: texture,
            decorations: decorations,
            paintVersion: paintVersion,
          }),
          // 画布纹理独立存储，避免超过 work_data 的 100KB 限制
          work_texture_url: (currentStep === 3 ? drawCanvasRef.current : savedDrawCanvasRef.current)?.toDataURL("image/png") ?? null,
        }),
      });
      const payload = await res.json();

      if (payload?.code === 200) {
        setPublishMsg("作品已成功发布到社区！");
      } else {
        setPublishMsg(payload?.error?.message || "发布失败，请稍后重试");
      }
    } catch {
      setPublishMsg("网络错误，发布失败");
    } finally {
      setPublishing(false);
      setTimeout(() => setPublishMsg(""), 4000);
    }
  };

  const restart = () => {
    setUmbType("classic");
    setBones(12);
    setBaseColor("#F5EDD8");
    setTexture("yunlong");
    setOilApplied(false);
    setDrawColor("#8B1A10");
    setBrushSize(8);
    setBrushAlpha(85);
    setTool("brush");
    setDecorations([]);
    savedDrawCanvasRef.current = null;
    undoStackRef.current = [];
    goStep(1);
  };

  // ══════════════════════════════════════
  //  渲染
  // ══════════════════════════════════════

  // ── 步骤3画布形状：始终为圆形，匹配 3D SphereGeometry 径向 UV 映射 ──
  // 3D 模型的穹顶形状由 domeRatio 决定，但 UV 纹理映射始终为圆形（圆心 0.5,0.5，半径 0.48）
  // 因此 2D 画布必须为圆形，确保绘画内容完整映射到 3D 伞面
  const drawCanvasBorderRadius: React.CSSProperties["borderRadius"] = "50%";

  return (
    <div className="min-h-screen bg-[#F9F5EF] text-[#18120E]">
      {/* 顶部导航 */}
      <header className="sticky top-0 z-30 border-b border-[rgba(24,18,14,0.08)] bg-[#F9F5EF]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
          <div className="flex items-center gap-2">
            <span className="text-xl">☂️</span>
            <span className="font-serif text-lg font-bold">油纸伞工坊</span>
          </div>
          <div className="flex items-center gap-1">
            {STEPS.map((label, i) => (
              <div key={i} className="flex items-center">
                <div className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-medium transition-colors ${
                  currentStep === i + 1
                    ? "bg-[#C07B1A] text-white"
                    : currentStep > i + 1
                      ? "bg-[rgba(192,123,26,0.2)] text-[#C07B1A]"
                      : "bg-[rgba(24,18,14,0.06)] text-[#8B7E6A]"
                }`}>
                  {i + 1}
                </div>
                {i < STEPS.length - 1 && (
                  <div className={`h-px w-6 ${currentStep > i + 1 ? "bg-[rgba(192,123,26,0.3)]" : "bg-[rgba(24,18,14,0.08)]"}`} />
                )}
              </div>
            ))}
          </div>
        </div>
      </header>

      {/* 步骤内容 */}
      <main className="pb-24">
        {/* ── Step 1: 选伞型 ── */}
        {currentStep === 1 && (
          <div className="mx-auto flex max-w-5xl gap-8 p-8">
            <div className="flex-1">
              <div className="mb-2 text-xs tracking-widest text-[#C07B1A]">第一步</div>
              <h2 className="mb-1 font-serif text-2xl font-bold">选择伞型</h2>
              <p className="mb-6 text-sm text-[#8B7E6A]">挑选你喜爱的伞面形状与伞骨数量</p>
              <div className="mb-8 grid grid-cols-3 gap-4">
                {UMBRELLA_TYPES.map(t => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => setUmbType(t.value)}
                    className={`rounded-lg border p-5 text-left transition-colors ${
                      umbType === t.value
                        ? "border-[rgba(192,123,26,0.42)] bg-[rgba(192,123,26,0.08)]"
                        : "border-[rgba(24,18,14,0.12)] hover:border-[rgba(192,123,26,0.3)]"
                    }`}
                  >
                    <div className="mb-1 font-serif text-lg font-semibold">{t.label}</div>
                    <div className="text-xs text-[#8B7E6A]">{t.desc}</div>
                  </button>
                ))}
              </div>
              <div className="mb-2 text-sm font-medium text-[#C07B1A]">伞骨数量</div>
              <div className="grid grid-cols-3 gap-4">
                {BONE_OPTIONS.map(n => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setBones(n)}
                    className={`rounded-lg border p-4 text-center transition-colors ${
                      bones === n
                        ? "border-[rgba(192,123,26,0.42)] bg-[rgba(192,123,26,0.08)]"
                        : "border-[rgba(24,18,14,0.12)] hover:border-[rgba(192,123,26,0.3)]"
                    }`}
                  >
                    <div className="font-serif text-lg font-semibold">{n} 骨</div>
                  </button>
                ))}
              </div>
            </div>
            <div className="flex w-80 flex-col items-center justify-center">
              <div className="mb-3 text-xs tracking-widest text-[#C07B1A]">预览</div>
              <canvas
                ref={previewCanvasRef}
                width={300}
                height={360}
                className="rounded-lg"
                style={{ filter: "drop-shadow(0 8px 24px rgba(0,0,0,0.08))" }}
              />
              <div className="mt-3 text-center text-xs text-[#8B7E6A]">
                {UMBRELLA_TYPES.find(t => t.value === umbType)?.label} · {bones} 骨
              </div>
            </div>
          </div>
        )}

        {/* ── Step 2: 底色纸质 ── */}
        {currentStep === 2 && (
          <div className="mx-auto flex max-w-5xl gap-8 p-8">
            <div className="flex-1">
              <div className="mb-2 text-xs tracking-widest text-[#C07B1A]">第二步</div>
              <h2 className="mb-1 font-serif text-2xl font-bold">底色纸质</h2>
              <p className="mb-6 text-sm text-[#8B7E6A]">选择伞面底色与纸张纹理</p>
              <div className="mb-2 text-sm font-medium text-[#C07B1A]">底色</div>
              <div className="mb-6 grid grid-cols-4 gap-3">
                {BASE_COLORS.map(c => (
                  <button
                    key={c.c}
                    type="button"
                    onClick={() => setBaseColor(c.c)}
                    className={`flex flex-col items-center gap-1 rounded-lg border p-2 transition-colors ${
                      baseColor === c.c
                        ? "border-[rgba(192,123,26,0.42)] bg-[rgba(192,123,26,0.08)]"
                        : "border-[rgba(24,18,14,0.12)] hover:border-[rgba(192,123,26,0.3)]"
                    }`}
                  >
                    <span className="h-8 w-8 rounded-full border border-[rgba(24,18,14,0.12)]" style={{ backgroundColor: c.c }} />
                    <span className="text-xs text-[#8B7E6A]">{c.name}</span>
                  </button>
                ))}
              </div>
              <div className="mb-2 text-sm font-medium text-[#C07B1A]">纸质</div>
              <div className="grid grid-cols-3 gap-4">
                {TEXTURES.map(t => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTexture(t.id)}
                    className={`rounded-lg border p-4 text-left transition-colors ${
                      texture === t.id
                        ? "border-[rgba(192,123,26,0.42)] bg-[rgba(192,123,26,0.08)]"
                        : "border-[rgba(24,18,14,0.12)] hover:border-[rgba(192,123,26,0.3)]"
                    }`}
                  >
                    <div className="mb-1 font-serif text-base font-semibold">{t.icon} {t.name}</div>
                    <div className="text-xs text-[#8B7E6A]">{t.desc}</div>
                  </button>
                ))}
              </div>
            </div>
            <div className="flex w-80 flex-col items-center justify-center">
              <div className="mb-3 text-xs tracking-widest text-[#C07B1A]">预览</div>
              <canvas
                ref={previewCanvasRef}
                width={300}
                height={360}
                className="rounded-lg"
                style={{ filter: "drop-shadow(0 8px 24px rgba(0,0,0,0.08))" }}
              />
              <div className="mt-3 text-center text-xs text-[#8B7E6A]">
                {BASE_COLORS.find(c => c.c === baseColor)?.name} · {TEXTURES.find(t => t.id === texture)?.name}
              </div>
            </div>
          </div>
        )}

        {/* ── Step 3: 绘制图案 ── */}
        {currentStep === 3 && (
          <div className="mx-auto max-w-5xl p-8">
            <div className="mb-2 text-xs tracking-widest text-[#C07B1A]">第三步</div>
            <h2 className="mb-1 font-serif text-2xl font-bold">绘制图案</h2>
            <p className="mb-6 text-sm text-[#8B7E6A]">在伞面上自由绘制，或使用预设图案一键铺满</p>

            <div className="flex gap-6">
              {/* 左侧工具栏 */}
              <div className="w-64 space-y-4">
                {/* 工具 */}
                <div>
                  <div className="mb-2 text-sm font-medium text-[#C07B1A]">工具</div>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { id: "brush", icon: "🖌", label: "画笔" },
                      { id: "ink", icon: "墨", label: "浓墨" },
                      { id: "wash", icon: "晕", label: "晕染" },
                      { id: "eraser", icon: "🧹", label: "橡皮" },
                    ].map(t => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTool(t.id as typeof tool)}
                        className={`flex flex-col items-center gap-1 rounded-lg border py-2 text-xs transition-colors ${
                          tool === t.id
                            ? "border-[rgba(192,123,26,0.42)] bg-[rgba(192,123,26,0.08)] text-[#C07B1A]"
                            : "border-[rgba(24,18,14,0.12)] text-[#8B7E6A] hover:border-[rgba(192,123,26,0.3)]"
                        }`}
                      >
                        <span className="text-lg">{t.icon}</span>
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 颜色 */}
                <div>
                  <div className="mb-2 text-sm font-medium text-[#C07B1A]">颜色</div>
                  <div className="grid grid-cols-6 gap-2">
                    {DRAW_COLORS.map(c => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setDrawColor(c)}
                        className={`h-8 w-8 rounded-full border-2 transition ${
                          drawColor === c
                            ? "border-[#C07B1A] scale-110"
                            : "border-[rgba(24,18,14,0.12)]"
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>

                {/* 笔刷参数 */}
                <div>
                  <div className="mb-2 text-sm font-medium text-[#C07B1A]">笔刷大小</div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range" min={2} max={30} value={brushSize}
                      onChange={e => setBrushSize(parseInt(e.target.value))}
                      className="flex-1 accent-[#C07B1A]"
                    />
                    <span className="w-8 text-right text-xs text-[#8B7E6A]">{brushSize}</span>
                  </div>
                  <div className="mb-2 mt-3 text-sm font-medium text-[#C07B1A]">不透明度</div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range" min={10} max={100} value={brushAlpha}
                      onChange={e => setBrushAlpha(parseInt(e.target.value))}
                      className="flex-1 accent-[#C07B1A]"
                    />
                    <span className="w-8 text-right text-xs text-[#8B7E6A]">{brushAlpha}%</span>
                  </div>
                </div>

                {/* 预设图案 */}
                <div>
                  <div className="mb-2 text-sm font-medium text-[#C07B1A]">预设图案</div>
                  <div className="grid grid-cols-3 gap-2">
                    {PATTERNS.map(p => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => stampPattern(p.id)}
                        className="flex flex-col items-center gap-1 rounded-lg border border-[rgba(24,18,14,0.12)] py-2 text-xs text-[#8B7E6A] transition hover:border-[rgba(192,123,26,0.3)] hover:bg-[rgba(192,123,26,0.05)]"
                      >
                        <span className="text-lg">{p.icon}</span>
                        {p.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 操作 */}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={undoDraw}
                    className="flex-1 rounded-lg border border-[rgba(24,18,14,0.12)] py-2 text-xs text-[#8B7E6A] transition hover:bg-[rgba(24,18,14,0.04)]"
                  >
                    ↶ 撤销
                  </button>
                  <button
                    type="button"
                    onClick={clearDraw}
                    className="flex-1 rounded-lg border border-[rgba(24,18,14,0.12)] py-2 text-xs text-[#8B7E6A] transition hover:bg-[rgba(24,18,14,0.04)]"
                  >
                    清空
                  </button>
                </div>
              </div>

              {/* 画布区域 */}
              <div className="flex flex-1 items-center justify-center">
                <div
                  className="relative"
                  style={{ width: CANVAS_SIZE, height: CANVAS_SIZE }}
                >
                  <canvas
                    ref={bgCanvasRef}
                    width={CANVAS_SIZE}
                    height={CANVAS_SIZE}
                    className="absolute inset-0"
                    style={{ filter: "drop-shadow(0 8px 32px rgba(0,0,0,0.12))", borderRadius: drawCanvasBorderRadius }}
                  />
                  <canvas
                    ref={drawCanvasRef}
                    width={CANVAS_SIZE}
                    height={CANVAS_SIZE}
                    className="absolute inset-0 cursor-crosshair"
                    style={{ borderRadius: drawCanvasBorderRadius }}
                    onMouseDown={onDrawDown}
                    onMouseMove={onDrawMove}
                    onMouseUp={onDrawUp}
                    onMouseLeave={onDrawUp}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Step 4: 添加装饰 ── */}
        {currentStep === 4 && (
          <div className="mx-auto max-w-5xl p-8">
            <div className="mb-2 text-xs tracking-widest text-[#C07B1A]">第四步</div>
            <h2 className="mb-1 font-serif text-2xl font-bold">添加装饰</h2>
            <p className="mb-6 text-sm text-[#8B7E6A]">贴上吉祥图案，题写诗句，最后刷上桐油</p>

            <div className="flex gap-6">
              {/* 左侧工具栏 */}
              <div className="w-64 space-y-4">
                {/* 贴纸 */}
                <div>
                  <div className="mb-2 text-sm font-medium text-[#C07B1A]">吉祥贴纸</div>
                  <div className="grid grid-cols-6 gap-2">
                    {STICKERS.map(s => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => addSticker(s)}
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-[rgba(24,18,14,0.12)] text-lg transition hover:border-[rgba(192,123,26,0.3)] hover:bg-[rgba(192,123,26,0.05)]"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 题字 */}
                <div>
                  <div className="mb-2 text-sm font-medium text-[#C07B1A]">题字</div>
                  <input
                    type="text"
                    value={textInput}
                    onChange={e => setTextInput(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && addText()}
                    placeholder="题写诗句或祝语"
                    maxLength={6}
                    className="mb-2 w-full rounded-lg border border-[rgba(24,18,14,0.12)] bg-white/70 px-3 py-2 text-sm outline-none focus:border-[rgba(192,123,26,0.4)]"
                  />
                  <div className="mb-2 flex gap-1">
                    {FONTS.map(f => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setSelectedFont(f)}
                        className={`rounded border px-2 py-1 text-xs transition ${
                          selectedFont === f
                            ? "border-[rgba(192,123,26,0.42)] bg-[rgba(192,123,26,0.08)] text-[#C07B1A]"
                            : "border-[rgba(24,18,14,0.12)] text-[#8B7E6A]"
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={addText}
                    className="w-full rounded-lg border border-[rgba(200,130,10,0.25)] py-2 text-xs text-[#C07B1A] transition hover:bg-[rgba(200,130,10,0.08)]"
                  >
                    + 加入伞面
                  </button>
                </div>

                {/* 上桐油 */}
                <div>
                  <div className="mb-2 text-sm font-medium text-[#C07B1A]">上桐油</div>
                  <button
                    type="button"
                    onClick={applyOil}
                    disabled={oilApplied || oiling}
                    className={`w-full rounded-lg py-2 text-sm font-medium transition ${
                      oilApplied
                        ? "bg-[rgba(192,123,26,0.15)] text-[#C07B1A]"
                        : oiling
                          ? "bg-[rgba(192,123,26,0.1)] text-[#C07B1A]"
                          : "border border-[rgba(200,130,10,0.3)] text-[#C07B1A] hover:bg-[rgba(200,130,10,0.08)]"
                    }`}
                  >
                    {oiling ? "刷涂中..." : oilApplied ? "已涂桐油 ✓" : "🪣 刷涂桐油"}
                  </button>
                  <p className="mt-2 text-xs leading-relaxed text-[rgba(24,18,14,0.35)]">
                    桐油使颜色更饱和通透，具有防水防潮效果
                  </p>
                </div>
              </div>

              {/* 伞面预览 */}
              <div className="flex flex-1 items-center justify-center">
                <div className="relative" style={{ width: 380, height: 420 }}>
                  <canvas
                    ref={decorCanvasRef}
                    width={380}
                    height={420}
                    className="absolute inset-0"
                    style={{ filter: "drop-shadow(0 12px 40px rgba(0,0,0,0.12))" }}
                  />
                  {/* 装饰层 */}
                  <div
                    ref={decorLayerRef}
                    className="absolute inset-0"
                    style={{ pointerEvents: "none" }}
                  >
                    {decorations.map(dec => (
                      <div
                        key={dec.id}
                        onMouseDown={e => onDecorDown(e, dec)}
                        onDoubleClick={() => removeDecor(dec.id)}
                        className="absolute cursor-move select-none"
                        style={{
                          left: dec.x,
                          top: dec.y,
                          pointerEvents: "all",
                          fontSize: dec.type === "sticker" ? "24px" : "16px",
                          fontFamily: dec.type === "text" ? `'${dec.font}', 'Noto Serif SC', serif` : undefined,
                          color: dec.type === "text" ? "#1a1a1a" : undefined,
                          fontWeight: dec.type === "text" ? 600 : undefined,
                          textShadow: dec.type === "text" ? "0 1px 2px rgba(255,255,255,0.5)" : undefined,
                        }}
                        title="双击删除"
                      >
                        {dec.content}
                      </div>
                    ))}
                  </div>
                  {/* 桐油动画 */}
                  {oiling && (
                    <div className="pointer-events-none absolute inset-0 animate-pulse rounded-full bg-[rgba(255,200,80,0.15)]" />
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Step 5: 3D 预览 ── */}
        {currentStep === 5 && (
          <div className="mx-auto max-w-5xl p-8">
            <div className="mb-2 text-xs tracking-widest text-[#C07B1A]">第五步</div>
            <h2 className="mb-1 font-serif text-2xl font-bold">你的油纸伞完成了</h2>
            <p className="mb-6 text-sm text-[#8B7E6A]">拖动旋转查看你的作品，每一把油纸伞都是独一无二的艺术品</p>

            <div className="flex gap-6">
              {/* 3D 预览 */}
              <div className="flex-1">
                <div
                  ref={previewContainerRef}
                  className="h-[500px] w-full overflow-hidden rounded-xl"
                  style={{ background: "#f9f5ef" }}
                />
                <div className="mt-3 text-center text-xs text-[#8B7E6A]">
                  鼠标拖动旋转 · 滚轮缩放
                </div>
              </div>

              {/* 信息面板 */}
              <div className="w-64 space-y-4">
                <div className="rounded-lg border border-[rgba(24,18,14,0.08)] bg-white/60 p-4">
                  <div className="mb-3 text-sm font-medium text-[#C07B1A]">作品信息</div>
                  <div className="space-y-2 text-xs text-[#8B7E6A]">
                    <div className="flex justify-between">
                      <span>伞型</span>
                      <span className="font-medium text-[#18120E]">
                        {UMBRELLA_TYPES.find(t => t.value === umbType)?.label}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>伞骨</span>
                      <span className="font-medium text-[#18120E]">{bones} 骨</span>
                    </div>
                    <div className="flex justify-between">
                      <span>底色</span>
                      <span className="flex items-center gap-1.5 font-medium text-[#18120E]">
                        <span className="h-3 w-3 rounded-full border border-[rgba(24,18,14,0.12)]" style={{ backgroundColor: baseColor }} />
                        {BASE_COLORS.find(c => c.c === baseColor)?.name}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>纸质</span>
                      <span className="font-medium text-[#18120E]">
                        {TEXTURES.find(t => t.id === texture)?.name}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>桐油</span>
                      <span className="font-medium text-[#18120E]">{oilApplied ? "已涂" : "未涂"}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>装饰</span>
                      <span className="font-medium text-[#18120E]">{decorations.length} 个</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={downloadFlatImage}
                    className="w-full rounded-lg border border-[rgba(192,123,26,0.3)] bg-white py-2.5 text-sm font-medium text-[#C07B1A] transition hover:bg-[rgba(192,123,26,0.05)]"
                  >
                    📥 下载平面图
                  </button>
                  <button
                    type="button"
                    onClick={downloadShareImage}
                    className="w-full rounded-lg border border-[rgba(192,123,26,0.3)] bg-white py-2.5 text-sm font-medium text-[#C07B1A] transition hover:bg-[rgba(192,123,26,0.05)]"
                  >
                    📤 下载分享图
                  </button>
                  <button
                    type="button"
                    onClick={download3DImage}
                    className="w-full rounded-lg bg-[#C07B1A] py-2.5 text-sm font-medium text-white transition hover:bg-[#A8681A]"
                  >
                    🎬 下载 3D 图
                  </button>
                  <button
                    type="button"
                    onClick={publishToGallery}
                    disabled={publishing}
                    className="w-full rounded-lg border border-[rgba(139,26,10,0.4)] bg-white py-2.5 text-sm font-medium text-[#8B1A0A] transition hover:bg-[rgba(139,26,10,0.05)] disabled:opacity-50"
                  >
                    {publishing ? "发布中..." : "🌟 发布到社区"}
                  </button>
                  {publishMsg && (
                    <p className="text-center text-xs text-[#C07B1A]">{publishMsg}</p>
                  )}
                </div>

                <div className="rounded-lg border border-[rgba(24,18,14,0.08)] bg-white/60 p-4 text-center">
                  <div className="text-xs leading-relaxed text-[#8B7E6A]">
                    ☂️ 这把油纸伞由你亲手绘制<br />
                    非遗手工艺 · 油纸伞工坊 · 寻迹平台
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* 底部导航 */}
      <footer className="fixed bottom-0 left-0 right-0 z-30 border-t border-[rgba(24,18,14,0.08)] bg-[#F9F5EF]/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-3">
          {currentStep > 1 ? (
            <button
              type="button"
              onClick={() => goStep(currentStep - 1)}
              className="rounded-lg border border-[rgba(24,18,14,0.12)] px-4 py-2 text-sm text-[#8B7E6A] transition hover:bg-[rgba(24,18,14,0.04)]"
            >
              ← 返回
            </button>
          ) : <div />}
          <div className="text-xs text-[#8B7E6A]">
            第 {currentStep} 步 / 共 {STEPS.length} 步
          </div>
          {currentStep < STEPS.length ? (
            <button
              type="button"
              onClick={() => goStep(currentStep + 1)}
              className="rounded-lg bg-[#C07B1A] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#A8681A]"
            >
              {currentStep === 4 ? "完成制作 →" : "下一步 →"}
            </button>
          ) : (
            <button
              type="button"
              onClick={restart}
              className="rounded-lg border border-[rgba(192,123,26,0.3)] px-4 py-2 text-sm text-[#C07B1A] transition hover:bg-[rgba(192,123,26,0.08)]"
            >
              再做一把 →
            </button>
          )}
        </div>
      </footer>

      {/* 浮动 3D 实时预览面板（步骤 1-4 可见，步骤 5 隐藏，可拖动） */}
      <div
        ref={previewPanelRef}
        style={{
          position: "fixed",
          ...(previewPos
            ? { left: previewPos.x, top: previewPos.y, right: "auto", bottom: "auto" }
            : { right: 24, bottom: 80 }),
          width: 200,
          height: 200,
          display: currentStep >= 1 && currentStep <= 4 ? "flex" : "none",
          flexDirection: "column",
          zIndex: 20,
          border: "1px solid rgba(192,123,26,0.3)",
          borderRadius: 12,
          boxShadow: "0 8px 32px rgba(0,0,0,0.15)",
          background: "#f9f5ef",
          overflow: "hidden",
          userSelect: "none",
        }}
      >
        <div
          onMouseDown={handlePreviewMouseDown}
          style={{
            flexShrink: 0,
            padding: "4px 10px",
            fontSize: 11,
            color: "#C07B1A",
            fontWeight: 600,
            borderBottom: "1px solid rgba(192,123,26,0.15)",
            background: "rgba(192,123,26,0.05)",
            cursor: "move",
            userSelect: "none",
          }}
        >
          3D 实时预览
        </div>
        <div
          ref={livePreviewRef}
          style={{ flex: 1, position: "relative", minHeight: 0 }}
        />
      </div>
    </div>
  );
}

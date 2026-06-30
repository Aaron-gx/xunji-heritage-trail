"use client";

/**
 * 漆扇工坊主组件
 *
 * 混合方案：2D 画布绘画（步骤 1-4）+ 3D 预览（步骤 5）
 *
 * 步骤流程（与原版一致）：
 * 1. 选扇型 — 圆形/折扇/椭圆 + 材质
 * 2. 调漆色 — 10 种预设 + RGB 自定义调色，最多 4 色
 * 3. 水拓成纹 — Canvas 流体模拟，点击滴漆 + 拖拽拨水
 * 4. 添加装饰 — 贴纸、题字、流苏颜色
 * 5. 3D 预览 — 将 2D 成品贴到 3D 扇面上，可旋转查看
 */

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { FluidSim, PaintEffect, RGB } from "./qishan-fluid-sim";
import { QishanPreviewScene, FanType, FanMaterial } from "./qishan-preview-scene";
import { useAuth } from "@/components/auth-context";

// ══════════════════════════════════════
//  常量
// ══════════════════════════════════════

/** 预设漆色（与原版一致） */
const PRESET_COLORS: { name: string; r: number; g: number; b: number }[] = [
  { name: "朱砂红", r: 180, g: 30, b: 20 },
  { name: "胭脂粉", r: 200, g: 80, b: 100 },
  { name: "石绿", r: 40, g: 120, b: 60 },
  { name: "翠玉", r: 20, g: 160, b: 120 },
  { name: "金黄", r: 200, g: 140, b: 10 },
  { name: "琥珀", r: 180, g: 100, b: 20 },
  { name: "墨黑", r: 20, g: 15, b: 10 },
  { name: "银白", r: 220, g: 215, b: 200 },
  { name: "靛蓝", r: 30, g: 50, b: 160 },
  { name: "紫罗", r: 120, g: 40, b: 160 },
];

/** 贴纸图案 */
const STICKERS = ["🌸","🌺","🌼","🍂","🦋","🐉","🪷","🎋","🌿","🍃","✨","⭐","🌙","☁️","🌊","🏔️"];

/** 流苏颜色 */
const TASSEL_COLORS = ["#C8820A","#8B1A0A","#2A6648","#1A2550","#5A2D8A","#C0392B","#1A1A1A","#F0E8D0"];

/** 水色选项 */
const WATER_COLORS = [
  { label: "深蓝", hex: "#0D1A2A" },
  { label: "深褐", hex: "#1A0D0A" },
  { label: "深绿", hex: "#0A1A0D" },
  { label: "墨色", hex: "#1A1408" },
  { label: "浅色", hex: "#F0E8D0" },
];

/** 漆液效果 */
const EFFECTS: { value: PaintEffect; label: string; icon: string }[] = [
  { value: "normal", label: "自然漂浮", icon: "🌀" },
  { value: "swirl", label: "漩涡拨动", icon: "🌊" },
  { value: "marble", label: "大理石纹", icon: "🪨" },
  { value: "feather", label: "羽毛散纹", icon: "🪶" },
];

/** 扇型选项 */
const FAN_TYPES: { value: FanType; label: string; desc: string }[] = [
  { value: "round", label: "团扇", desc: "圆形扇面，经典雅致" },
  { value: "folding", label: "折扇", desc: "可开可合，文人雅士" },
  { value: "oval", label: "椭圆扇", desc: "椭圆扇面，秀丽灵动" },
];

/** 材质选项 */
const MATERIALS: { value: FanMaterial; label: string; desc: string }[] = [
  { value: "bamboo", label: "湘妃竹骨", desc: "色泽温润，纹理天然" },
  { value: "sandalwood", label: "檀木骨", desc: "香气幽雅，质地坚实" },
  { value: "ebony", label: "乌木骨", desc: "色泽深沉，质感厚重" },
];

/** 步骤定义 */
const STEPS = [
  { num: 1, label: "选扇型" },
  { num: 2, label: "调漆色" },
  { num: 3, label: "水拓花纹" },
  { num: 4, label: "添加装饰" },
  { num: 5, label: "3D 预览" },
];

/** RGB 转 hex */
function rgbToHex(r: number, g: number, b: number): string {
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}

/** 装饰物类型 */
type Decoration = {
  id: number;
  type: "sticker" | "text";
  value: string;
  x: number;
  y: number;
  fontSize: number;
  color: string;
  fontFamily: string;
};

// ══════════════════════════════════════
//  主组件
// ══════════════════════════════════════

export default function QishanWorkshop() {
  // ── 状态 ──
  const [currentStep, setCurrentStep] = useState(1);
  const [fanType, setFanType] = useState<FanType>("round");
  const [material, setMaterial] = useState<FanMaterial>("bamboo");
  const [colors, setColors] = useState<RGB[]>([]);
  const [currentColorIdx, setCurrentColorIdx] = useState(0);
  const [brushSize, setBrushSize] = useState(24);
  const [effect, setEffect] = useState<PaintEffect>("normal");
  const [waterColor, setWaterColor] = useState("#0D1A2A");
  const [tasselColor, setTasselColor] = useState("#C8820A");
  const [decorations, setDecorations] = useState<Decoration[]>([]);
  const [textInput, setTextInput] = useState("");
  const [selectedFont, setSelectedFont] = useState("fangsong");
  const [mixerR, setMixerR] = useState(139);
  const [mixerG, setMixerG] = useState(26);
  const [mixerB, setMixerB] = useState(10);
  const [scooping, setScooping] = useState(false);
  const [paintVersion, setPaintVersion] = useState(0); // 绘画版本号，每次滴漆/拨水递增以触发3D预览更新
  const [publishing, setPublishing] = useState(false); // 是否正在发布到画廊
  const [publishMsg, setPublishMsg] = useState(""); // 发布结果提示
  const [showTitleModal, setShowTitleModal] = useState(false); // 标题输入模态框
  const [titleInput, setTitleInput] = useState("我的漆扇"); // 标题输入值

  // ── 浮动 3D 预览面板拖动状态 ──
  const [previewPos, setPreviewPos] = useState<{ x: number; y: number } | null>(null);
  const [previewDragging, setPreviewDragging] = useState(false);

  // ── 认证 ──
  const { user } = useAuth();

  // ── Refs ──
  const fluidCanvasRef = useRef<HTMLCanvasElement>(null);
  const fluidSimRef = useRef<FluidSim | null>(null);
  const savedFluidCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const resultCanvasRef = useRef<HTMLCanvasElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const previewSceneRef = useRef<QishanPreviewScene | null>(null);
  const decorLayerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ id: number; ox: number; oy: number; sx: number; sy: number } | null>(null);
  const decIdRef = useRef(0);
  const fanPreviewRef = useRef<HTMLCanvasElement>(null);
  const livePreviewRef = useRef<HTMLDivElement>(null);
  const liveSceneRef = useRef<QishanPreviewScene | null>(null);

  // ── 浮动预览面板拖动 Refs ──
  const previewDragStart = useRef({ x: 0, y: 0, posX: 0, posY: 0 });
  const previewPanelRef = useRef<HTMLDivElement>(null);

  // colors 的 ref（供事件回调使用）
  const colorsRef = useRef<RGB[]>([]);
  useEffect(() => { colorsRef.current = colors; }, [colors]);
  const currentColorIdxRef = useRef(0);
  useEffect(() => { currentColorIdxRef.current = currentColorIdx; }, [currentColorIdx]);
  const brushSizeRef = useRef(24);
  useEffect(() => { brushSizeRef.current = brushSize; }, [brushSize]);
  const effectRef = useRef<PaintEffect>("normal");
  useEffect(() => { effectRef.current = effect; }, [effect]);
  const drawMoveCountRef = useRef(0); // 拨水节流计数器

  // ══════════════════════════════════════
  //  步骤 1 & 2：扇形预览
  // ══════════════════════════════════════

  /** 绘制扇形预览（步骤 1、2 用，无水拓纹理，显示扇型+材质+漆色） */
  const drawFanPreview = useCallback(() => {
    const canvas = fanPreviewRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // 背景纸色
    ctx.fillStyle = "#F8F0E0";
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2 - 30;

    ctx.save();

    // 绘制扇面形状（带浅色底纹）
    if (fanType === "round") {
      const r = Math.min(w, h) * 0.35;
      // 底色渐变
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      grad.addColorStop(0, "#FFF8E8");
      grad.addColorStop(1, "#F0E6D0");
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      // 如果有选色，在扇面上画色点
      if (colors.length > 0) {
        colors.forEach((c, i) => {
          const angle = (i / Math.max(colors.length, 1)) * Math.PI * 2 - Math.PI / 2;
          const px = cx + Math.cos(angle) * r * 0.5;
          const py = cy + Math.sin(angle) * r * 0.5;
          ctx.beginPath();
          ctx.arc(px, py, 18, 0, Math.PI * 2);
          ctx.fillStyle = `rgb(${c.r},${c.g},${c.b})`;
          ctx.fill();
        });
      }
      // 边框
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(200,130,10,0.4)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      drawHandle(ctx, cx, cy + r, 70, material, tasselColor);
    } else if (fanType === "folding") {
      const r = Math.min(w, h) * 0.38;
      ctx.beginPath();
      ctx.moveTo(cx, cy + 50);
      ctx.arc(cx, cy + 50, r, -Math.PI * 0.85, -Math.PI * 0.15);
      ctx.closePath();
      const grad = ctx.createRadialGradient(cx, cy + 50, 0, cx, cy + 50, r);
      grad.addColorStop(0, "#FFF8E8");
      grad.addColorStop(1, "#F0E6D0");
      ctx.fillStyle = grad;
      ctx.fill();
      // 折扇骨架线
      for (let i = 0; i <= 6; i++) {
        const angle = -Math.PI * 0.85 + (Math.PI * 0.7 * i) / 6;
        ctx.beginPath();
        ctx.moveTo(cx, cy + 50);
        ctx.lineTo(cx + Math.cos(angle) * r, cy + 50 + Math.sin(angle) * r);
        ctx.strokeStyle = "rgba(200,130,10,0.15)";
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      // 色点
      if (colors.length > 0) {
        colors.forEach((c, i) => {
          const angle = -Math.PI * 0.85 + (Math.PI * 0.7 * (i + 0.5)) / Math.max(colors.length, 1);
          const px = cx + Math.cos(angle) * r * 0.55;
          const py = cy + 50 + Math.sin(angle) * r * 0.55;
          ctx.beginPath();
          ctx.arc(px, py, 16, 0, Math.PI * 2);
          ctx.fillStyle = `rgb(${c.r},${c.g},${c.b})`;
          ctx.fill();
        });
      }
      // 边框
      ctx.beginPath();
      ctx.moveTo(cx, cy + 50);
      ctx.arc(cx, cy + 50, r, -Math.PI * 0.85, -Math.PI * 0.15);
      ctx.closePath();
      ctx.strokeStyle = "rgba(200,130,10,0.4)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      drawHandle(ctx, cx, cy + 50, 55, material, tasselColor);
    } else {
      // 椭圆
      const rx = Math.min(w, h) * 0.32;
      const ry = rx * 1.2;
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(rx, ry));
      grad.addColorStop(0, "#FFF8E8");
      grad.addColorStop(1, "#F0E6D0");
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      // 色点
      if (colors.length > 0) {
        colors.forEach((c, i) => {
          const angle = (i / Math.max(colors.length, 1)) * Math.PI * 2 - Math.PI / 2;
          const px = cx + Math.cos(angle) * rx * 0.5;
          const py = cy + Math.sin(angle) * ry * 0.5;
          ctx.beginPath();
          ctx.arc(px, py, 16, 0, Math.PI * 2);
          ctx.fillStyle = `rgb(${c.r},${c.g},${c.b})`;
          ctx.fill();
        });
      }
      // 边框
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(200,130,10,0.4)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      drawHandle(ctx, cx, cy + ry, 70, material, tasselColor);
    }

    ctx.restore();
  }, [fanType, material, tasselColor, colors]);

  // 预览画布随状态变化重绘
  useEffect(() => {
    if (currentStep === 1 || currentStep === 2) {
      setTimeout(() => drawFanPreview(), 30);
    }
  }, [currentStep, drawFanPreview]);

  // ══════════════════════════════════════
  //  步骤 3：流体模拟
  // ══════════════════════════════════════

  /** 初始化流体模拟 */
  const initFluid = useCallback(() => {
    const canvas = fluidCanvasRef.current;
    if (!canvas) return;
    // 如果已有实例，先销毁
    fluidSimRef.current?.dispose();
    const sim = new FluidSim(canvas);
    sim.fillWater(waterColor);
    sim.startRender();
    fluidSimRef.current = sim;
  }, [waterColor]);

  /** 鼠标/触摸事件：滴漆 */
  const handlePaintStart = useCallback((clientX: number, clientY: number) => {
    const sim = fluidSimRef.current;
    if (!sim) return;
    const cs = colorsRef.current;
    if (cs.length === 0) return;
    sim.startDraw();
    const { x, y } = sim.getCanvasPos(clientX, clientY);
    const c = cs[currentColorIdxRef.current % cs.length];
    sim.dropLacquer(x, y, c, brushSizeRef.current, effectRef.current);
    setPaintVersion(v => v + 1); // 触发3D预览更新
  }, []);

  /** 鼠标/触摸事件：拖拽拨水 */
  const handlePaintMove = useCallback((clientX: number, clientY: number) => {
    const sim = fluidSimRef.current;
    if (!sim || !sim.drawing) return;
    const cs = colorsRef.current;
    if (cs.length === 0) return;
    const { x, y } = sim.getCanvasPos(clientX, clientY);
    const c = cs[currentColorIdxRef.current % cs.length];
    sim.dragWater(x, y, c, brushSizeRef.current, effectRef.current);
    // 节流：每3次拨水才更新一次3D预览，避免性能问题
    drawMoveCountRef.current++;
    if (drawMoveCountRef.current % 3 === 0) {
      setPaintVersion(v => v + 1);
    }
  }, []);

  /** 鼠标/触摸事件：停止绘画 */
  const handlePaintEnd = useCallback(() => {
    fluidSimRef.current?.endDraw();
    setPaintVersion(v => v + 1); // 停止时最终更新一次
  }, []);

  // ══════════════════════════════════════
  //  步骤切换
  // ══════════════════════════════════════

  /** 切换步骤 */
  const goStep = useCallback((n: number) => {
    if (n === currentStep) return;

    // 离开步骤 3：停止流体模拟
    if (currentStep === 3 && n !== 3) {
      fluidSimRef.current?.stopRender();
    }
    // 离开步骤 5：销毁 3D 预览
    if (currentStep === 5 && n !== 5) {
      previewSceneRef.current?.dispose();
      previewSceneRef.current = null;
    }

    // 如果没有选色且要进入步骤 3+，添加默认色
    if (n >= 3 && colorsRef.current.length === 0) {
      const defaults: RGB[] = [
        { r: 180, g: 30, b: 20 },
        { r: 200, g: 130, b: 10 },
      ];
      setColors(defaults);
      colorsRef.current = defaults;
    }

    setCurrentStep(n);

    // 进入步骤 3：初始化流体模拟
    if (n === 3) {
      setTimeout(() => initFluid(), 50);
    }
    // 进入步骤 4：渲染结果
    if (n === 4) {
      setTimeout(() => renderResult(), 50);
    }
    // 进入步骤 5：初始化 3D 预览
    if (n === 5) {
      setTimeout(() => init3DPreview(), 50);
    }
  }, [currentStep, initFluid]);

  // ══════════════════════════════════════
  //  步骤 3 → 4：捞起扇面
  // ══════════════════════════════════════

  /** 捞起扇面（保存流体数据，进入装饰步骤） */
  const scoopFan = useCallback(() => {
    const sim = fluidSimRef.current;
    const canvas = fluidCanvasRef.current;
    if (sim) sim.stopRender();
    // 保存流体画布快照（因为步骤切换后 canvas 会被卸载）
    if (canvas) {
      const snapshot = document.createElement("canvas");
      snapshot.width = canvas.width;
      snapshot.height = canvas.height;
      snapshot.getContext("2d")!.drawImage(canvas, 0, 0);
      savedFluidCanvasRef.current = snapshot;
    }
    setScooping(true);
    setTimeout(() => {
      setScooping(false);
      goStep(4);
    }, 1500);
  }, [goStep]);

  // ══════════════════════════════════════
  //  步骤 4：渲染结果扇面
  // ══════════════════════════════════════

  /** 渲染结果 Canvas */
  const renderResult = useCallback(() => {
    const canvas = resultCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawFanOnCanvas(ctx, canvas.width, canvas.height, fanType, savedFluidCanvasRef.current, material, tasselColor);
  }, [fanType, material, tasselColor]);

  // ══════════════════════════════════════
  //  步骤 5：3D 预览
  // ══════════════════════════════════════

  /** 初始化 3D 预览 */
  const init3DPreview = useCallback(() => {
    const container = previewContainerRef.current;
    if (!container) return;

    // 销毁旧场景
    previewSceneRef.current?.dispose();

    // 创建完整扇面 Canvas（用于 3D 纹理）
    const textureCanvas = document.createElement("canvas");
    textureCanvas.width = 512;
    textureCanvas.height = 512;
    const tctx = textureCanvas.getContext("2d")!;
    tctx.fillStyle = "#F8F0E0";
    tctx.fillRect(0, 0, 512, 512);
    drawFanOnCanvas(tctx, 512, 512, fanType, savedFluidCanvasRef.current, material, tasselColor);
    drawDecorationsOnCanvas(tctx, 512, 512, decorations, resultCanvasRef.current);

    // 初始化 3D 场景
    const scene = new QishanPreviewScene(container);
    scene.setFanTexture(textureCanvas);
    scene.setFanType(fanType);
    scene.setMaterial(material);
    scene.setTasselColor(tasselColor);
    previewSceneRef.current = scene;
  }, [fanType, material, tasselColor, decorations]);

  /** 下载 3D 预览图 */
  const handleDownload3D = useCallback(() => {
    previewSceneRef.current?.download3DImage();
  }, []);

  /** 下载平面图（2D 扇面 + 装饰） */
  const downloadFlatImage = useCallback(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#F8F0E0";
    ctx.fillRect(0, 0, 512, 512);
    drawFanOnCanvas(ctx, 512, 512, fanType, savedFluidCanvasRef.current, material, tasselColor);
    drawDecorationsOnCanvas(ctx, 512, 512, decorations, resultCanvasRef.current);
    const link = document.createElement("a");
    link.download = `qishan-flat-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }, [fanType, material, tasselColor, decorations]);

  /** 下载分享图（带标题、信息、品牌文字） */
  const downloadShareImage = useCallback(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 800;
    const ctx = canvas.getContext("2d")!;

    // 背景：渐变 + 文化纹理
    const bgGrad = ctx.createLinearGradient(0, 0, 0, 800);
    bgGrad.addColorStop(0, "#FAF6EE");
    bgGrad.addColorStop(0.5, "#F5EDDA");
    bgGrad.addColorStop(1, "#F0E6D0");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 600, 800);

    // 装饰性边角纹样（回纹）
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.strokeStyle = "#C07B1A";
    ctx.lineWidth = 1;
    // 左上角
    for (let i = 0; i < 4; i++) {
      ctx.strokeRect(20 + i * 8, 20 + i * 8, 40 - i * 8, 40 - i * 8);
    }
    // 右下角
    for (let i = 0; i < 4; i++) {
      ctx.strokeRect(540 - i * 8, 740 - i * 8, 40 - i * 8, 40 - i * 8);
    }
    ctx.restore();

    // 双层边框
    ctx.strokeStyle = "#C07B1A";
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, 597, 797);
    ctx.strokeStyle = "rgba(192,123,26,0.3)";
    ctx.lineWidth = 1;
    ctx.strokeRect(12, 12, 576, 776);

    // 标题
    ctx.fillStyle = "#18120E";
    ctx.font = "bold 36px 'Noto Serif SC', serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("我的漆扇", 300, 60);

    // 副标题
    ctx.fillStyle = "#8B7E6A";
    ctx.font = "16px 'Noto Sans SC', sans-serif";
    ctx.fillText("水拓流彩 · 扇面生花", 300, 95);

    // 扇面画作（512x512 缩放到 400x400，居中于 (300, 350)）
    const fanCanvas = document.createElement("canvas");
    fanCanvas.width = 512;
    fanCanvas.height = 512;
    const fctx = fanCanvas.getContext("2d")!;
    fctx.fillStyle = "#F8F0E0";
    fctx.fillRect(0, 0, 512, 512);
    drawFanOnCanvas(fctx, 512, 512, fanType, savedFluidCanvasRef.current, material, tasselColor);
    drawDecorationsOnCanvas(fctx, 512, 512, decorations, resultCanvasRef.current);

    // 圆形阴影背景
    ctx.save();
    ctx.shadowColor = "rgba(24,18,14,0.15)";
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 8;
    ctx.drawImage(fanCanvas, 100, 150, 400, 400);
    ctx.restore();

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

    // 信息文字
    ctx.fillStyle = "#3D352E";
    ctx.font = "bold 18px 'Noto Sans SC', sans-serif";
    ctx.textAlign = "center";
    const fanLabel = FAN_TYPES.find(f => f.value === fanType)?.label ?? "";
    const matLabel = MATERIALS.find(m => m.value === material)?.label ?? "";
    ctx.fillText(`${fanLabel} · ${matLabel}`, 300, 620);

    ctx.fillStyle = "#7A6E64";
    ctx.font = "15px 'Noto Sans SC', sans-serif";
    ctx.fillText(`漆色 ${colors.length} 种  ·  装饰 ${decorations.length} 个`, 300, 648);
    ctx.fillText(`流苏 ${tasselColor}`, 300, 678);

    // 底部品牌区域
    ctx.fillStyle = "#C07B1A";
    ctx.font = "bold 16px 'Noto Serif SC', serif";
    ctx.textAlign = "center";
    ctx.fillText("寻迹", 300, 750);
    ctx.fillStyle = "#8B7E6A";
    ctx.font = "13px 'Noto Sans SC', sans-serif";
    ctx.fillText("非遗文化地图互动平台", 300, 773);
    ctx.fillStyle = "rgba(192,123,26,0.5)";
    ctx.font = "11px 'Noto Sans SC', sans-serif";
    ctx.fillText(" Heritage Trail · 非遗数字工坊", 300, 768);

    const link = document.createElement("a");
    link.download = `qishan-share-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }, [fanType, material, tasselColor, decorations, colors]);

  /** 下载 3D 渲染图 */
  const download3DImage = useCallback(() => {
    previewSceneRef.current?.download3DImage();
  }, []);

  /**
   * 发布作品到画廊
   * 流程：检查登录 → 输入标题 → 获取 3D 画布截图 → 上传到 /api/gallery
   */
  const publishToGallery = useCallback(async () => {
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

    // 打开标题输入模态框（替代 window.prompt）
    setTitleInput("我的漆扇");
    setShowTitleModal(true);
  }, [user]);

  /** 确认发布：模态框确认按钮调用 */
  const confirmPublish = useCallback(async (title: string) => {
    if (!title || !title.trim()) return;

    const scene = previewSceneRef.current;
    if (!scene) return;

    setShowTitleModal(false);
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
          content: `这是我在漆扇工坊制作的漆扇作品。\n\n作品采用水拓画工艺，每一把漆扇的纹理都是独一无二的。点击下方图片可查看大图，也可下载保存。`,
          work_image_url: imageDataUrl,
          work_type: "qishan",
          work_data: JSON.stringify({
            fanType: fanType,
            material: material,
            tasselColor: tasselColor,
            colors: colors,
            waterColor: waterColor,
            decorations: decorations,
            paintVersion: paintVersion,
          }),
          // 画布纹理独立存储，避免超过 work_data 的 100KB 限制
          work_texture_url: savedFluidCanvasRef.current?.toDataURL("image/png") ?? null,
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
  }, [fanType, material, tasselColor, colors, waterColor, decorations, paintVersion]);

  // ══════════════════════════════════════
  //  颜色管理
  // ══════════════════════════════════════

  /** 添加颜色 */
  const addColor = useCallback((r: number, g: number, b: number) => {
    setColors(prev => {
      if (prev.length >= 4) return prev;
      return [...prev, { r, g, b }];
    });
  }, []);

  /** 移除颜色 */
  const removeColor = useCallback((idx: number) => {
    setColors(prev => prev.filter((_, i) => i !== idx));
  }, []);

  /** 添加自定义颜色 */
  const addCustomColor = useCallback(() => {
    addColor(mixerR, mixerG, mixerB);
  }, [mixerR, mixerG, mixerB, addColor]);

  // ══════════════════════════════════════
  //  装饰管理
  // ══════════════════════════════════════

  /** 添加贴纸 */
  const addSticker = useCallback((emoji: string) => {
    const newDec: Decoration = {
      id: ++decIdRef.current,
      type: "sticker",
      value: emoji,
      x: 120 + Math.random() * 120,
      y: 80 + Math.random() * 160,
      fontSize: 28,
      color: "inherit",
      fontFamily: "sans-serif",
    };
    setDecorations(prev => [...prev, newDec]);
  }, []);

  /** 添加文字 */
  const addText = useCallback(() => {
    const txt = textInput.trim();
    if (!txt) return;
    const fontMap: Record<string, string> = {
      fangsong: '"FangSong", serif',
      kaiti: '"KaiTi", serif',
      songti: '"SimSun, serif',
    };
    const newDec: Decoration = {
      id: ++decIdRef.current,
      type: "text",
      value: txt,
      x: 160 + Math.random() * 60,
      y: 60 + Math.random() * 80,
      fontSize: 18,
      color: "rgba(26,18,8,0.75)",
      fontFamily: fontMap[selectedFont] || fontMap.fangsong,
    };
    setDecorations(prev => [...prev, newDec]);
    setTextInput("");
  }, [textInput, selectedFont]);

  /** 移除装饰 */
  const removeDecoration = useCallback((id: number) => {
    setDecorations(prev => prev.filter(d => d.id !== id));
  }, []);

  /** 开始拖拽装饰 */
  const startDragDec = useCallback((e: React.MouseEvent, dec: Decoration) => {
    e.preventDefault();
    e.stopPropagation();
    dragRef.current = {
      id: dec.id,
      ox: dec.x,
      oy: dec.y,
      sx: e.clientX,
      sy: e.clientY,
    };
  }, []);

  // 拖拽移动
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      setDecorations(prev =>
        prev.map(d =>
          d.id === drag.id
            ? { ...d, x: drag.ox + e.clientX - drag.sx, y: drag.oy + e.clientY - drag.sy }
            : d
        )
      );
    };
    const onUp = () => { dragRef.current = null; };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
    return () => {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
    };
  }, []);

  // ══════════════════════════════════════
  //  清理
  // ══════════════════════════════════════

  useEffect(() => {
    return () => {
      fluidSimRef.current?.dispose();
      previewSceneRef.current?.dispose();
      liveSceneRef.current?.dispose();
      liveSceneRef.current = null;
    };
  }, []);

  // ══════════════════════════════════════
  //  实时 3D 预览（步骤 1-4 浮动面板）
  // ══════════════════════════════════════

  /** 初始化实时 3D 预览场景（仅一次） */
  useEffect(() => {
    const container = livePreviewRef.current;
    if (!container) return;

    const scene = new QishanPreviewScene(container);

    // 初始纯色 canvas
    const initialCanvas = document.createElement("canvas");
    initialCanvas.width = 512;
    initialCanvas.height = 512;
    const ictx = initialCanvas.getContext("2d")!;
    ictx.fillStyle = "#F8F0E0";
    ictx.fillRect(0, 0, 512, 512);
    scene.setFanTexture(initialCanvas);
    scene.setFanType(fanType);
    scene.setMaterial(material);
    scene.setTasselColor(tasselColor);
    liveSceneRef.current = scene;

    return () => {
      scene.dispose();
      liveSceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** 更新实时 3D 预览（fanType/material/tasselColor/currentStep/paintVersion 变化时） */
  useEffect(() => {
    const scene = liveSceneRef.current;
    if (!scene) return;

    // 合成 canvas：扇面 + 水拓纹理 + 装饰
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#F8F0E0";
    ctx.fillRect(0, 0, 512, 512);
    // 步骤 3 时用实时流体画布，其他步骤用保存的快照
    const fluidSource = currentStep === 3 ? fluidCanvasRef.current : savedFluidCanvasRef.current;
    drawFanOnCanvas(ctx, 512, 512, fanType, fluidSource, material, tasselColor);
    drawDecorationsOnCanvas(ctx, 512, 512, decorations, resultCanvasRef.current);
    scene.setFanTexture(canvas);
    scene.setFanType(fanType);
    scene.setMaterial(material);
    scene.setTasselColor(tasselColor);
  }, [fanType, material, tasselColor, currentStep, decorations, paintVersion]);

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
      // 限制在视口范围内（面板尺寸 200x240）
      newX = Math.max(0, Math.min(newX, window.innerWidth - 200));
      newY = Math.max(0, Math.min(newY, window.innerHeight - 240));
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
  //  渲染
  // ══════════════════════════════════════

  // ── 步骤3画布形状（根据扇型动态调整）──
  // 折扇 clip-path：使用 SVG clipPath 绘制与 drawFanOnCanvas 一致的扇形弧面
  // （圆心 0.5,0.5；半径 0.48；弧线从 -0.85π 到 -0.15π，向上展开）
  // 通过 clipPathUnits="objectBoundingBox" 在归一化 0-1 坐标系中定义，
  // 避免旧版多边形与真实扇弧不匹配导致的形状错位。
  const FOLDING_CLIP_PATH = "url(#folding-fan-clip)";

  const fluidWrapperStyle: CSSProperties =
    fanType === "folding"
      ? {
          clipPath: FOLDING_CLIP_PATH,
          WebkitClipPath: FOLDING_CLIP_PATH,
          filter:
            "drop-shadow(0 0 6px rgba(255,255,255,0.95)) drop-shadow(0 18px 48px rgba(24,18,14,0.14))",
        }
      : fanType === "oval"
        ? {
            borderRadius: "50%",
            boxShadow:
              "0 0 0 6px rgba(255,255,255,0.95), 0 0 0 8px rgba(24,18,14,0.08), 0 18px 48px rgba(24,18,14,0.14)",
            width: "460px",
            height: "380px",
          }
        : {
            borderRadius: "50%",
            boxShadow:
              "0 0 0 6px rgba(255,255,255,0.95), 0 0 0 8px rgba(24,18,14,0.08), 0 18px 48px rgba(24,18,14,0.14)",
          };

  const fluidCanvasStyle: CSSProperties =
    fanType === "folding"
      ? { cursor: "crosshair", maxWidth: "100%", height: "auto", clipPath: FOLDING_CLIP_PATH, WebkitClipPath: FOLDING_CLIP_PATH }
      : fanType === "oval"
        ? { cursor: "crosshair", width: "460px", height: "380px", borderRadius: "50%" }
        : { cursor: "crosshair", maxWidth: "100%", height: "auto", borderRadius: "50%" };

  return (
    <div className="relative flex h-full flex-col bg-[#F9F5EF] text-[#18120E]">
      {/* 折扇 SVG clipPath：定义与 drawFanOnCanvas 一致的扇形弧面
          圆心 (0.5,0.5)，半径 0.48，弧线从 -0.85π 到 -0.15π（向上展开，minor arc 126°）。
          large-arc-flag=0 选择圆心在 (0.5,0.5) 的圆（弦下方），sweep-flag=1 顺时针绘制，
          弧线经顶部 (0.5, 0.02) 穿过，与 3D CircleGeometry(thetaStart=0.15π, thetaLength=0.7π) 一致。
          使用 objectBoundingBox 单位，使其自适应任意画布尺寸。 */}
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <defs>
          <clipPath id="folding-fan-clip" clipPathUnits="objectBoundingBox">
            <path d="M 0.5 0.5 L 0.072 0.282 A 0.48 0.48 0 0 1 0.928 0.282 Z" />
          </clipPath>
        </defs>
      </svg>

      {/* 步骤进度条 */}
      <div className="flex items-center border-b border-[rgba(200,130,10,0.15)] px-6 py-3">
        {STEPS.map((step, idx) => (
          <div key={step.num} className="flex flex-1 items-center">
            <button
              type="button"
              onClick={() => goStep(step.num)}
              className={`flex items-center gap-2 text-xs transition-colors ${
                currentStep === step.num
                  ? "text-[#C07B1A]"
                  : currentStep > step.num
                    ? "text-[rgba(42,102,72,0.8)]"
                    : "text-[#8B7E6A]"
              }`}
            >
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full border text-[10px] ${
                  currentStep === step.num
                    ? "border-[#8B1A0A] bg-[#8B1A0A] text-white"
                    : currentStep > step.num
                      ? "border-[#2A6648] bg-[#2A6648] text-white"
                      : "border-current"
                }`}
              >
                {step.num}
              </span>
              <span className="hidden sm:inline">{step.label}</span>
            </button>
            {idx < STEPS.length - 1 && (
              <div className="mx-2 h-px flex-1 bg-[rgba(200,130,10,0.12)]" />
            )}
          </div>
        ))}
      </div>

      {/* 步骤内容 */}
      <div className="flex-1 overflow-y-auto">
        {/* ── Step 1: 选扇型 ── */}
        {currentStep === 1 && (
          <div className="mx-auto flex max-w-5xl gap-8 p-8">
            {/* 左侧：选择面板 */}
            <div className="flex-1">
              <div className="mb-2 text-xs tracking-widest text-[#C07B1A]">第一步</div>
              <h2 className="mb-1 font-serif text-2xl font-bold">选择扇型</h2>
              <p className="mb-6 text-sm text-[#8B7E6A]">挑选你喜爱的扇面形状与扇骨材质</p>
              <div className="mb-8 grid grid-cols-3 gap-4">
                {FAN_TYPES.map(ft => (
                  <button
                    key={ft.value}
                    type="button"
                    onClick={() => setFanType(ft.value)}
                    className={`rounded-lg border p-5 text-left transition-colors ${
                      fanType === ft.value
                        ? "border-[rgba(192,123,26,0.42)] bg-[rgba(192,123,26,0.08)]"
                        : "border-[rgba(24,18,14,0.12)] hover:border-[rgba(192,123,26,0.3)]"
                    }`}
                  >
                    <div className="mb-1 font-serif text-lg font-semibold">{ft.label}</div>
                    <div className="text-xs text-[#8B7E6A]">{ft.desc}</div>
                  </button>
                ))}
              </div>
              <div className="mb-2 text-sm font-medium text-[#C07B1A]">扇骨材质</div>
              <div className="grid grid-cols-3 gap-4">
                {MATERIALS.map(m => (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => setMaterial(m.value)}
                    className={`rounded-lg border p-4 text-left transition-colors ${
                      material === m.value
                        ? "border-[rgba(192,123,26,0.42)] bg-[rgba(192,123,26,0.08)]"
                        : "border-[rgba(24,18,14,0.12)] hover:border-[rgba(192,123,26,0.3)]"
                    }`}
                  >
                    <div className="mb-1 font-serif text-base font-semibold">{m.label}</div>
                    <div className="text-xs text-[#8B7E6A]">{m.desc}</div>
                  </button>
                ))}
              </div>
            </div>
            {/* 右侧：扇形预览 */}
            <div className="flex w-80 flex-col items-center justify-center">
              <div className="mb-3 text-xs tracking-widest text-[#C07B1A]">预览</div>
              <canvas
                ref={fanPreviewRef}
                width={300}
                height={360}
                className="rounded-lg"
                style={{ filter: "drop-shadow(0 8px 24px rgba(0,0,0,0.08))" }}
              />
              <div className="mt-3 text-center text-xs text-[#8B7E6A]">
                {FAN_TYPES.find(f => f.value === fanType)?.label} · {MATERIALS.find(m => m.value === material)?.label}
              </div>
            </div>
          </div>
        )}

        {/* ── Step 2: 调漆色 ── */}
        {currentStep === 2 && (
          <div className="mx-auto flex max-w-5xl gap-8 p-8">
            {/* 左侧：调色面板 */}
            <div className="flex-1">
              <div className="mb-2 text-xs tracking-widest text-[#C07B1A]">第二步</div>
              <h2 className="mb-1 font-serif text-2xl font-bold">调漆色</h2>
              <p className="mb-6 text-sm text-[#8B7E6A]">选择 1-4 种漆色，将在水面上滴洒成纹</p>

              {/* 预设色 */}
              <div className="mb-6">
                <div className="mb-2 text-sm font-medium text-[#C07B1A]">传统漆色</div>
                <div className="grid grid-cols-5 gap-3">
                  {PRESET_COLORS.map(c => (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => addColor(c.r, c.g, c.b)}
                      className="flex flex-col items-center gap-1"
                    >
                      <span
                        className="h-10 w-10 rounded-full border border-[rgba(24,18,14,0.12)] transition hover:scale-110"
                        style={{ backgroundColor: `rgb(${c.r},${c.g},${c.b})` }}
                      />
                      <span className="text-xs text-[#8B7E6A]">{c.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* RGB 调色器 */}
              <div className="mb-6 rounded-lg border border-[rgba(24,18,14,0.12)] bg-white/70 p-4">
                <div className="mb-3 text-sm font-medium text-[#C07B1A]">自定义调色</div>
                <div className="space-y-2">
                  {[
                    { label: "R", value: mixerR, set: setMixerR, color: "#FF4422" },
                    { label: "G", value: mixerG, set: setMixerG, color: "#22CC44" },
                    { label: "B", value: mixerB, set: setMixerB, color: "#4466FF" },
                  ].map(s => (
                    <div key={s.label} className="flex items-center gap-3">
                      <span className="w-4 text-sm font-bold" style={{ color: s.color }}>{s.label}</span>
                      <input
                        type="range"
                        min={0}
                        max={255}
                        value={s.value}
                        onChange={e => s.set(parseInt(e.target.value))}
                        className="flex-1 accent-[#C07B1A]"
                      />
                      <span className="w-8 text-right text-xs text-[#8B7E6A]">{s.value}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <span
                    className="h-10 w-10 rounded border border-[rgba(24,18,14,0.12)]"
                    style={{ backgroundColor: `rgb(${mixerR},${mixerG},${mixerB})` }}
                  />
                  <button
                    type="button"
                    onClick={addCustomColor}
                    className="rounded border border-[rgba(200,130,10,0.25)] px-3 py-1.5 text-xs text-[#C07B1A] transition hover:bg-[rgba(200,130,10,0.08)]"
                  >
                    + 加入漆色
                  </button>
                </div>
              </div>

              {/* 已选漆色 */}
              <div>
                <div className="mb-2 text-sm font-medium text-[#C07B1A]">
                  已选漆色（{colors.length}/4）
                </div>
                {colors.length === 0 ? (
                  <p className="text-xs text-[#8B7E6A]">尚未选色，请在上方点选</p>
                ) : (
                  <div className="flex gap-3">
                    {colors.map((c, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => removeColor(i)}
                        className="relative h-10 w-10 rounded-full border border-[rgba(24,18,14,0.12)]"
                        style={{ backgroundColor: rgbToHex(c.r, c.g, c.b) }}
                        title="点击移除"
                      >
                        <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#8B1A0A] text-[10px] text-white">×</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 右侧：扇形预览（显示已选漆色在扇面上的效果） */}
            <div className="flex w-80 flex-col items-center justify-center">
              <div className="mb-3 text-xs tracking-widest text-[#C07B1A]">预览</div>
              <canvas
                ref={fanPreviewRef}
                width={300}
                height={360}
                className="rounded-lg"
                style={{ filter: "drop-shadow(0 8px 24px rgba(0,0,0,0.08))" }}
              />
              <div className="mt-3 text-center text-xs text-[#8B7E6A]">
                {colors.length > 0 ? `${colors.length} 种漆色已就绪` : "请选择漆色"}
              </div>
            </div>
          </div>
        )}

        {/* ── Step 3: 水拓成纹 ── */}
        {currentStep === 3 && (
          <div className="flex h-full">
            {/* 水拓画布区 */}
            <div className="flex flex-1 flex-col items-center justify-center p-6">
              <div className="mb-3 text-center">
                <p className="text-sm text-[#8B7E6A]">
                  <b className="text-[#18120E]">点击水面</b>滴漆 · <b className="text-[#18120E]">拖动</b>拨水成纹
                </p>
              </div>
              <div
                className="relative"
                style={fluidWrapperStyle}
              >
                <canvas
                  ref={fluidCanvasRef}
                  width={460}
                  height={fanType === "oval" ? 380 : 460}
                  className="block"
                  style={fluidCanvasStyle}
                  onMouseDown={e => handlePaintStart(e.clientX, e.clientY)}
                  onMouseMove={e => handlePaintMove(e.clientX, e.clientY)}
                  onMouseUp={handlePaintEnd}
                  onMouseLeave={handlePaintEnd}
                  onTouchStart={e => { e.preventDefault(); const t = e.touches[0]; handlePaintStart(t.clientX, t.clientY); }}
                  onTouchMove={e => { e.preventDefault(); const t = e.touches[0]; handlePaintMove(t.clientX, t.clientY); }}
                  onTouchEnd={handlePaintEnd}
                />
              </div>
              <div className="mt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => { fluidSimRef.current?.clear(waterColor); }}
                  className="rounded border border-[rgba(24,18,14,0.12)] px-4 py-2 text-sm text-[#8B7E6A] transition hover:text-[#18120E]"
                >
                  清空重来
                </button>
                <button
                  type="button"
                  onClick={scoopFan}
                  className="rounded bg-[#18120E] px-5 py-2 text-sm text-white transition hover:bg-[#C07B1A]"
                >
                  🪭 捞起扇面
                </button>
              </div>
            </div>

            {/* 控制面板 */}
            <div className="w-72 flex-shrink-0 space-y-5 border-l border-[rgba(200,130,10,0.12)] p-5">
              {/* 当前漆色 */}
              <div>
                <div className="mb-2 text-sm font-medium text-[#C07B1A]">当前漆色</div>
                <div className="flex flex-wrap gap-2">
                  {(colors.length > 0 ? colors : [{ r: 180, g: 30, b: 20 }, { r: 200, g: 130, b: 10 }]).map((c, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setCurrentColorIdx(i)}
                      className={`h-8 w-8 rounded-full border-2 transition ${
                        currentColorIdx === i ? "border-[#C07B1A] scale-110" : "border-[rgba(24,18,14,0.12)]"
                      }`}
                      style={{ backgroundColor: rgbToHex(c.r, c.g, c.b) }}
                    />
                  ))}
                </div>
              </div>

              {/* 笔刷大小 */}
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-sm font-medium text-[#C07B1A]">笔触大小</span>
                  <span className="text-xs text-[#8B7E6A]">{brushSize}px</span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={60}
                  value={brushSize}
                  onChange={e => setBrushSize(parseInt(e.target.value))}
                  className="w-full accent-[#C07B1A]"
                />
              </div>

              {/* 漆液效果 */}
              <div>
                <div className="mb-2 text-sm font-medium text-[#C07B1A]">特殊效果</div>
                <div className="grid grid-cols-2 gap-2">
                  {EFFECTS.map(eff => (
                    <button
                      key={eff.value}
                      type="button"
                      onClick={() => setEffect(eff.value)}
                      className={`rounded border px-2 py-2 text-xs transition ${
                        effect === eff.value
                          ? "border-[rgba(192,123,26,0.42)] bg-[rgba(192,123,26,0.08)] text-[#C07B1A]"
                          : "border-[rgba(24,18,14,0.12)] text-[#8B7E6A]"
                      }`}
                    >
                      {eff.icon} {eff.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 水色 */}
              <div>
                <div className="mb-2 text-sm font-medium text-[#C07B1A]">背景水色</div>
                <div className="flex flex-wrap gap-2">
                  {WATER_COLORS.map(wc => (
                    <button
                      key={wc.hex}
                      type="button"
                      onClick={() => {
                        setWaterColor(wc.hex);
                        fluidSimRef.current?.fillWater(wc.hex);
                      }}
                      className={`h-7 w-7 rounded-full border-2 transition ${
                        waterColor === wc.hex ? "border-[#C07B1A] scale-110" : "border-[rgba(255,255,255,0.2)]"
                      }`}
                      style={{ backgroundColor: wc.hex }}
                      title={wc.label}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Step 4: 添加装饰 ── */}
        {currentStep === 4 && (
          <div className="flex h-full">
            {/* 装饰面板 */}
            <div className="w-72 flex-shrink-0 space-y-5 overflow-y-auto border-r border-[rgba(200,130,10,0.12)] p-5">
              {/* 贴纸 */}
              <div>
                <div className="mb-2 text-sm font-medium text-[#C07B1A]">贴纸图案</div>
                <div className="grid grid-cols-4 gap-2">
                  {STICKERS.map(s => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => addSticker(s)}
                      className="flex h-10 items-center justify-center rounded border border-[rgba(24,18,14,0.12)] text-xl transition hover:border-[rgba(192,123,26,0.42)] hover:bg-[rgba(192,123,26,0.08)]"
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
                  onKeyDown={e => { if (e.key === "Enter") addText(); }}
                  placeholder="题写诗句或名字"
                  maxLength={8}
                  className="mb-2 w-full rounded border border-[rgba(24,18,14,0.12)] bg-white/70 px-3 py-2 text-sm text-[#18120E] outline-none focus:border-[rgba(192,123,26,0.42)]"
                />
                <div className="mb-2 flex gap-2">
                  {[
                    { v: "fangsong", l: "仿宋" },
                    { v: "kaiti", l: "楷体" },
                    { v: "songti", l: "宋体" },
                  ].map(f => (
                    <button
                      key={f.v}
                      type="button"
                      onClick={() => setSelectedFont(f.v)}
                      className={`rounded border px-3 py-1 text-xs transition ${
                        selectedFont === f.v
                          ? "border-[rgba(192,123,26,0.42)] bg-[rgba(192,123,26,0.08)] text-[#C07B1A]"
                          : "border-[rgba(24,18,14,0.12)] text-[#8B7E6A]"
                      }`}
                    >
                      {f.l}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={addText}
                  className="w-full rounded border border-[rgba(200,130,10,0.25)] py-1.5 text-xs text-[#C07B1A] transition hover:bg-[rgba(200,130,10,0.08)]"
                >
                  加入扇面
                </button>
              </div>

              {/* 流苏颜色 */}
              <div>
                <div className="mb-2 text-sm font-medium text-[#C07B1A]">穗子颜色</div>
                <div className="flex flex-wrap gap-2">
                  {TASSEL_COLORS.map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setTasselColor(c);
                        setTimeout(renderResult, 50);
                      }}
                      className={`h-7 w-7 rounded-full border-2 transition ${
                        tasselColor === c ? "border-[#C07B1A] scale-110" : "border-[rgba(24,18,14,0.12)]"
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              {/* 已添加装饰列表 */}
              {decorations.length > 0 && (
                <div>
                  <div className="mb-2 text-sm font-medium text-[#C07B1A]">已添加装饰（{decorations.length}）</div>
                  <div className="space-y-1">
                    {decorations.map(d => (
                      <div key={d.id} className="flex items-center justify-between rounded border border-[rgba(24,18,14,0.08)] px-2 py-1 text-xs">
                        <span className="truncate">{d.type === "sticker" ? `${d.value} 贴纸` : `"${d.value}"`}</span>
                        <button
                          type="button"
                          onClick={() => removeDecoration(d.id)}
                          className="text-[#8B1A0A] hover:font-bold"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 扇面结果预览 */}
            <div className="flex flex-1 items-center justify-center p-6">
              <div className="relative">
                <canvas
                  ref={resultCanvasRef}
                  width={360}
                  height={400}
                  style={{ filter: "drop-shadow(0 12px 32px rgba(0,0,0,0.15))" }}
                />
                {/* 装饰层 */}
                <div
                  ref={decorLayerRef}
                  className="absolute inset-0"
                  style={{ pointerEvents: "all" }}
                >
                  {decorations.map(d => (
                    <div
                      key={d.id}
                      onMouseDown={e => startDragDec(e, d)}
                      className="absolute cursor-move select-none"
                      style={{
                        left: d.x,
                        top: d.y,
                        fontSize: d.fontSize,
                        color: d.color,
                        fontFamily: d.fontFamily,
                        lineHeight: 1,
                      }}
                    >
                      {d.value}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Step 5: 3D 预览 ── */}
        {currentStep === 5 && (
          <div className="flex h-full flex-col">
            <div className="flex flex-1 overflow-hidden">
              {/* 3D 场景 */}
              <div
                ref={previewContainerRef}
                className="relative flex-1 cursor-grab active:cursor-grabbing"
              />
              {/* 信息面板 */}
              <div className="w-72 flex-shrink-0 space-y-4 border-l border-[rgba(200,130,10,0.12)] p-5">
                <div>
                  <div className="text-xs tracking-widest text-[#C07B1A]">第五步</div>
                  <h3 className="font-serif text-xl font-bold">3D 预览</h3>
                </div>
                <p className="text-sm text-[#8B7E6A]">
                  你的漆扇已完成制作！拖动鼠标可旋转查看 3D 效果。
                </p>
                <div className="rounded-lg border border-[rgba(24,18,14,0.12)] bg-white/70 p-4 text-sm">
                  <div className="mb-1 text-[#C07B1A]">制作信息</div>
                  <div className="space-y-1 text-[#8B7E6A]">
                    <div>扇型：{FAN_TYPES.find(f => f.value === fanType)?.label}</div>
                    <div>材质：{MATERIALS.find(m => m.value === material)?.label}</div>
                    <div>漆色：{colors.length} 种</div>
                    <div>装饰：{decorations.length} 个</div>
                  </div>
                </div>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={downloadFlatImage}
                    className="w-full rounded-lg border border-[rgba(200,130,10,0.4)] bg-white px-5 py-2.5 text-sm font-medium text-[#C07B1A] transition hover:bg-[rgba(200,130,10,0.08)]"
                  >
                    📥 下载平面图
                  </button>
                  <button
                    type="button"
                    onClick={downloadShareImage}
                    className="w-full rounded-lg border border-[rgba(200,130,10,0.4)] bg-white px-5 py-2.5 text-sm font-medium text-[#C07B1A] transition hover:bg-[rgba(200,130,10,0.08)]"
                  >
                    📤 下载分享图
                  </button>
                  <button
                    type="button"
                    onClick={download3DImage}
                    className="w-full rounded-lg bg-[#18120E] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#C07B1A]"
                  >
                    🎬 下载 3D 图
                  </button>
                  <button
                    type="button"
                    onClick={publishToGallery}
                    disabled={publishing}
                    className="w-full rounded-lg border border-[rgba(139,26,10,0.4)] bg-white px-5 py-2.5 text-sm font-medium text-[#8B1A0A] transition hover:bg-[rgba(139,26,10,0.05)] disabled:opacity-50"
                  >
                    {publishing ? "发布中..." : "🌟 发布到社区"}
                  </button>
                  {publishMsg && (
                    <p className="text-center text-xs text-[#C07B1A]">{publishMsg}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => goStep(4)}
                  className="w-full rounded-lg border border-[rgba(24,18,14,0.12)] px-5 py-2 text-sm text-[#8B7E6A] transition hover:text-[#18120E]"
                >
                  ← 返回修改
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 实时 3D 预览浮动面板（步骤 1-4 可见，步骤 5 隐藏，可拖动） */}
      <div
        ref={previewPanelRef}
        className="z-30 flex flex-col overflow-hidden rounded-lg border border-[rgba(200,130,10,0.3)] bg-white shadow-lg"
        style={{
          position: previewPos ? "fixed" : "absolute",
          ...(previewPos
            ? { left: previewPos.x, top: previewPos.y, right: "auto", bottom: "auto" }
            : { right: 16, bottom: 64 }),
          width: 200,
          height: 240,
          visibility: currentStep === 5 ? "hidden" : "visible",
          userSelect: "none",
        }}
      >
        <div
          onMouseDown={handlePreviewMouseDown}
          className="cursor-move border-b border-[rgba(200,130,10,0.15)] px-3 py-1.5 text-xs font-medium text-[#C07B1A]"
          style={{ userSelect: "none" }}
        >
          3D 实时预览
        </div>
        <div ref={livePreviewRef} className="flex-1" />
      </div>

      {/* 捞扇动画 */}
      {scooping && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[rgba(249,245,239,0.94)]">
          <div className="text-5xl">🪭</div>
          <div className="mt-4 text-lg text-[#C07B1A]">正在捞起扇面...</div>
          <div className="mt-1 text-xs tracking-widest text-[#8B7E6A]">花纹永久附着于扇面之上</div>
        </div>
      )}

      {/* 底部导航 */}
      <div className="flex items-center justify-between border-t border-[rgba(200,130,10,0.12)] px-6 py-3">
        <button
          type="button"
          onClick={() => goStep(Math.max(1, currentStep - 1))}
          disabled={currentStep === 1}
          className="text-sm text-[#8B7E6A] transition hover:text-[#18120E] disabled:opacity-30"
        >
          ← 上一步
        </button>
        <span className="text-xs text-[#8B7E6A]">第 {currentStep} 步 / 共 5 步</span>
        {currentStep < 4 ? (
          <button
            type="button"
            onClick={() => goStep(currentStep + 1)}
            className="rounded bg-[#18120E] px-4 py-1.5 text-sm text-white transition hover:bg-[#C07B1A]"
          >
            下一步 →
          </button>
        ) : currentStep === 4 ? (
          <button
            type="button"
            onClick={() => goStep(5)}
            className="rounded bg-[#18120E] px-4 py-1.5 text-sm text-white transition hover:bg-[#C07B1A]"
          >
            3D 预览 →
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setColors([]);
              setDecorations([]);
              setCurrentColorIdx(0);
              setFanType("round");
              setMaterial("bamboo");
              setTasselColor("#C8820A");
              goStep(1);
            }}
            className="rounded bg-[#18120E] px-4 py-1.5 text-sm text-white transition hover:bg-[#C07B1A]"
          >
            再做一把 →
          </button>
        )}
      </div>

      {/* 标题输入模态框（替代 window.prompt） */}
      {showTitleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="mb-1 text-lg font-semibold text-[#18120E]">请输入作品标题</h3>
            <p className="mb-4 text-xs text-[#8B7E6A]">最多 50 字</p>
            <input
              type="text"
              value={titleInput}
              maxLength={50}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder="作品标题"
              className="mb-4 w-full rounded-lg border border-[rgba(24,18,14,0.1)] bg-[#F9F5EF] px-4 py-2.5 text-[#18120E] outline-none transition focus:border-[#C07B1A]"
              autoFocus
            />
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowTitleModal(false)}
                disabled={publishing}
                className="rounded-lg border border-[rgba(24,18,14,0.1)] px-4 py-2 text-sm text-[#18120E] transition hover:bg-[#F9F5EF] disabled:opacity-50"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => confirmPublish(titleInput)}
                disabled={publishing || !titleInput.trim()}
                className="rounded-lg bg-[#18120E] px-4 py-2 text-sm text-white transition hover:bg-[#C07B1A] disabled:opacity-50"
              >
                {publishing ? "发布中..." : "确认发布"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════
//  辅助函数
// ══════════════════════════════════════

/** 材质渐变色 */
const MAT_GRADS: Record<FanMaterial, [string, string, string]> = {
  bamboo: ["#6B4A10", "#A87828", "#6B4A10"],
  sandalwood: ["#5A2A08", "#9B4820", "#5A2A08"],
  ebony: ["#0A0804", "#1A1208", "#0A0804"],
};

/** 在 Canvas 上绘制扇面（含水拓纹理 + 扇柄 + 流苏） */
function drawFanOnCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fanType: FanType,
  fluidCanvas: HTMLCanvasElement | null,
  material: FanMaterial,
  tasselColor: string,
) {
  // 圆心对齐画布中心 (w/2, h/2)，匹配 CircleGeometry 默认 UV 圆心 (0.5, 0.5)
  const cx = w / 2;
  const cy = h / 2;

  ctx.save();

  if (fanType === "round") {
    // 半径 0.48 留少量边距，避免 3D 采样到画布边缘的背景色
    const r = Math.min(w, h) * 0.48;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    if (fluidCanvas) {
      ctx.drawImage(fluidCanvas, cx - r, cy - r, r * 2, r * 2);
    } else {
      ctx.fillStyle = "#F8F0E0";
      ctx.fill();
    }
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(200,130,10,0.4)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    drawHandle(ctx, cx, cy + r, 80, material, tasselColor);
  } else if (fanType === "folding") {
    // 圆心对齐画布中心，半径 0.48 匹配 3D UV 采样区
    const r = Math.min(w, h) * 0.48;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, -Math.PI * 0.85, -Math.PI * 0.15);
    ctx.closePath();
    ctx.clip();
    if (fluidCanvas) {
      ctx.drawImage(fluidCanvas, cx - r, cy - r, r * 2, r * 2);
    } else {
      ctx.fillStyle = "#F8F0E0";
      ctx.fill();
    }
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, -Math.PI * 0.85, -Math.PI * 0.15);
    ctx.closePath();
    ctx.strokeStyle = "rgba(200,130,10,0.4)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    drawHandle(ctx, cx, cy, 60, material, tasselColor);
  } else {
    // 椭圆扇：rx=0.42, ry=0.48 匹配 3D 椭圆形 UV 采样区（见 createFanGeometry）
    const rx = Math.min(w, h) * 0.42;
    const ry = Math.min(w, h) * 0.48;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.clip();
    if (fluidCanvas) {
      ctx.drawImage(fluidCanvas, cx - rx, cy - ry, rx * 2, ry * 2);
    } else {
      ctx.fillStyle = "#F8F0E0";
      ctx.fill();
    }
    ctx.restore();

    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(200,130,10,0.4)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    drawHandle(ctx, cx, cy + ry, 80, material, tasselColor);
  }

  ctx.restore();
}

/** 绘制扇柄 + 流苏 */
function drawHandle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  material: FanMaterial,
  tasselColor: string,
) {
  const colors = MAT_GRADS[material] || MAT_GRADS.bamboo;
  const g = ctx.createLinearGradient(x - 5, y, x + 5, y);
  g.addColorStop(0, colors[0]);
  g.addColorStop(0.5, colors[1]);
  g.addColorStop(1, colors[2]);

  ctx.fillStyle = g;
  ctx.beginPath();
  // roundRect 兼容
  const rx = x - 5, ry = y, rw = 10, rh = len, rr = 4;
  ctx.moveTo(rx + rr, ry);
  ctx.lineTo(rx + rw - rr, ry);
  ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + rr);
  ctx.lineTo(rx + rw, ry + rh - rr);
  ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - rr, ry + rh);
  ctx.lineTo(rx + rr, ry + rh);
  ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - rr);
  ctx.lineTo(rx, ry + rr);
  ctx.quadraticCurveTo(rx, ry, rx + rr, ry);
  ctx.fill();

  // 流苏
  [-4, 0, 4].forEach((ox, i) => {
    ctx.strokeStyle = tasselColor;
    ctx.lineWidth = 1.2;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.moveTo(x, y + len);
    ctx.lineTo(x + ox, y + len + 20 + i * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  });
}

/** 将装饰物绘制到 Canvas 上（用于 3D 纹理） */
function drawDecorationsOnCanvas(
  ctx: CanvasRenderingContext2D,
  targetW: number,
  targetH: number,
  decorations: Decoration[],
  sourceCanvas: HTMLCanvasElement | null,
) {
  if (!sourceCanvas || decorations.length === 0) return;

  const sourceRect = sourceCanvas.getBoundingClientRect();
  if (!sourceRect.width || !sourceRect.height) return;

  const scaleX = targetW / sourceRect.width;
  const scaleY = targetH / sourceRect.height;

  decorations.forEach(d => {
    ctx.save();
    ctx.fillStyle = d.color;
    ctx.textAlign = "center";
    const fs = d.fontSize * scaleY;
    const x = d.x * scaleX + (d.type === "sticker" ? fs / 2 : 0);
    const y = d.y * scaleY + fs / 2;

    if (d.type === "sticker") {
      ctx.font = `${fs}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textBaseline = "middle";
      ctx.fillText(d.value, x, y);
    } else {
      ctx.font = `${fs}px ${d.fontFamily}`;
      ctx.textBaseline = "middle";
      ctx.fillText(d.value, x, y);
    }
    ctx.restore();
  });
}

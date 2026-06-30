/**
 * 工坊作品 3D 预览组件
 *
 * 功能说明：
 * - 接收 workType（'qishan' 或 'umbrella'）和 workData（JSON 字符串）
 * - 使用动态 import() 加载对应的 3D 预览场景类，避免 SSR 问题
 * - 在容器中渲染可交互的 3D 场景（鼠标拖动旋转、滚轮缩放）
 * - 通过 forwardRef 暴露 download() 方法，供父组件下载 3D 截图
 *
 * 设计说明：
 * - 3D 场景类（QishanPreviewScene / UmbrellaPreviewScene）依赖 three.js 和浏览器 API，
 *   必须在客户端加载，因此使用动态 import() 而非顶层静态 import
 * - 组件本身为 "use client" 客户端组件，在同为客户端组件的父页面中直接 import 使用
 * - workData 中存储的参数用于重建 3D 模型外观（扇型/伞型、颜色、材质等）
 *   paintedCanvas 字段保存了用户实际绘制的水拓/绘画画布数据，用于还原真实纹理；
 *   若该字段缺失，则退回到使用颜色参数生成近似纹理
 */

"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

/** 组件 Props */
type Workshop3DPreviewProps = {
  /** 工坊类型：'qishan' 或 'umbrella' */
  workType: string;
  /** JSON 格式的工坊参数字符串 */
  workData: string;
  /** 可选的用户绘制画布纹理 data URL（独立存储，避免超过 work_data 的 100KB 限制） */
  workTextureUrl?: string | null;
};

/** 暴露给父组件的方法 */
export type Workshop3DPreviewHandle = {
  /** 下载当前 3D 视角的截图 */
  download: () => void;
};

/** 3D 场景实例的最小接口（两个场景类均满足） */
type SceneInstance = {
  download3DImage: () => void;
  dispose: () => void;
};

/**
 * 解析 workData JSON 字符串，容错处理
 */
function parseWorkData(workData: string): Record<string, unknown> {
  try {
    return JSON.parse(workData);
  } catch {
    return {};
  }
}

/**
 * 加载图像 Data URL 为 HTMLImageElement（Promise 封装）
 */
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load image"));
    img.src = src;
  });
}

/**
 * 绘制漆扇简单模拟纹理（水色背景 + 颜色光晕）
 * 作为没有保存画布数据时的 fallback
 */
function drawSimpleQishanTexture(
  ctx: CanvasRenderingContext2D,
  data: Record<string, unknown>,
): void {
  // 背景色
  const waterColor = (data.waterColor as string) || "#F8F0E0";
  ctx.fillStyle = waterColor;
  ctx.fillRect(0, 0, 512, 512);

  // 绘制颜色光晕（模拟水拓纹理）
  const colors = data.colors as Array<{ r: number; g: number; b: number }> | undefined;
  if (colors && Array.isArray(colors) && colors.length > 0) {
    colors.forEach((color, idx) => {
      const angle = (idx / colors.length) * Math.PI * 2;
      const cx = 256 + Math.cos(angle) * 90;
      const cy = 256 + Math.sin(angle) * 90;
      const radius = 120;
      const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      gradient.addColorStop(0, `rgba(${color.r},${color.g},${color.b},0.65)`);
      gradient.addColorStop(0.5, `rgba(${color.r},${color.g},${color.b},0.3)`);
      gradient.addColorStop(1, `rgba(${color.r},${color.g},${color.b},0)`);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 512, 512);
    });
  }
}

/**
 * 绘制漆扇装饰物（贴纸/文字）
 */
function drawQishanDecorations(
  ctx: CanvasRenderingContext2D,
  data: Record<string, unknown>,
): void {
  const decorations = data.decorations as Array<{
    type: string;
    value: string;
    x: number;
    y: number;
    fontSize: number;
    color: string;
    fontFamily: string;
  }> | undefined;
  if (decorations && Array.isArray(decorations)) {
    decorations.forEach((dec) => {
      ctx.save();
      if (dec.type === "sticker") {
        ctx.font = `${dec.fontSize || 28}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(dec.value, dec.x, dec.y);
      } else if (dec.type === "text") {
        ctx.font = `${dec.fontSize || 20}px ${dec.fontFamily || "serif"}`;
        ctx.fillStyle = dec.color || "#1a1a1a";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(dec.value, dec.x, dec.y);
      }
      ctx.restore();
    });
  }
}

/**
 * 为漆扇生成纹理画布
 * 优先使用保存的水拓画布数据（workTextureUrl 或 paintedCanvas），退回到简单颜色模拟
 */
async function createQishanTextureCanvas(
  data: Record<string, unknown>,
  textureUrl?: string | null,
): Promise<HTMLCanvasElement> {
  // 纹理画布尺寸，须与工坊 drawFanOnCanvas 保持一致
  const SIZE = 512;
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d")!;

  const waterColor = (data.waterColor as string) || "#F8F0E0";
  // 优先使用独立的 workTextureUrl，其次回退到 work_data 中的 paintedCanvas（兼容旧数据）
  const paintedCanvas = textureUrl || (data.paintedCanvas as string | undefined);

  if (paintedCanvas) {
    // 填充水色背景（扇面区域外保持水色）
    ctx.fillStyle = waterColor;
    ctx.fillRect(0, 0, SIZE, SIZE);

    try {
      const img = await loadImage(paintedCanvas);
      const cx = SIZE / 2;
      const cy = SIZE / 2;
      const fanType = (data.fanType as string) || "round";
      // 扇面区域几何参数必须与工坊 drawFanOnCanvas 完全一致：
      // CircleGeometry 默认 UV 圆心 (0.5,0.5) 半径 0.5，对应画布中心半径 SIZE/2。
      // 若 clip 半径误用 SIZE/2 * 0.48（即 256*0.48=122.88）而非 SIZE * 0.48（245.76），
      // 3D 采样区（半径 SIZE/2=256）会远大于纹理绘制区（半径 122.88），
      // 导致扇面 UV 0.24~0.5 一圈采样到水色背景，纹理内容被压缩到扇面中心一小块
      // ——即"3D 预览显示区域被缩小"的根因。
      ctx.save();
      if (fanType === "folding") {
        // 折扇：圆心 (cx,cy)，半径 0.48*SIZE，弧度 -0.85π ~ -0.15π（上方扇形）
        // 匹配 3D CircleGeometry(thetaStart=0.15π, thetaLength=0.7π) 的 UV 采样区
        const r = SIZE * 0.48;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, -Math.PI * 0.85, -Math.PI * 0.15);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
      } else if (fanType === "oval") {
        // 椭圆：rx=0.42*SIZE, ry=0.48*SIZE
        // 匹配 3D createFanGeometry 中椭圆形 UV（texRadiusX=0.42, texRadiusY=0.48）
        const rx = SIZE * 0.42;
        const ry = SIZE * 0.48;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, cx - rx, cy - ry, rx * 2, ry * 2);
      } else {
        // 圆形：半径 0.48*SIZE，匹配 CircleGeometry 默认 UV 圆心 (0.5,0.5) 半径 0.5
        const r = SIZE * 0.48;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
      }
      ctx.restore();
    } catch {
      // 加载失败，退回到简单模拟
      drawSimpleQishanTexture(ctx, data);
    }
  } else {
    // 没有保存的画布数据，使用简单模拟
    drawSimpleQishanTexture(ctx, data);
  }

  // 绘制装饰物
  drawQishanDecorations(ctx, data);

  return canvas;
}

/**
 * 绘制油纸伞简单模拟纹理（底色）
 * 作为没有保存画布数据时的 fallback
 */
function drawSimpleUmbrellaTexture(
  ctx: CanvasRenderingContext2D,
  data: Record<string, unknown>,
): void {
  // 底色
  const baseColor = (data.baseColor as string) || "#F5EDD8";
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 460, 460);
}

/**
 * 绘制油纸伞装饰物（贴纸/文字），坐标从预览空间映射到纹理空间
 */
function drawUmbrellaDecorations(
  ctx: CanvasRenderingContext2D,
  data: Record<string, unknown>,
): void {
  const decorations = data.decorations as Array<{
    type: string;
    content: string;
    x: number;
    y: number;
    font?: string;
  }> | undefined;
  if (decorations && Array.isArray(decorations)) {
    // 装饰坐标来自步骤4的 380x420 预览空间，需映射到 460x460 纹理空间
    const DECOR_CX = 190;
    const DECOR_CY = 420 * 0.44; // 184.8
    const DECOR_R = 380 * 0.42;  // 159.6
    const TEXTURE_R = 460 * 0.48; // 220.8
    const DECOR_SCALE = TEXTURE_R / DECOR_R;

    decorations.forEach((dec) => {
      const tx = 460 / 2 + (dec.x - DECOR_CX) * DECOR_SCALE;
      const ty = 460 / 2 + (dec.y - DECOR_CY) * DECOR_SCALE;

      ctx.save();
      if (dec.type === "sticker") {
        ctx.font = "36px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(dec.content, tx, ty);
      } else if (dec.type === "text") {
        ctx.font = `600 24px '${dec.font || "Noto Serif SC"}', serif`;
        ctx.fillStyle = "#1a1a1a";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.shadowColor = "rgba(255,255,255,0.5)";
        ctx.shadowOffsetY = 1;
        ctx.shadowBlur = 2;
        ctx.fillText(dec.content, tx, ty);
      }
      ctx.restore();
    });
  }
}

/**
 * 为油纸伞生成纹理画布
 * 优先使用保存的绘画画布数据（workTextureUrl 或 paintedCanvas），退回到简单底色模拟
 */
async function createUmbrellaTextureCanvas(
  data: Record<string, unknown>,
  textureUrl?: string | null,
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  canvas.width = 460;
  canvas.height = 460;
  const ctx = canvas.getContext("2d")!;

  const baseColor = (data.baseColor as string) || "#F5EDD8";
  // 优先使用独立的 workTextureUrl，其次回退到 work_data 中的 paintedCanvas（兼容旧数据）
  const paintedCanvas = textureUrl || (data.paintedCanvas as string | undefined);

  if (paintedCanvas) {
    // 填充底色
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 460, 460);

    try {
      const img = await loadImage(paintedCanvas);
      // 多次绘制以增强图案不透明度（drawCanvas 中 alpha 值较低）
      ctx.drawImage(img, 0, 0, 460, 460);
      ctx.drawImage(img, 0, 0, 460, 460);
      ctx.drawImage(img, 0, 0, 460, 460);
    } catch {
      // 加载失败，退回到简单模拟
      drawSimpleUmbrellaTexture(ctx, data);
    }
  } else {
    // 没有保存的画布数据，使用简单模拟
    drawSimpleUmbrellaTexture(ctx, data);
  }

  // 绘制装饰物
  drawUmbrellaDecorations(ctx, data);

  return canvas;
}

/**
 * 工坊 3D 预览组件
 *
 * 使用 forwardRef 暴露 download 方法，允许父组件触发 3D 截图下载
 */
const Workshop3DPreview = forwardRef<Workshop3DPreviewHandle, Workshop3DPreviewProps>(
  function Workshop3DPreview({ workType, workData, workTextureUrl }, ref) {
    const containerRef = useRef<HTMLDivElement>(null);
    const sceneRef = useRef<SceneInstance | null>(null);

    useImperativeHandle(ref, () => ({
      download: () => {
        sceneRef.current?.download3DImage();
      },
    }));

    useEffect(() => {
      if (!containerRef.current) return;

      let disposed = false;

      async function initScene() {
        if (!containerRef.current || disposed) return;

        const data = parseWorkData(workData);

        if (workType === "qishan") {
          // 动态加载漆扇预览场景
          const { QishanPreviewScene } = await import(
            "@/components/qishan/qishan-preview-scene"
          );
          if (disposed || !containerRef.current) return;

          const scene = new QishanPreviewScene(containerRef.current);

          // 生成纹理并应用（优先使用保存的水拓画布数据）
          const textureCanvas = await createQishanTextureCanvas(data, workTextureUrl);
          scene.setFanTexture(textureCanvas);

          // 应用工坊参数
          scene.setFanType((data.fanType as "round" | "folding" | "oval") || "round");
          scene.setMaterial((data.material as "bamboo" | "sandalwood" | "ebony") || "bamboo");
          scene.setTasselColor((data.tasselColor as string) || "#C8820A");

          sceneRef.current = scene;
        } else if (workType === "umbrella") {
          // 动态加载油纸伞预览场景
          const { UmbrellaPreviewScene } = await import(
            "@/components/umbrella/umbrella-preview-scene"
          );
          if (disposed || !containerRef.current) return;

          const scene = new UmbrellaPreviewScene(containerRef.current);

          // 生成纹理并应用（优先使用保存的绘画画布数据）
          const textureCanvas = await createUmbrellaTextureCanvas(data, workTextureUrl);
          scene.setUmbrellaTexture(textureCanvas);

          // 应用工坊参数
          scene.setUmbrellaType(
            (data.umbrellaType as "classic" | "pagoda" | "flat") || "classic",
          );
          scene.setBones((data.boneCount as number) || 12);
          scene.setOilApplied(Boolean(data.oilApplied));
          scene.setBaseColor((data.baseColor as string) || "#F5EDD8");

          sceneRef.current = scene;
        }
      }

      initScene();

      return () => {
        disposed = true;
        sceneRef.current?.dispose();
        sceneRef.current = null;
      };
    }, [workType, workData, workTextureUrl]);

    return <div ref={containerRef} className="h-full w-full" />;
  },
);

export default Workshop3DPreview;

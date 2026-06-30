/**
 * 2D 流体模拟引擎
 *
 * 从原版 public/qishan/index.html 移植，保留完整的流体模拟逻辑：
 * - 像素级颜色网格（Float32Array）
 * - 4 种漆液效果：自然、漩涡、大理石、羽毛
 * - 点击滴漆 + 拖拽推水
 * - 水色背景填充
 * - 实时渲染到 Canvas
 */

/** RGB 颜色 */
export type RGB = { r: number; g: number; b: number };

/** 漆液效果类型 */
export type PaintEffect = "normal" | "swirl" | "marble" | "feather";

/** 线性插值 */
function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** hex 转 RGB */
export function hexToRgb(hex: string): RGB {
  return {
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16),
  };
}

/**
 * 流体模拟器
 *
 * 用法：
 *   const sim = new FluidSim(canvas);
 *   sim.fillWater("#0D1A2A");
 *   sim.dropLacquer(x, y, color, size, "normal");
 *   sim.dragWater(x, y, color, size);
 *   sim.startRender();  // 开始渲染循环
 *   sim.stopRender();   // 停止
 *   sim.toDataURL();    // 导出图像
 */
export class FluidSim {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width: number;
  private height: number;
  private grid: Float32Array;
  private animFrame: number = 0;
  private isDrawing = false;
  private lastX = -1;
  private lastY = -1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.width = canvas.width;
    this.height = canvas.height;
    this.ctx = canvas.getContext("2d")!;
    this.grid = new Float32Array(this.width * this.height * 4);
  }

  /** 填充水色背景 */
  fillWater(hex: string) {
    const { r: wr, g: wg, b: wb } = hexToRgb(hex);
    for (let i = 0; i < this.width * this.height; i++) {
      this.grid[i * 4] = wr;
      this.grid[i * 4 + 1] = wg;
      this.grid[i * 4 + 2] = wb;
      this.grid[i * 4 + 3] = 255;
    }
  }

  /** 清除漆液（重新填水） */
  clear(hex: string) {
    this.fillWater(hex);
  }

  /** 开始绘画 */
  startDraw() {
    this.isDrawing = true;
    this.lastX = -1;
    this.lastY = -1;
  }

  /** 停止绘画 */
  endDraw() {
    this.isDrawing = false;
    this.lastX = -1;
    this.lastY = -1;
  }

  /** 是否正在绘画 */
  get drawing(): boolean {
    return this.isDrawing;
  }

  /**
   * 滴漆（根据效果选择滴漆方式）
   * @param x Canvas 像素 X
   * @param y Canvas 像素 Y
   * @param color 漆色
   * @param size 笔刷大小
   * @param effect 漆液效果
   */
  dropLacquer(x: number, y: number, color: RGB, size: number, effect: PaintEffect) {
    switch (effect) {
      case "swirl":
        this.addSwirlDrop(x, y, color, size);
        break;
      case "marble":
        this.addMarbleDrop(x, y, color, size);
        break;
      case "feather":
        this.addFeatherDrop(x, y, color, size);
        break;
      default:
        this.addNaturalDrop(x, y, color, size);
        break;
    }
    this.lastX = x;
    this.lastY = y;
  }

  /**
   * 拖拽推水（沿拖动方向推动像素 + 滴漆）
   */
  dragWater(x: number, y: number, color: RGB, size: number, effect: PaintEffect) {
    if (this.lastX < 0) {
      this.lastX = x;
      this.lastY = y;
      return;
    }
    const dx = x - this.lastX;
    const dy = y - this.lastY;
    if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;

    const dist = Math.sqrt(dx * dx + dy * dy);
    const steps = Math.ceil(dist / 3);
    for (let s = 0; s < steps; s++) {
      const px = Math.round(this.lastX + (dx * s) / steps);
      const py = Math.round(this.lastY + (dy * s) / steps);
      this.pushPixels(px, py, (dx / dist) * 4, (dy / dist) * 4, size * 0.6);
    }
    // 同时滴漆，让拖拽也留下颜色
    this.dropLacquer(x, y, color, size, effect);
    this.lastX = x;
    this.lastY = y;
  }

  /** 自然圆形漆滴 */
  private addNaturalDrop(x: number, y: number, c: RGB, size: number) {
    for (let dy = -size; dy <= size; dy++) {
      for (let dx = -size; dx <= size; dx++) {
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > size) continue;
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || nx >= this.width || ny < 0 || ny >= this.height) continue;
        const falloff = 1 - dist / size;
        const alpha = falloff * falloff * 0.92;
        const idx = (ny * this.width + nx) * 4;
        this.grid[idx] = lerp(this.grid[idx], c.r, alpha);
        this.grid[idx + 1] = lerp(this.grid[idx + 1], c.g, alpha);
        this.grid[idx + 2] = lerp(this.grid[idx + 2], c.b, alpha);
      }
    }
  }

  /** 漩涡漆滴 */
  private addSwirlDrop(x: number, y: number, c: RGB, size: number) {
    const bigSize = size * 2;
    for (let dy = -bigSize; dy <= bigSize; dy++) {
      for (let dx = -bigSize; dx <= bigSize; dx++) {
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > bigSize) continue;
        const angle = Math.atan2(dy, dx) + dist * 0.08;
        const nx = Math.round(x + Math.cos(angle) * dist);
        const ny = Math.round(y + Math.sin(angle) * dist);
        if (nx < 0 || nx >= this.width || ny < 0 || ny >= this.height) continue;
        const falloff = 1 - dist / bigSize;
        const alpha = falloff * 0.7;
        const idx = (ny * this.width + nx) * 4;
        this.grid[idx] = lerp(this.grid[idx], c.r, alpha);
        this.grid[idx + 1] = lerp(this.grid[idx + 1], c.g, alpha);
        this.grid[idx + 2] = lerp(this.grid[idx + 2], c.b, alpha);
      }
    }
  }

  /** 大理石漆滴 */
  private addMarbleDrop(x: number, y: number, c: RGB, size: number) {
    const lines = 8;
    for (let l = 0; l < lines; l++) {
      const angle = (l / lines) * Math.PI * 2;
      for (let r = 0; r < size * 2.5; r++) {
        const wave = Math.sin(r * 0.3 + l) * 6;
        const nx = Math.round(x + Math.cos(angle + wave * 0.05) * r);
        const ny = Math.round(y + Math.sin(angle + wave * 0.05) * r);
        if (nx < 0 || nx >= this.width || ny < 0 || ny >= this.height) continue;
        const falloff = 1 - r / (size * 2.5);
        const alpha = falloff * 0.65;
        const w = 3;
        for (let wi = -w; wi <= w; wi++) {
          const nx2 = nx + Math.round(Math.sin(angle) * wi);
          const ny2 = ny + Math.round(Math.cos(angle) * wi);
          if (nx2 < 0 || nx2 >= this.width || ny2 < 0 || ny2 >= this.height) continue;
          const idx2 = (ny2 * this.width + nx2) * 4;
          const wa = alpha * (1 - Math.abs(wi) / w);
          this.grid[idx2] = lerp(this.grid[idx2], c.r, wa);
          this.grid[idx2 + 1] = lerp(this.grid[idx2 + 1], c.g, wa);
          this.grid[idx2 + 2] = lerp(this.grid[idx2 + 2], c.b, wa);
        }
      }
    }
  }

  /** 羽毛漆滴 */
  private addFeatherDrop(x: number, y: number, c: RGB, size: number) {
    const branches = 12;
    for (let b = 0; b < branches; b++) {
      const baseAngle = (b / branches) * Math.PI * 2;
      const len = size * (1.5 + Math.random());
      for (let r = 0; r < len; r++) {
        const drift = Math.sin(r * 0.2) * 12;
        const nx = Math.round(x + Math.cos(baseAngle) * r + Math.cos(baseAngle + Math.PI / 2) * drift);
        const ny = Math.round(y + Math.sin(baseAngle) * r + Math.sin(baseAngle + Math.PI / 2) * drift);
        if (nx < 0 || nx >= this.width || ny < 0 || ny >= this.height) continue;
        const alpha = (1 - r / len) * 0.55;
        const idx = (ny * this.width + nx) * 4;
        this.grid[idx] = lerp(this.grid[idx], c.r, alpha);
        this.grid[idx + 1] = lerp(this.grid[idx + 1], c.g, alpha);
        this.grid[idx + 2] = lerp(this.grid[idx + 2], c.b, alpha);
      }
    }
  }

  /** 推动像素（模拟水流推动） */
  private pushPixels(cx: number, cy: number, vx: number, vy: number, radius: number) {
    const r = Math.ceil(radius);
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d > radius) continue;
        const nx = cx + dx, ny = cy + dy;
        if (nx < 1 || nx >= this.width - 1 || ny < 1 || ny >= this.height - 1) continue;
        const force = (1 - d / radius) * 0.6;
        const snx = Math.round(nx + vx * force);
        const sny = Math.round(ny + vy * force);
        if (snx < 0 || snx >= this.width || sny < 0 || sny >= this.height) continue;
        const src = (ny * this.width + nx) * 4;
        const dst = (sny * this.width + snx) * 4;
        const blend = force * 0.8;
        this.grid[dst] = lerp(this.grid[dst], this.grid[src], blend);
        this.grid[dst + 1] = lerp(this.grid[dst + 1], this.grid[src + 1], blend);
        this.grid[dst + 2] = lerp(this.grid[dst + 2], this.grid[src + 2], blend);
      }
    }
  }

  /** 将流体网格渲染到 Canvas */
  private render = () => {
    const imageData = this.ctx.createImageData(this.width, this.height);
    for (let i = 0; i < this.width * this.height; i++) {
      imageData.data[i * 4] = Math.round(this.grid[i * 4]);
      imageData.data[i * 4 + 1] = Math.round(this.grid[i * 4 + 1]);
      imageData.data[i * 4 + 2] = Math.round(this.grid[i * 4 + 2]);
      imageData.data[i * 4 + 3] = 255;
    }
    this.ctx.putImageData(imageData, 0, 0);

    // 圆形高光
    this.ctx.save();
    const grad = this.ctx.createRadialGradient(
      this.width * 0.3, this.height * 0.26, 0,
      this.width * 0.5, this.height * 0.5, this.width * 0.44
    );
    grad.addColorStop(0, "rgba(255,255,255,0.08)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    this.ctx.fillStyle = grad;
    this.ctx.beginPath();
    this.ctx.arc(this.width * 0.5, this.height * 0.5, this.width * 0.5, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.restore();

    this.animFrame = requestAnimationFrame(this.render);
  };

  /** 开始渲染循环 */
  startRender() {
    if (this.animFrame) cancelAnimationFrame(this.animFrame);
    this.render();
  }

  /** 停止渲染循环 */
  stopRender() {
    if (this.animFrame) {
      cancelAnimationFrame(this.animFrame);
      this.animFrame = 0;
    }
  }

  /** 获取 Canvas 像素坐标 */
  getCanvasPos(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.width / rect.width;
    const scaleY = this.height / rect.height;
    return {
      x: Math.round((clientX - rect.left) * scaleX),
      y: Math.round((clientY - rect.top) * scaleY),
    };
  }

  /** 导出为 DataURL */
  toDataURL(): string {
    return this.canvas.toDataURL();
  }

  /** 销毁 */
  dispose() {
    this.stopRender();
  }
}

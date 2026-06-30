# 3D 漆扇工坊实现计划

> **面向 AI 代理的工作者：** 必需子技能：使用 superpowers:subagent-driven-development（推荐）或 superpowers:executing-plans 逐任务实现此计划。步骤使用复选框（`- [ ]`）语法来跟踪进度。

**目标：** 使用 three.js 将漆扇工坊改为 3D 沉浸体验，完整复刻 5 步流程（选扇型 → 调漆色 → 水拓成纹 → 添加装饰 → 下载成品），融入项目 `/qishan` 路由

**架构：** React 客户端组件管理步骤状态，three.js 负责 3D 场景渲染（扇子模型、水面、着色器、装饰），控制面板 UI 与 3D 场景双向通信

**技术栈：** three.js + React 18 + TypeScript + Tailwind CSS

---

## 文件结构

### 新建文件

| 文件 | 职责 |
|------|------|
| `src/components/qishan/qishan-3d-client.tsx` | 主组件，管理步骤状态和流程编排 |
| `src/components/qishan/qishan-scene.ts` | three.js 场景类：扇子模型、水面、灯光、相机 |
| `src/components/qishan/qishan-shaders.ts` | 水拓着色器代码（顶点+片段） |
| `src/components/qishan/qishan-controls.tsx` | 控制面板 UI（扇型/漆色/装饰/下载） |

### 修改文件

| 文件 | 修改内容 |
|------|---------|
| `src/app/qishan/page.tsx` | 引用 3D 组件替换 QishanClient |
| `package.json` | 新增 three 和 @types/three 依赖 |

---

## 任务 1：安装 three.js 依赖

**文件：**
- 修改：`package.json`

- [ ] **步骤 1：安装 three 和 @types/three**

```bash
cd e:\Learn\vibecoding\xunji-heritage-trail
npm install three @types/three
```

- [ ] **步骤 2：验证安装**

```bash
node -e "require('three'); console.log('three.js installed:', require('three').REVISION)"
```
预期输出：`three.js installed: <版本号>`

- [ ] **步骤 3：Commit**

```bash
git add package.json package-lock.json
git commit -m "feat: 安装 three.js 依赖"
```

---

## 任务 2：水拓着色器

**文件：**
- 创建：`src/components/qishan/qishan-shaders.ts`

- [ ] **步骤 1：创建 src/components/qishan/qishan-shaders.ts**

```typescript
/**
 * 漆扇水拓着色器
 *
 * 顶点着色器：传递 UV 坐标
 * 片段着色器：使用噪声函数模拟水拓漆液扩散效果
 *
 * 原理：
 * - 多层 simplex noise 叠加生成基础水纹
 * - uTime 驱动动画
 * - uPaintPoints 数组存储漆液滴入位置和颜色
 * - 距离衰减模拟漆液扩散
 */

/** 顶点着色器 */
export const waterVertexShader = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/** 片段着色器 */
export const waterFragmentShader = `
uniform float uTime;
uniform vec3 uPaintColor0;
uniform vec3 uPaintColor1;
uniform vec3 uPaintColor2;
uniform vec2 uPaintPoint0;
uniform vec2 uPaintPoint1;
uniform vec2 uPaintPoint2;
uniform float uPaintCount;
varying vec2 vUv;

/**
 * Simplex 2D 噪声函数
 * 用于生成基础水纹纹理
 */
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x*34.0)+1.0)*x); }

float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i  = floor(v + dot(v, C.yy));
  vec2 x0 = v -   i + dot(i, C.xx);
  vec2 i1;
  i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
  m = m*m;
  m = m*m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0*a0 + h*h);
  vec3 g;
  g.x  = a0.x  * x0.x  + h.x  * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

/**
 * 计算某个漆液点对当前像素的颜色贡献
 * @param point 漆液中心 UV 坐标
 * @param color 漆液颜色
 * @param uv 当前像素 UV
 * @param time 时间
 * @return 颜色贡献值（rgba）
 */
vec3 paintContribution(vec2 point, vec3 color, vec2 uv, float time) {
  float dist = distance(uv, point);
  // 扩散半径随时间增长
  float radius = 0.15 + sin(time * 0.5) * 0.02;
  // 距离衰减
  float falloff = exp(-dist * 8.0);
  // 噪声扰动边缘
  float noise = snoise(uv * 15.0 + time * 0.3) * 0.5 + 0.5;
  float intensity = falloff * noise * smoothstep(radius, 0.0, dist);
  return color * intensity;
}

void main() {
  // 基础水纹颜色（深色水面）
  float waterNoise = snoise(vUv * 3.0 + uTime * 0.1) * 0.5 + 0.5;
  vec3 waterColor = mix(vec3(0.05, 0.08, 0.12), vec3(0.1, 0.15, 0.2), waterNoise);

  // 叠加漆液颜色
  vec3 paintColor = vec3(0.0);
  if (uPaintCount > 0.5) {
    paintColor += paintContribution(uPaintPoint0, uPaintColor0, vUv, uTime);
  }
  if (uPaintCount > 1.5) {
    paintColor += paintContribution(uPaintPoint1, uPaintColor1, vUv, uTime);
  }
  if (uPaintCount > 2.5) {
    paintColor += paintContribution(uPaintPoint2, uPaintColor2, vUv, uTime);
  }

  // 混合水面和漆液
  vec3 finalColor = mix(waterColor, paintColor, clamp(length(paintColor), 0.0, 1.0));

  gl_FragColor = vec4(finalColor, 1.0);
}
`;
```

- [ ] **步骤 2：Commit**

```bash
git add src/components/qishan/qishan-shaders.ts
git commit -m "feat: 漆扇水拓着色器"
```

---

## 任务 3：3D 场景类

**文件：**
- 创建：`src/components/qishan/qishan-scene.ts`

- [ ] **步骤 1：创建 src/components/qishan/qishan-scene.ts**

```typescript
/**
 * 漆扇 3D 场景类
 *
 * 职责：
 * - 初始化 three.js 场景、相机、灯光、渲染器
 * - 管理扇子模型（圆形/方形/椭圆）
 * - 管理水面平面（水拓着色器）
 * - 管理装饰几何体（边框、流苏）
 * - 提供 OrbitControls 交互
 * - 提供截图下载功能
 */

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { waterVertexShader, waterFragmentShader } from "./qishan-shaders";

/** 扇型类型 */
export type FanShape = "circle" | "square" | "ellipse";

/** 漆色定义 */
export type PaintColor = {
  name: string;
  hex: string;
  threeColor: THREE.Color;
};

/** 预定义漆色 */
export const PAINT_COLORS: PaintColor[] = [
  { name: "朱红", hex: "#C44536", threeColor: new THREE.Color(0xc44536) },
  { name: "靛蓝", hex: "#2A4D8F", threeColor: new THREE.Color(0x2a4d8f) },
  { name: "墨黑", hex: "#1A1208", threeColor: new THREE.Color(0x1a1208) },
  { name: "金黄", hex: "#C8820A", threeColor: new THREE.Color(0xc8820a) },
  { name: "翡翠", hex: "#2A6648", threeColor: new THREE.Color(0x2a6648) },
  { name: "赭石", hex: "#8B4513", threeColor: new THREE.Color(0x8b4513) },
  { name: "胭脂", hex: "#9F3E5F", threeColor: new THREE.Color(0x9f3e5f) },
  { name: "雪青", hex: "#6C5B7B", threeColor: new THREE.Color(0x6c5b7b) },
];

/** 装饰类型 */
export type Decoration = {
  border: "none" | "gold" | "silver" | "bronze";
  tassel: "none" | "red" | "gold" | "green";
};

/** 漆液点信息 */
type PaintPoint = {
  uv: THREE.Vector2;
  color: THREE.Color;
};

/**
 * 漆扇 3D 场景
 */
export class QishanScene {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private animationId: number = 0;

  // 扇子组件
  private fanGroup: THREE.Group;
  private fanMesh: THREE.Mesh | null = null;
  private fanHandle: THREE.Mesh | null = null;
  private fanTexture: THREE.CanvasTexture | null = null;

  // 水面
  private waterMesh: THREE.Mesh;
  private waterMaterial: THREE.ShaderMaterial;
  private paintPoints: PaintPoint[] = [];

  // 装饰
  private borderMesh: THREE.Mesh | null = null;
  private tasselMesh: THREE.Group | null = null;

  // 状态
  private currentShape: FanShape = "circle";
  private clock: THREE.Clock;

  /**
   * 初始化场景
   * @param container 容器 DOM 元素
   */
  constructor(container: HTMLElement) {
    // 场景
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1a1208);
    this.scene.fog = new THREE.Fog(0x1a1208, 8, 20);

    // 相机
    this.camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / container.clientHeight,
      0.1,
      100
    );
    this.camera.position.set(0, 2, 6);

    // 渲染器
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // 控制器
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 3;
    this.controls.maxDistance = 12;
    this.controls.maxPolarAngle = Math.PI * 0.85;

    // 灯光
    this.setupLights();

    // 水面
    this.waterMaterial = new THREE.ShaderMaterial({
      vertexShader: waterVertexShader,
      fragmentShader: waterFragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uPaintColor0: { value: new THREE.Color(0, 0, 0) },
        uPaintColor1: { value: new THREE.Color(0, 0, 0) },
        uPaintColor2: { value: new THREE.Color(0, 0, 0) },
        uPaintPoint0: { value: new THREE.Vector2(0.5, 0.5) },
        uPaintPoint1: { value: new THREE.Vector2(0.5, 0.5) },
        uPaintPoint2: { value: new THREE.Vector2(0.5, 0.5) },
        uPaintCount: { value: 0 },
      },
    });
    const waterGeometry = new THREE.PlaneGeometry(4, 4, 64, 64);
    this.waterMesh = new THREE.Mesh(waterGeometry, this.waterMaterial);
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.y = -0.5;
    this.waterMesh.receiveShadow = true;
    this.scene.add(this.waterMesh);

    // 扇子组
    this.fanGroup = new THREE.Group();
    this.fanGroup.position.y = 1;
    this.scene.add(this.fanGroup);

    // 创建初始扇子
    this.setFanShape("circle");

    // 时钟
    this.clock = new THREE.Clock();

    // 窗口大小变化
    window.addEventListener("resize", this.onResize);

    // 开始渲染
    this.animate();
  }

  /** 设置灯光 */
  private setupLights() {
    // 环境光
    const ambient = new THREE.AmbientLight(0xfff5e0, 0.4);
    this.scene.add(ambient);

    // 主方向光
    const dirLight = new THREE.DirectionalLight(0xfff0d0, 0.8);
    dirLight.position.set(5, 8, 5);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 30;
    this.scene.add(dirLight);

    // 点光源（暖色，模拟工坊照明）
    const pointLight = new THREE.PointLight(0xc8820a, 0.6, 15);
    pointLight.position.set(-3, 4, 3);
    this.scene.add(pointLight);
  }

  /** 创建扇面纹理（Canvas） */
  private createFanTexture(): THREE.CanvasTexture {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d")!;
    // 初始底色（宣纸色）
    ctx.fillStyle = "#f9f5ef";
    ctx.fillRect(0, 0, 512, 512);
    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    return texture;
  }

  /** 设置扇型 */
  setFanShape(shape: FanShape) {
    this.currentShape = shape;

    // 移除旧扇子
    if (this.fanMesh) {
      this.fanGroup.remove(this.fanMesh);
      this.fanMesh.geometry.dispose();
      this.fanMesh = null;
    }
    if (this.fanHandle) {
      this.fanGroup.remove(this.fanHandle);
      this.fanHandle.geometry.dispose();
      this.fanHandle = null;
    }

    // 创建扇面纹理
    this.fanTexture = this.createFanTexture();

    // 扇面材质
    const fanMaterial = new THREE.MeshStandardMaterial({
      map: this.fanTexture,
      side: THREE.DoubleSide,
      roughness: 0.7,
      metalness: 0.1,
    });

    // 根据扇型创建几何体
    let fanGeometry: THREE.BufferGeometry;
    if (shape === "circle") {
      fanGeometry = new THREE.CylinderGeometry(1.5, 1.5, 0.05, 64);
      fanGeometry.rotateX(Math.PI / 2);
    } else if (shape === "square") {
      fanGeometry = new THREE.BoxGeometry(2.5, 0.05, 2.5);
    } else {
      // ellipse: 缩放的圆
      fanGeometry = new THREE.CylinderGeometry(1.5, 1.5, 0.05, 64);
      fanGeometry.rotateX(Math.PI / 2);
      fanGeometry.scale(1.3, 1, 0.8);
    }

    this.fanMesh = new THREE.Mesh(fanGeometry, fanMaterial);
    this.fanMesh.castShadow = true;
    this.fanMesh.receiveShadow = true;
    this.fanGroup.add(this.fanMesh);

    // 扇柄
    const handleGeometry = new THREE.CylinderGeometry(0.06, 0.08, 1.5, 16);
    const handleMaterial = new THREE.MeshStandardMaterial({
      color: 0x4a3020,
      roughness: 0.8,
      metalness: 0.2,
    });
    this.fanHandle = new THREE.Mesh(handleGeometry, handleMaterial);
    this.fanHandle.position.y = -1.2;
    this.fanHandle.castShadow = true;
    this.fanGroup.add(this.fanHandle);
  }

  /** 添加漆液点到水面 */
  addPaintPoint(uv: THREE.Vector2, color: THREE.Color) {
    if (this.paintPoints.length >= 3) {
      this.paintPoints.shift();
    }
    this.paintPoints.push({ uv: uv.clone(), color: color.clone() });
    this.updatePaintUniforms();
  }

  /** 更新漆液 uniform */
  private updatePaintUniforms() {
    const count = this.paintPoints.length;
    this.waterMaterial.uniforms.uPaintCount.value = count;
    if (count > 0) {
      this.waterMaterial.uniforms.uPaintPoint0.value.copy(this.paintPoints[0].uv);
      this.waterMaterial.uniforms.uPaintColor0.value.copy(this.paintPoints[0].color);
    }
    if (count > 1) {
      this.waterMaterial.uniforms.uPaintPoint1.value.copy(this.paintPoints[1].uv);
      this.waterMaterial.uniforms.uPaintColor1.value.copy(this.paintPoints[1].color);
    }
    if (count > 2) {
      this.waterMaterial.uniforms.uPaintPoint2.value.copy(this.paintPoints[2].uv);
      this.waterMaterial.uniforms.uPaintColor2.value.copy(this.paintPoints[2].color);
    }
  }

  /** 将水面纹理应用到扇面 */
  applyWaterToFan() {
    if (!this.fanTexture || !this.waterMesh) return;
    // 渲染水面到纹理
    const renderTarget = new THREE.WebGLRenderTarget(512, 512);
    const oldTarget = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(renderTarget);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(oldTarget);

    // 将渲染结果绘制到扇面 Canvas
    const canvas = this.fanTexture.image as HTMLCanvasElement;
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, 512, 512);
    // 读取渲染目标像素
    const pixels = new Uint8Array(512 * 512 * 4);
    this.renderer.readRenderTargetPixels(renderTarget, 0, 0, 512, 512, pixels);
    // 创建 ImageData 并绘制
    const imageData = new ImageData(new Uint8ClampedArray(pixels), 512, 512);
    ctx.putImageData(imageData, 0, 0);
    this.fanTexture.needsUpdate = true;
    renderTarget.dispose();
  }

  /** 清除漆液 */
  clearPaint() {
    this.paintPoints = [];
    this.waterMaterial.uniforms.uPaintCount.value = 0;
  }

  /** 设置装饰 */
  setDecoration(deco: Decoration) {
    // 移除旧边框
    if (this.borderMesh) {
      this.fanGroup.remove(this.borderMesh);
      this.borderMesh.geometry.dispose();
      this.borderMesh = null;
    }
    // 移除旧流苏
    if (this.tasselMesh) {
      this.fanGroup.remove(this.tasselMesh);
      this.tasselMesh = null;
    }

    // 添加边框
    if (deco.border !== "none") {
      const borderColors: Record<string, number> = {
        gold: 0xc8820a,
        silver: 0xc0c0c0,
        bronze: 0xcd7f32,
      };
      const borderGeo =
        this.currentShape === "square"
          ? new THREE.TorusGeometry(1.8, 0.04, 8, 4)
          : new THREE.TorusGeometry(1.55, 0.04, 8, 64);
      const borderMat = new THREE.MeshStandardMaterial({
        color: borderColors[deco.border],
        roughness: 0.3,
        metalness: 0.8,
      });
      this.borderMesh = new THREE.Mesh(borderGeo, borderMat);
      this.fanGroup.add(this.borderMesh);
    }

    // 添加流苏
    if (deco.tassel !== "none") {
      const tasselColors: Record<string, number> = {
        red: 0xc44536,
        gold: 0xc8820a,
        green: 0x2a6648,
      };
      this.tasselMesh = new THREE.Group();
      const tasselMat = new THREE.MeshStandardMaterial({
        color: tasselColors[deco.tassel],
        roughness: 0.9,
      });
      // 流苏由多个小圆柱组成
      for (let i = 0; i < 8; i++) {
        const strand = new THREE.Mesh(
          new THREE.CylinderGeometry(0.01, 0.01, 0.4, 4),
          tasselMat
        );
        strand.position.set(
          (Math.random() - 0.5) * 0.15,
          -2.0 - Math.random() * 0.1,
          0
        );
        strand.rotation.z = (Math.random() - 0.5) * 0.2;
        this.tasselMesh.add(strand);
      }
      this.fanGroup.add(this.tasselMesh);
    }
  }

  /** 获取水面点击 UV 坐标 */
  getWaterUV(event: MouseEvent): THREE.Vector2 | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const mouse = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(mouse, this.camera);
    const intersects = raycaster.intersectObject(this.waterMesh);
    if (intersects.length > 0) {
      return intersects[0].uv ?? null;
    }
    return null;
  }

  /** 下载当前画面为 PNG */
  downloadImage() {
    this.renderer.render(this.scene, this.camera);
    const dataURL = this.renderer.domElement.toDataURL("image/png");
    const link = document.createElement("a");
    link.download = `qishan-${Date.now()}.png`;
    link.href = dataURL;
    link.click();
  }

  /** 窗口大小变化处理 */
  private onResize = () => {
    const container = this.renderer.domElement.parentElement;
    if (!container) return;
    this.camera.aspect = container.clientWidth / container.clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(container.clientWidth, container.clientHeight);
  };

  /** 动画循环 */
  private animate = () => {
    this.animationId = requestAnimationFrame(this.animate);
    const elapsed = this.clock.getElapsedTime();
    this.waterMaterial.uniforms.uTime.value = elapsed;
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  /** 销毁场景，释放资源 */
  dispose() {
    cancelAnimationFrame(this.animationId);
    window.removeEventListener("resize", this.onResize);
    this.controls.dispose();
    this.renderer.dispose();
    if (this.fanMesh) this.fanMesh.geometry.dispose();
    if (this.fanHandle) this.fanHandle.geometry.dispose();
    if (this.borderMesh) this.borderMesh.geometry.dispose();
    this.waterMesh.geometry.dispose();
    this.waterMaterial.dispose();
    if (this.fanTexture) this.fanTexture.dispose();
    const container = this.renderer.domElement.parentElement;
    if (container && container.contains(this.renderer.domElement)) {
      container.removeChild(this.renderer.domElement);
    }
  }
}
```

- [ ] **步骤 2：Commit**

```bash
git add src/components/qishan/qishan-scene.ts
git commit -m "feat: 漆扇 3D 场景类"
```

---

## 任务 4：控制面板 UI

**文件：**
- 创建：`src/components/qishan/qishan-controls.tsx`

- [ ] **步骤 1：创建 src/components/qishan/qishan-controls.tsx**

```tsx
"use client";

/**
 * 漆扇工坊控制面板
 *
 * 根据当前步骤显示不同的控制选项：
 * - Step 1: 选扇型（圆形/方形/椭圆）
 * - Step 2: 调漆色（8 种传统漆色，最多选 3 种）
 * - Step 3: 水拓成纹（提示点击水面 + 清除按钮）
 * - Step 4: 添加装饰（边框 + 流苏）
 * - Step 5: 下载成品
 */

import { FanShape, PAINT_COLORS, PaintColor, Decoration } from "./qishan-scene";

/** 控制面板 Props */
type QishanControlsProps = {
  currentStep: number;
  fanShape: FanShape;
  selectedColors: PaintColor[];
  decoration: Decoration;
  onShapeChange: (shape: FanShape) => void;
  onColorToggle: (color: PaintColor) => void;
  onClearPaint: () => void;
  onApplyWater: () => void;
  onDecorationChange: (deco: Decoration) => void;
  onDownload: () => void;
  onStepChange: (step: number) => void;
};

/** 步骤定义 */
const STEPS = [
  { num: 1, label: "选扇型" },
  { num: 2, label: "调漆色" },
  { num: 3, label: "水拓成纹" },
  { num: 4, label: "添加装饰" },
  { num: 5, label: "下载成品" },
];

export default function QishanControls({
  currentStep,
  fanShape,
  selectedColors,
  decoration,
  onShapeChange,
  onColorToggle,
  onClearPaint,
  onApplyWater,
  onDecorationChange,
  onDownload,
  onStepChange,
}: QishanControlsProps) {
  return (
    <div className="flex h-full flex-col bg-[#1A1208] text-[#F8F0E0]">
      {/* 步骤进度条 */}
      <div className="flex border-b border-[rgba(200,130,10,0.2)] px-4 py-3">
        {STEPS.map((step, idx) => (
          <div key={step.num} className="flex flex-1 items-center">
            <button
              type="button"
              onClick={() => onStepChange(step.num)}
              className={`flex items-center gap-2 text-xs transition-colors ${
                currentStep === step.num
                  ? "text-[#E8A820]"
                  : currentStep > step.num
                    ? "text-[rgba(200,130,10,0.7)]"
                    : "text-[rgba(248,240,224,0.3)]"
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
              <div className="mx-2 h-px flex-1 bg-[rgba(200,130,10,0.15)]" />
            )}
          </div>
        ))}
      </div>

      {/* 步骤内容 */}
      <div className="flex-1 overflow-y-auto p-5">
        {/* Step 1: 选扇型 */}
        {currentStep === 1 && (
          <div className="space-y-4">
            <h3 className="font-serif text-lg font-semibold text-[#E8A820]">选择扇型</h3>
            <div className="grid grid-cols-3 gap-3">
              {([
                { shape: "circle" as FanShape, label: "圆形", icon: "◯" },
                { shape: "square" as FanShape, label: "方形", icon: "▢" },
                { shape: "ellipse" as FanShape, label: "椭圆", icon: "⬭" },
              ]).map((item) => (
                <button
                  key={item.shape}
                  type="button"
                  onClick={() => onShapeChange(item.shape)}
                  className={`flex flex-col items-center gap-2 rounded-lg border p-4 transition-colors ${
                    fanShape === item.shape
                      ? "border-[#C8820A] bg-[rgba(200,130,10,0.15)]"
                      : "border-[rgba(200,130,10,0.2)] hover:border-[rgba(200,130,10,0.5)]"
                  }`}
                >
                  <span className="text-3xl">{item.icon}</span>
                  <span className="text-sm">{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 2: 调漆色 */}
        {currentStep === 2 && (
          <div className="space-y-4">
            <h3 className="font-serif text-lg font-semibold text-[#E8A820]">选择漆色</h3>
            <p className="text-xs text-[#7A6A50]">最多选择 3 种颜色（已选 {selectedColors.length}/3）</p>
            <div className="grid grid-cols-4 gap-3">
              {PAINT_COLORS.map((color) => {
                const isSelected = selectedColors.some((c) => c.name === color.name);
                return (
                  <button
                    key={color.name}
                    type="button"
                    onClick={() => onColorToggle(color)}
                    className={`flex flex-col items-center gap-1 rounded-lg border p-2 transition-colors ${
                      isSelected
                        ? "border-[#E8A820] bg-[rgba(232,168,32,0.15)]"
                        : "border-[rgba(200,130,10,0.2)] hover:border-[rgba(200,130,10,0.5)]"
                    }`}
                  >
                    <span
                      className="h-8 w-8 rounded-full"
                      style={{ backgroundColor: color.hex }}
                    />
                    <span className="text-xs">{color.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 3: 水拓成纹 */}
        {currentStep === 3 && (
          <div className="space-y-4">
            <h3 className="font-serif text-lg font-semibold text-[#E8A820]">水拓成纹</h3>
            <p className="text-sm text-[#7A6A50]">
              在 3D 场景中点击水面，将选中的漆色滴入水中。漆液会自然扩散形成纹理。
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onApplyWater}
                className="rounded border border-[#C8820A] bg-[rgba(200,130,10,0.1)] px-4 py-2 text-sm text-[#E8A820] transition hover:bg-[rgba(200,130,10,0.2)]"
              >
                将水拓应用到扇面
              </button>
              <button
                type="button"
                onClick={onClearPaint}
                className="rounded border border-[rgba(200,130,10,0.3)] px-4 py-2 text-sm text-[#7A6A50] transition hover:text-[#F8F0E0]"
              >
                清除漆液
              </button>
            </div>
          </div>
        )}

        {/* Step 4: 添加装饰 */}
        {currentStep === 4 && (
          <div className="space-y-4">
            <h3 className="font-serif text-lg font-semibold text-[#E8A820]">添加装饰</h3>
            <div>
              <p className="mb-2 text-sm text-[#7A6A50]">边框</p>
              <div className="grid grid-cols-4 gap-2">
                {([
                  { value: "none", label: "无" },
                  { value: "gold", label: "金" },
                  { value: "silver", label: "银" },
                  { value: "bronze", label: "铜" },
                ] as const).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => onDecorationChange({ ...decoration, border: item.value })}
                    className={`rounded border px-3 py-2 text-xs transition-colors ${
                      decoration.border === item.value
                        ? "border-[#E8A820] bg-[rgba(232,168,32,0.15)] text-[#E8A820]"
                        : "border-[rgba(200,130,10,0.2)] text-[#7A6A50]"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-sm text-[#7A6A50]">流苏</p>
              <div className="grid grid-cols-4 gap-2">
                {([
                  { value: "none", label: "无" },
                  { value: "red", label: "红" },
                  { value: "gold", label: "金" },
                  { value: "green", label: "绿" },
                ] as const).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => onDecorationChange({ ...decoration, tassel: item.value })}
                    className={`rounded border px-3 py-2 text-xs transition-colors ${
                      decoration.tassel === item.value
                        ? "border-[#E8A820] bg-[rgba(232,168,32,0.15)] text-[#E8A820]"
                        : "border-[rgba(200,130,10,0.2)] text-[#7A6A50]"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Step 5: 下载成品 */}
        {currentStep === 5 && (
          <div className="space-y-4">
            <h3 className="font-serif text-lg font-semibold text-[#E8A820]">下载成品</h3>
            <p className="text-sm text-[#7A6A50]">
              你的漆扇已完成制作！点击下方按钮下载 PNG 图片。
            </p>
            <button
              type="button"
              onClick={onDownload}
              className="w-full rounded-lg bg-[#C8820A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#E8A820]"
            >
              下载漆扇 PNG
            </button>
          </div>
        )}
      </div>

      {/* 底部导航 */}
      <div className="flex justify-between border-t border-[rgba(200,130,10,0.2)] px-4 py-3">
        <button
          type="button"
          onClick={() => onStepChange(Math.max(1, currentStep - 1))}
          disabled={currentStep === 1}
          className="text-sm text-[#7A6A50] transition hover:text-[#F8F0E0] disabled:opacity-30"
        >
          ← 上一步
        </button>
        <button
          type="button"
          onClick={() => onStepChange(Math.min(5, currentStep + 1))}
          disabled={currentStep === 5}
          className="text-sm text-[#E8A820] transition hover:text-[#F8A820] disabled:opacity-30"
        >
          下一步 →
        </button>
      </div>
    </div>
  );
}
```

- [ ] **步骤 2：Commit**

```bash
git add src/components/qishan/qishan-controls.tsx
git commit -m "feat: 漆扇控制面板 UI"
```

---

## 任务 5：3D 主组件

**文件：**
- 创建：`src/components/qishan/qishan-3d-client.tsx`

- [ ] **步骤 1：创建 src/components/qishan/qishan-3d-client.tsx**

```tsx
"use client";

/**
 * 漆扇 3D 工坊主组件
 *
 * 职责：
 * - 管理 5 步流程状态
 * - 初始化 QishanScene 并挂载到容器
 * - 处理水面点击事件（滴漆）
 * - 协调控制面板与 3D 场景的交互
 */

import { useEffect, useRef, useState } from "react";
import QishanControls from "./qishan-controls";
import {
  QishanScene,
  FanShape,
  PaintColor,
  Decoration,
} from "./qishan-scene";

export default function Qishan3DClient() {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<QishanScene | null>(null);

  const [currentStep, setCurrentStep] = useState(1);
  const [fanShape, setFanShape] = useState<FanShape>("circle");
  const [selectedColors, setSelectedColors] = useState<PaintColor[]>([]);
  const [decoration, setDecoration] = useState<Decoration>({
    border: "none",
    tassel: "none",
  });

  /** 当前选中的漆色索引（用于点击水面时决定用哪个颜色） */
  const colorIndexRef = useRef(0);

  /** 初始化 3D 场景 */
  useEffect(() => {
    if (!containerRef.current) return;
    const scene = new QishanScene(containerRef.current);
    sceneRef.current = scene;

    // 水面点击事件
    const handleWaterClick = (event: MouseEvent) => {
      const uv = scene.getWaterUV(event);
      if (!uv) return;
      // 使用当前选中的漆色
      const colors = selectedColorsRef.current;
      if (colors.length === 0) return;
      const color = colors[colorIndexRef.current % colors.length];
      scene.addPaintPoint(uv, color.threeColor);
      colorIndexRef.current++;
    };

    const canvas = scene.getCanvas();
    canvas.addEventListener("click", handleWaterClick);

    return () => {
      canvas.removeEventListener("click", handleWaterClick);
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  /** selectedColors 的 ref（供事件回调访问最新值） */
  const selectedColorsRef = useRef<PaintColor[]>([]);
  useEffect(() => {
    selectedColorsRef.current = selectedColors;
  }, [selectedColors]);

  /** 切换扇型 */
  function handleShapeChange(shape: FanShape) {
    setFanShape(shape);
    sceneRef.current?.setFanShape(shape);
    // 重新应用装饰
    sceneRef.current?.setDecoration(decoration);
  }

  /** 切换漆色选择 */
  function handleColorToggle(color: PaintColor) {
    setSelectedColors((prev) => {
      const exists = prev.some((c) => c.name === color.name);
      if (exists) {
        return prev.filter((c) => c.name !== color.name);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), color];
      }
      return [...prev, color];
    });
  }

  /** 清除漆液 */
  function handleClearPaint() {
    sceneRef.current?.clearPaint();
  }

  /** 将水拓应用到扇面 */
  function handleApplyWater() {
    sceneRef.current?.applyWaterToFan();
  }

  /** 切换装饰 */
  function handleDecorationChange(deco: Decoration) {
    setDecoration(deco);
    sceneRef.current?.setDecoration(deco);
  }

  /** 下载成品 */
  function handleDownload() {
    sceneRef.current?.downloadImage();
  }

  return (
    <div className="flex h-full w-full">
      {/* 3D 场景容器 */}
      <div ref={containerRef} className="relative flex-1" />

      {/* 控制面板 */}
      <div className="w-80 flex-shrink-0">
        <QishanControls
          currentStep={currentStep}
          fanShape={fanShape}
          selectedColors={selectedColors}
          decoration={decoration}
          onShapeChange={handleShapeChange}
          onColorToggle={handleColorToggle}
          onClearPaint={handleClearPaint}
          onApplyWater={handleApplyWater}
          onDecorationChange={handleDecorationChange}
          onDownload={handleDownload}
          onStepChange={setCurrentStep}
        />
      </div>
    </div>
  );
}
```

- [ ] **步骤 2：在 qishan-scene.ts 中新增 getCanvas 方法**

在 `QishanScene` 类中（`dispose` 方法之前）追加：

```typescript
  /** 获取渲染器 canvas 元素（供外部绑定事件） */
  getCanvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }
```

- [ ] **步骤 3：Commit**

```bash
git add src/components/qishan/qishan-3d-client.tsx src/components/qishan/qishan-scene.ts
git commit -m "feat: 漆扇 3D 主组件"
```

---

## 任务 6：替换页面引用

**文件：**
- 修改：`src/app/qishan/page.tsx`

- [ ] **步骤 1：修改 src/app/qishan/page.tsx**

将整个文件替换为：

```tsx
/**
 * 漆扇工坊页面（3D 版）
 * 功能：使用 three.js 展示 3D 漆扇制作体验
 * 设计说明：
 *   - 使用 Qishan3DClient 组件渲染 three.js 3D 场景
 *   - 完整 5 步流程：选扇型 → 调漆色 → 水拓成纹 → 添加装饰 → 下载成品
 *   - 导航栏 + 工坊内容，全屏沉浸体验
 */

import Navbar from "@/components/layout/navbar";
import Qishan3DClient from "@/components/qishan/qishan-3d-client";

/**
 * QishanPage 组件
 * 功能：漆扇工坊页面，展示 3D 漆扇手工体验
 */
export default function QishanPage() {
  return (
    <main className="min-h-screen bg-[#1A1208] text-[#F8F0E0]">
      <Navbar />
      {/* 工坊内容：高度 = 视口高度 - 导航栏高度（64px） */}
      <section className="h-[calc(100vh-64px)] bg-[#1A1208]">
        <Qishan3DClient />
      </section>
    </main>
  );
}
```

- [ ] **步骤 2：验证页面加载**

访问 `http://localhost:3200/qishan`：
1. 确认 3D 场景加载（看到深色背景和扇子模型）
2. 确认右侧控制面板显示
3. 确认步骤进度条显示 5 步
4. 用鼠标拖动可旋转 3D 场景
5. 滚轮可缩放

- [ ] **步骤 3：Commit**

```bash
git add src/app/qishan/page.tsx
git commit -m "feat: 替换漆扇工坊为 3D 版本"
```

---

## 任务 7：端到端验证

- [ ] **步骤 1：完整流程验证**

1. 访问 `/qishan` → 3D 场景加载，看到扇子模型和水面
2. Step 1：点击"圆形/方形/椭圆" → 扇子模型实时切换形状
3. Step 2：点击漆色 → 色板高亮，可多选（最多 3 种）
4. Step 3：点击 3D 场景中的水面 → 漆色扩散动画 → 点击"将水拓应用到扇面" → 扇面纹理更新
5. Step 4：选择边框和流苏 → 3D 模型上出现装饰
6. Step 5：点击"下载漆扇 PNG" → 浏览器下载图片
7. OrbitControls：鼠标拖动旋转、滚轮缩放正常
8. 步骤切换：上一步/下一步按钮正常工作

- [ ] **步骤 2：Commit 最终验证**

```bash
git add -A
git commit -m "test: 3D 漆扇工坊端到端验证通过"
```

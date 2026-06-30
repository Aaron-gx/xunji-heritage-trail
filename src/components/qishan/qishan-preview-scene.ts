/**
 * 漆扇 3D 预览场景 — 物理真实版 v4
 *
 * 核心改进：
 * 1. 构造函数中创建默认纹理，避免 map:null → 着色器重编译时序问题
 * 2. MeshStandardMaterial + PI 补偿光照（r155+ BRDF 含 1/PI 因子）
 * 3. 扇柄从扇面底部中心延伸到底部 — 物理连接
 * 4. 扇面为薄圆盘，正面有纹理（FrontSide），背面纯色（BackSide）
 * 5. 流苏挂在扇柄底部
 * 6. 折扇扇柄连接到枢轴点（圆心），非折扇连接到扇面底部
 */

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

export type FanType = "round" | "folding" | "oval";
export type FanMaterial = "bamboo" | "sandalwood" | "ebony";

const MATERIAL_COLORS: Record<FanMaterial, { body: number; highlight: number }> = {
  bamboo: { body: 0x8b6914, highlight: 0xc8a030 },
  sandalwood: { body: 0x8b4513, highlight: 0xc47030 },
  ebony: { body: 0x2a1e10, highlight: 0x4a3820 },
};

export class QishanPreviewScene {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private animationId: number = 0;

  private fanGroup: THREE.Group;
  private fanTiltGroup: THREE.Group;
  private fanFront: THREE.Mesh | null = null;
  private fanBack: THREE.Mesh | null = null;
  private fanTexture: THREE.CanvasTexture | null = null;
  private shaftMesh: THREE.Mesh | null = null;
  private tasselGroup: THREE.Group | null = null;

  private currentType: FanType = "round";
  private currentMaterial: FanMaterial = "bamboo";
  private tasselColor: string = "#C8820A";

  private readonly fanCenterY = 0.8;
  private readonly fanRadius = 1.6;
  private readonly shaftLength = 2.0;
  private readonly fanTilt = -0.15;

  constructor(container: HTMLElement) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xf9f5ef);

    this.camera = new THREE.PerspectiveCamera(
      40, container.clientWidth / container.clientHeight, 0.1, 100,
    );
    this.camera.position.set(0, 1.5, 6);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 3;
    this.controls.maxDistance = 12;
    this.controls.maxPolarAngle = Math.PI * 0.85;
    this.controls.target.set(0, 0.3, 0);

    // 灯光 — Three.js r155+ Lambert BRDF 含 1/PI 因子
    // 需要将光强乘以 PI 才能获得原始颜色
    // AmbientLight(PI*0.85) + DirectionalLight(PI*0.15) → 受光面 100% 原色，背光面 85% 原色
    this.scene.add(new THREE.AmbientLight(0xffffff, Math.PI * 0.85));
    const dirLight = new THREE.DirectionalLight(0xffffff, Math.PI * 0.15);
    dirLight.position.set(4, 8, 4);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.left = -5;
    dirLight.shadow.camera.right = 5;
    dirLight.shadow.camera.top = 5;
    dirLight.shadow.camera.bottom = -5;
    dirLight.shadow.bias = -0.0005;
    this.scene.add(dirLight);

    const groundGeo = new THREE.PlaneGeometry(20, 20);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0xeae0d0, roughness: 0.95 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -2.5;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // 创建默认纹理 — 确保材质从一开始就包含纹理采样器
    const defaultCanvas = document.createElement("canvas");
    defaultCanvas.width = 64;
    defaultCanvas.height = 64;
    const dctx = defaultCanvas.getContext("2d")!;
    dctx.fillStyle = "#F5EDD8";
    dctx.fillRect(0, 0, 64, 64);
    this.fanTexture = new THREE.CanvasTexture(defaultCanvas);
    this.fanTexture.colorSpace = THREE.SRGBColorSpace;
    this.fanTexture.needsUpdate = true;

    this.fanGroup = new THREE.Group();
    this.scene.add(this.fanGroup);

    this.fanTiltGroup = new THREE.Group();
    this.fanTiltGroup.rotation.x = this.fanTilt;
    this.fanGroup.add(this.fanTiltGroup);

    this.rebuildFan();

    window.addEventListener("resize", this.onResize);
    this.animate();
  }

  setFanTexture(canvas: HTMLCanvasElement) {
    if (this.fanTexture) this.fanTexture.dispose();
    this.fanTexture = new THREE.CanvasTexture(canvas);
    this.fanTexture.colorSpace = THREE.SRGBColorSpace;
    this.fanTexture.needsUpdate = true;
    this.fanTexture.wrapS = THREE.ClampToEdgeWrapping;
    this.fanTexture.wrapT = THREE.ClampToEdgeWrapping;
    this.fanTexture.minFilter = THREE.LinearFilter;
    this.fanTexture.magFilter = THREE.LinearFilter;

    if (this.fanFront) {
      const mat = this.fanFront.material as THREE.MeshStandardMaterial;
      mat.map = this.fanTexture;
      mat.color = new THREE.Color(0xffffff);
      mat.needsUpdate = true;
    }
  }

  setFanType(type: FanType) {
    if (this.currentType === type) return;
    this.currentType = type;
    this.rebuildFan();
  }

  setMaterial(material: FanMaterial) {
    if (this.currentMaterial === material) return;
    this.currentMaterial = material;
    this.rebuildFan();
  }

  setTasselColor(hex: string) {
    this.tasselColor = hex;
    this.rebuildTassel();
  }

  /**
   * 创建扇面几何体
   * CircleGeometry 的 UV 映射天然将圆心映射到 (0.5, 0.5)，
   * 圆周映射到半径 0.5 的圆上，完美匹配 2D 圆形画布。
   */
  private createFanGeometry(): THREE.BufferGeometry {
    let geo: THREE.BufferGeometry;
    if (this.currentType === "round") {
      geo = new THREE.CircleGeometry(this.fanRadius, 64);
    } else if (this.currentType === "folding") {
      geo = new THREE.CircleGeometry(this.fanRadius, 64, Math.PI * 0.15, Math.PI * 0.7);
    } else {
      geo = new THREE.CircleGeometry(this.fanRadius, 64);
      geo.scale(1.0, 0.78, 1.0);
      // 椭圆扇：自定义椭圆形 UV 映射，匹配 2D 椭圆绘制区域
      // CircleGeometry 默认 UV 是圆形（圆心 0.5,0.5 半径 0.5），scale 不改变 UV，
      // 导致 3D 圆形采样区比 2D 椭圆大，边缘显示背景色。
      // 这里将 UV 改为椭圆形：texRadiusX=0.42, texRadiusY=0.48，
      // 与 drawFanOnCanvas 中椭圆扇的 rx=0.42*512, ry=0.48*512 完全匹配。
      const posAttr = geo.attributes.position;
      const uvAttr = geo.attributes.uv;
      const texRadiusX = 0.42;
      const texRadiusY = 0.48;
      const ovalScaleY = 0.78;
      for (let i = 0; i < posAttr.count; i++) {
        const x = posAttr.getX(i);
        const y = posAttr.getY(i);
        // 归一化到 [-1, 1]（还原 scale 影响，得到原始圆上的 cos/sin）
        const nx = x / this.fanRadius;
        const ny = y / (this.fanRadius * ovalScaleY);
        uvAttr.setXY(i, 0.5 + texRadiusX * nx, 0.5 + texRadiusY * ny);
      }
      uvAttr.needsUpdate = true;
    }
    return geo;
  }

  private getShaftTopY(): number {
    if (this.currentType === "folding") {
      return this.fanCenterY;
    } else if (this.currentType === "oval") {
      return this.fanCenterY - this.fanRadius * 0.78;
    } else {
      return this.fanCenterY - this.fanRadius;
    }
  }

  private rebuildFan() {
    [this.fanFront, this.fanBack, this.shaftMesh].forEach(m => {
      if (m) {
        this.fanTiltGroup.remove(m);
        m.geometry.dispose();
      }
    });
    this.fanFront = null;
    this.fanBack = null;
    this.shaftMesh = null;

    const mc = MATERIAL_COLORS[this.currentMaterial];

    // ── 扇面正面（有纹理）──
    const frontGeo = this.createFanGeometry();
    const frontMat = new THREE.MeshStandardMaterial({
      map: this.fanTexture,
      color: 0xffffff,
      side: THREE.FrontSide,
      roughness: 0.4,
      metalness: 0.05,
    });
    this.fanFront = new THREE.Mesh(frontGeo, frontMat);
    this.fanFront.castShadow = true;
    this.fanFront.receiveShadow = true;
    this.fanFront.position.y = this.fanCenterY;
    this.fanTiltGroup.add(this.fanFront);

    // ── 扇面背面（纯色）──
    const backGeo = this.createFanGeometry();
    const backMat = new THREE.MeshStandardMaterial({
      color: mc.body,
      side: THREE.BackSide,
      roughness: 0.8,
      metalness: 0.05,
    });
    this.fanBack = new THREE.Mesh(backGeo, backMat);
    this.fanBack.position.y = this.fanCenterY;
    this.fanBack.position.z = -0.003;
    this.fanTiltGroup.add(this.fanBack);

    // ── 扇柄 ── 从扇面连接点延伸到底部
    const shaftTopY = this.getShaftTopY();
    const shaftBottomY = shaftTopY - this.shaftLength;
    const shaftGeo = new THREE.CylinderGeometry(0.04, 0.055, this.shaftLength, 16);
    const shaftMat = new THREE.MeshStandardMaterial({
      color: mc.body,
      roughness: 0.65,
      metalness: 0.15,
    });
    this.shaftMesh = new THREE.Mesh(shaftGeo, shaftMat);
    this.shaftMesh.position.y = (shaftTopY + shaftBottomY) / 2;
    this.shaftMesh.castShadow = true;
    this.fanTiltGroup.add(this.shaftMesh);

    // ── 流苏 ──
    this.rebuildTassel();
  }

  private rebuildTassel() {
    if (this.tasselGroup) {
      this.fanTiltGroup.remove(this.tasselGroup);
      this.tasselGroup.traverse(obj => {
        if (obj instanceof THREE.Mesh) obj.geometry.dispose();
      });
      this.tasselGroup = null;
    }

    const shaftBottomY = this.getShaftTopY() - this.shaftLength;
    const tasselTopY = shaftBottomY;

    const color = new THREE.Color(this.tasselColor);
    const tasselMat = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
    this.tasselGroup = new THREE.Group();

    const ringGeo = new THREE.TorusGeometry(0.04, 0.008, 8, 16);
    const ring = new THREE.Mesh(ringGeo, tasselMat);
    ring.position.y = tasselTopY;
    ring.rotation.x = Math.PI / 2;
    this.tasselGroup.add(ring);

    for (let i = 0; i < 8; i++) {
      const strand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.006, 0.006, 0.4, 4),
        tasselMat,
      );
      strand.position.set(
        (Math.random() - 0.5) * 0.1,
        tasselTopY - 0.2 - Math.random() * 0.05,
        0,
      );
      strand.rotation.z = (Math.random() - 0.5) * 0.12;
      this.tasselGroup.add(strand);
    }

    this.fanTiltGroup.add(this.tasselGroup);
  }

  download3DImage() {
    this.renderer.render(this.scene, this.camera);
    const dataURL = this.renderer.domElement.toDataURL("image/png");
    const link = document.createElement("a");
    link.download = `qishan-3d-${Date.now()}.png`;
    link.href = dataURL;
    link.click();
  }

  get3DCanvas(): HTMLCanvasElement {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement;
  }

  private onResize = () => {
    const container = this.renderer.domElement.parentElement;
    if (!container) return;
    this.camera.aspect = container.clientWidth / container.clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(container.clientWidth, container.clientHeight);
  };

  private animate = () => {
    this.animationId = requestAnimationFrame(this.animate);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    cancelAnimationFrame(this.animationId);
    window.removeEventListener("resize", this.onResize);
    this.controls.dispose();
    this.renderer.dispose();
    [this.fanFront, this.fanBack, this.shaftMesh].forEach(m => {
      if (m) m.geometry.dispose();
    });
    if (this.tasselGroup) {
      this.tasselGroup.traverse(obj => {
        if (obj instanceof THREE.Mesh) obj.geometry.dispose();
      });
    }
    if (this.fanTexture) this.fanTexture.dispose();
    const container = this.renderer.domElement.parentElement;
    if (container && container.contains(this.renderer.domElement)) {
      container.removeChild(this.renderer.domElement);
    }
  }
}

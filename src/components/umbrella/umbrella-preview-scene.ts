/**
 * 油纸伞 3D 预览场景 — 物理真实版 v4
 *
 * 核心改进：
 * 1. 构造函数中创建默认纹理，避免 map:null → 着色器重编译时序问题
 * 2. MeshLambertMaterial + PI 补偿光照（r155+ BRDF 含 1/PI 因子）
 * 3. 伞柄从底部弯钩穿过伞面中心到顶珠 — 物理连接
 * 4. 穹顶使用 SphereGeometry 截取，正确的球面弧度
 * 5. 径向 UV 映射，完美匹配 2D 圆形画布
 * 6. 伞骨从顶珠辐射到伞面边缘
 * 7. 外侧有纹理，内侧纯色（BackSide）
 */

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

export type UmbrellaType = "classic" | "pagoda" | "flat";

/** 伞型参数：半径、穹顶高度（占半径比例）、伞柄总长度 */
const UMBRELLA_PARAMS: Record<UmbrellaType, { radius: number; domeRatio: number; shaftLength: number }> = {
  classic: { radius: 2.0, domeRatio: 0.45, shaftLength: 3.0 },
  pagoda: { radius: 1.8, domeRatio: 0.75, shaftLength: 3.2 },
  flat: { radius: 2.2, domeRatio: 0.2, shaftLength: 2.8 },
};

export class UmbrellaPreviewScene {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private animationId: number = 0;

  private umbrellaGroup: THREE.Group;
  private canopyOuter: THREE.Mesh | null = null;
  private canopyInner: THREE.Mesh | null = null;
  private canopyTexture: THREE.CanvasTexture | null = null;
  private shaftMesh: THREE.Mesh | null = null;
  private hookMesh: THREE.Mesh | null = null;
  private finialMesh: THREE.Mesh | null = null;
  private bonesGroup: THREE.Group | null = null;

  private currentType: UmbrellaType = "classic";
  private currentBones: number = 12;
  private oilApplied: boolean = false;
  private baseColor: string = "#F5EDD8";

  constructor(container: HTMLElement) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xf9f5ef);

    this.camera = new THREE.PerspectiveCamera(
      40, container.clientWidth / container.clientHeight, 0.1, 100,
    );
    this.camera.position.set(0, 2.5, 6.5);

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
    this.controls.maxDistance = 15;
    this.controls.maxPolarAngle = Math.PI * 0.85;
    this.controls.target.set(0, 0.8, 0);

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

    // 地面
    const groundGeo = new THREE.PlaneGeometry(20, 20);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0xeae0d0, roughness: 0.95 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -2.5;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // 创建默认纹理 — 确保材质从一开始就包含纹理采样器
    // 避免 map:null → 后续设置 map 时着色器重编译的时序问题
    const defaultCanvas = document.createElement("canvas");
    defaultCanvas.width = 64;
    defaultCanvas.height = 64;
    const dctx = defaultCanvas.getContext("2d")!;
    dctx.fillStyle = this.baseColor;
    dctx.fillRect(0, 0, 64, 64);
    this.canopyTexture = new THREE.CanvasTexture(defaultCanvas);
    this.canopyTexture.colorSpace = THREE.SRGBColorSpace;
    this.canopyTexture.needsUpdate = true;

    this.umbrellaGroup = new THREE.Group();
    this.scene.add(this.umbrellaGroup);

    // 初始构建
    this.rebuildUmbrella();

    window.addEventListener("resize", this.onResize);
    this.animate();
  }

  setUmbrellaTexture(canvas: HTMLCanvasElement) {
    if (this.canopyTexture) this.canopyTexture.dispose();
    this.canopyTexture = new THREE.CanvasTexture(canvas);
    this.canopyTexture.colorSpace = THREE.SRGBColorSpace;
    this.canopyTexture.needsUpdate = true;
    this.canopyTexture.wrapS = THREE.ClampToEdgeWrapping;
    this.canopyTexture.wrapT = THREE.ClampToEdgeWrapping;
    this.canopyTexture.minFilter = THREE.LinearFilter;
    this.canopyTexture.magFilter = THREE.LinearFilter;

    if (this.canopyOuter) {
      const mat = this.canopyOuter.material as THREE.MeshLambertMaterial;
      mat.map = this.canopyTexture;
      mat.color = new THREE.Color(0xffffff);
      mat.needsUpdate = true;
    }
  }

  setUmbrellaType(type: UmbrellaType) {
    if (this.currentType === type) return;
    this.currentType = type;
    this.rebuildUmbrella();
  }

  setBones(n: number) {
    if (this.currentBones === n) return;
    this.currentBones = n;
    this.rebuildBones();
  }

  setOilApplied(applied: boolean) {
    this.oilApplied = applied;
    if (this.canopyOuter) {
      const mat = this.canopyOuter.material as THREE.MeshLambertMaterial;
      // MeshLambertMaterial 没有 roughness/metalness，用 emissive 模拟桐油光泽
      mat.emissive = applied ? new THREE.Color(0x2a1a00) : new THREE.Color(0x000000);
      mat.emissiveIntensity = applied ? 0.3 : 0;
      mat.needsUpdate = true;
    }
  }

  setBaseColor(color: string) {
    this.baseColor = color;
    if (this.canopyInner) {
      const mat = this.canopyInner.material as THREE.MeshStandardMaterial;
      const c = new THREE.Color(color);
      c.multiplyScalar(0.6);
      mat.color = c;
      mat.needsUpdate = true;
    }
  }

  /**
   * 创建穹顶几何体 — 使用 SphereGeometry 截取球冠
   *
   * 数学推导：
   *   θ = 2 * atan(domeHeight / radius)
   *   R = radius / sin(θ)
   *   平移 -R*cos(theta) 使底部到 y=0
   *
   * UV 映射：径向映射，匹配 2D 圆形画布
   *   极点 → 画布中心 (0.5, 0.5)
   *   边缘 → 画布圆周 (半径 0.48)
   */
  private createCanopyGeometry(radius: number, domeHeight: number, segments: number): THREE.BufferGeometry {
    const ratio = domeHeight / radius;
    const theta = 2 * Math.atan(ratio);
    const R = radius / Math.sin(theta);

    const geo = new THREE.SphereGeometry(
      R,
      segments,
      Math.max(segments / 2, 16),
      0, Math.PI * 2,
      0, theta,
    );

    geo.translate(0, -R * Math.cos(theta), 0);

    // 径向 UV 映射
    const posAttr = geo.attributes.position;
    const uvAttr = geo.attributes.uv;
    const texRadius = 0.48;

    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);

      const distFromAxis = Math.sqrt(x * x + z * z);
      const azimuth = Math.atan2(z, x);
      const radial = radius > 0 ? Math.min(distFromAxis / radius, 1) : 0;

      const u = 0.5 + texRadius * radial * Math.cos(azimuth);
      const v = 0.5 - texRadius * radial * Math.sin(azimuth);

      uvAttr.setXY(i, u, v);
    }
    uvAttr.needsUpdate = true;

    return geo;
  }

  /** 完整重建伞 */
  private rebuildUmbrella() {
    // 清除旧部件
    [this.canopyOuter, this.canopyInner, this.shaftMesh, this.hookMesh, this.finialMesh].forEach(m => {
      if (m) {
        this.umbrellaGroup.remove(m);
        m.geometry.dispose();
      }
    });
    this.canopyOuter = null;
    this.canopyInner = null;
    this.shaftMesh = null;
    this.hookMesh = null;
    this.finialMesh = null;

    if (this.bonesGroup) {
      this.umbrellaGroup.remove(this.bonesGroup);
      this.bonesGroup.traverse(obj => {
        if (obj instanceof THREE.Mesh) obj.geometry.dispose();
      });
      this.bonesGroup = null;
    }

    const params = UMBRELLA_PARAMS[this.currentType];
    const radius = params.radius;
    const domeHeight = radius * params.domeRatio;
    const segments = Math.max(this.currentBones * 4, 48);

    // ── 伞面外侧（有纹理）── MeshLambertMaterial 简单光照模型
    const outerGeo = this.createCanopyGeometry(radius, domeHeight, segments);
    const outerMat = new THREE.MeshLambertMaterial({
      map: this.canopyTexture,
      color: 0xffffff,
      side: THREE.FrontSide,
    });
    this.canopyOuter = new THREE.Mesh(outerGeo, outerMat);
    this.canopyOuter.castShadow = true;
    this.canopyOuter.receiveShadow = true;
    this.canopyOuter.position.y = 0;
    this.umbrellaGroup.add(this.canopyOuter);

    // ── 伞面内侧（纯色，无纹理）──
    const innerGeo = this.createCanopyGeometry(radius * 0.97, domeHeight * 0.95, segments);
    const innerColor = new THREE.Color(this.baseColor);
    innerColor.multiplyScalar(0.6);
    const innerMat = new THREE.MeshStandardMaterial({
      color: innerColor,
      side: THREE.BackSide,
      roughness: 0.85,
      metalness: 0.02,
    });
    this.canopyInner = new THREE.Mesh(innerGeo, innerMat);
    this.canopyInner.position.y = 0;
    this.umbrellaGroup.add(this.canopyInner);

    // ── 伞柄（主轴）── 从底部弯钩到伞顶，穿过伞面中心
    const shaftTop = domeHeight + 0.05;
    const shaftBottom = -params.shaftLength;
    const shaftLen = shaftTop - shaftBottom;
    const shaftGeo = new THREE.CylinderGeometry(0.05, 0.06, shaftLen, 16);
    const shaftMat = new THREE.MeshStandardMaterial({
      color: 0x8b6020,
      roughness: 0.65,
      metalness: 0.15,
    });
    this.shaftMesh = new THREE.Mesh(shaftGeo, shaftMat);
    this.shaftMesh.position.y = (shaftTop + shaftBottom) / 2;
    this.shaftMesh.castShadow = true;
    this.umbrellaGroup.add(this.shaftMesh);

    // ── 底部弯钩 ── J 形弯钩
    const hookGeo = new THREE.TorusGeometry(0.18, 0.045, 8, 16, Math.PI * 1.4);
    const hookMat = new THREE.MeshStandardMaterial({
      color: 0x8b6020,
      roughness: 0.65,
      metalness: 0.15,
    });
    this.hookMesh = new THREE.Mesh(hookGeo, hookMat);
    this.hookMesh.position.set(0, shaftBottom, 0);
    this.hookMesh.rotation.x = Math.PI / 2;
    this.hookMesh.castShadow = true;
    this.umbrellaGroup.add(this.hookMesh);

    // ── 顶珠 ── 伞柄最顶端
    const finialGeo = new THREE.SphereGeometry(0.08, 16, 16);
    const finialMat = new THREE.MeshStandardMaterial({
      color: 0xc8820a,
      roughness: 0.25,
      metalness: 0.8,
    });
    this.finialMesh = new THREE.Mesh(finialGeo, finialMat);
    this.finialMesh.position.y = shaftTop + 0.03;
    this.finialMesh.castShadow = true;
    this.umbrellaGroup.add(this.finialMesh);

    // ── 伞骨 ──
    this.rebuildBones();

    this.umbrellaGroup.position.y = 0.8;
  }

  /** 重建伞骨 */
  private rebuildBones() {
    if (this.bonesGroup) {
      this.umbrellaGroup.remove(this.bonesGroup);
      this.bonesGroup.traverse(obj => {
        if (obj instanceof THREE.Mesh) obj.geometry.dispose();
      });
      this.bonesGroup = null;
    }

    const params = UMBRELLA_PARAMS[this.currentType];
    const radius = params.radius;
    const domeHeight = radius * params.domeRatio;
    const bones = this.currentBones;

    this.bonesGroup = new THREE.Group();
    const boneMat = new THREE.MeshStandardMaterial({
      color: 0x6b4810,
      roughness: 0.6,
      metalness: 0.2,
    });

    for (let i = 0; i < bones; i++) {
      const angle = (i / bones) * Math.PI * 2;
      const endX = Math.cos(angle) * radius;
      const endZ = Math.sin(angle) * radius;

      const startX = 0, startY = domeHeight + 0.02, startZ = 0;
      const endY = 0;
      const dx = endX - startX;
      const dy = endY - startY;
      const dz = endZ - startZ;
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz);

      const boneGeo = new THREE.CylinderGeometry(0.012, 0.015, len, 4);
      const bone = new THREE.Mesh(boneGeo, boneMat);
      bone.position.set((startX + endX) / 2, (startY + endY) / 2, (startZ + endZ) / 2);

      const dir = new THREE.Vector3(dx, dy, dz).normalize();
      const up = new THREE.Vector3(0, 1, 0);
      const quat = new THREE.Quaternion().setFromUnitVectors(up, dir);
      bone.quaternion.copy(quat);
      bone.castShadow = true;
      this.bonesGroup.add(bone);
    }

    this.umbrellaGroup.add(this.bonesGroup);
  }

  download3DImage() {
    this.renderer.render(this.scene, this.camera);
    const dataURL = this.renderer.domElement.toDataURL("image/png");
    const link = document.createElement("a");
    link.download = `umbrella-3d-${Date.now()}.png`;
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
    [this.canopyOuter, this.canopyInner, this.shaftMesh, this.hookMesh, this.finialMesh].forEach(m => {
      if (m) m.geometry.dispose();
    });
    if (this.bonesGroup) {
      this.bonesGroup.traverse(obj => {
        if (obj instanceof THREE.Mesh) obj.geometry.dispose();
      });
    }
    if (this.canopyTexture) this.canopyTexture.dispose();
    const container = this.renderer.domElement.parentElement;
    if (container && container.contains(this.renderer.domElement)) {
      container.removeChild(this.renderer.domElement);
    }
  }
}

/**
 * 战役还原播放器组件
 * 功能：交互式历史战役动画还原，支持步骤播放、互动答题、评分
 * 核心特性：
 *   1. 基于真实地图的战役过程动画
 *   2. 互动节点：选择题或地图标注题
 *   3. 速度控制（1x/2x）
 *   4. 评分系统（基于地理距离/选择正确性）
 * 设计说明：采用"步骤驱动"架构，每一步对应一个战役阶段
 */

"use client";

import "leaflet/dist/leaflet.css";
import L, { LatLngExpression, LeafletMouseEvent } from "leaflet";
import { useEffect, useMemo, useRef, useState } from "react";
import { battleBySlug, type BattleInteraction, type BattlePoint, type BattleStep } from "@/lib/data/battles";
import { gcj02ToWgs84, wgs84ToGcj02 } from "@/lib/geo/coordinate";
import { haversineDistanceKm } from "@/lib/geo/distance";

/** 地理坐标点类型 */
type Point = { lat: number; lng: number };
/** 瓦片坐标系模式 */
type TileMode = "gcj02" | "wgs84";

const tileLayers = [
  {
    url: "https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=7&x={x}&y={y}&z={z}",
    subdomains: ["1", "2", "3", "4"],
    attribution: "地图数据 © 高德地图",
  },
  {
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    subdomains: ["a", "b", "c"],
    attribution: "地图数据",
  },
];

/**
 * 页面配色方案
 * 设计说明：使用 CSS 变量实现主题一致性，便于统一调整视觉风格
 * 颜色语义：gold=主色、red=敌方、blue=我方、green=正确/成功
 */
const pageStyle = {
  "--battle-bg": "#F9F5EF", // 背景色
  "--battle-panel": "#FFFFFF", // 面板背景
  "--battle-panel2": "#F2ECE2", // 次级面板
  "--battle-map": "#E8EFEF", // 地图底色
  "--battle-gold": "#C07B1A", // 主色（金色）
  "--battle-gold2": "#8C5510", // 主色深色
  "--battle-red": "#B33A3A", // 敌方（红色）
  "--battle-blue": "#2C5F6F", // 我方（蓝色）
  "--battle-green": "#1A6B5A", // 正确/成功（绿色）
  "--battle-text": "#18120E", // 主文本
  "--battle-text2": "#7A6E64", // 次文本
  "--battle-muted": "#9A8E83", // 辅助文本
  "--battle-border": "rgba(24,18,14,0.1)", // 边框色
} as React.CSSProperties;

function toDisplayPoint(point: Point, tileMode: TileMode) {
  return tileMode === "gcj02" ? wgs84ToGcj02(point) : point;
}

function toStoredPoint(point: Point, tileMode: TileMode) {
  return tileMode === "gcj02" ? gcj02ToWgs84(point) : point;
}

function toLatLng(point: Point, tileMode: TileMode): LatLngExpression {
  const displayPoint = toDisplayPoint(point, tileMode);
  return [displayPoint.lat, displayPoint.lng];
}

/** 批量转换路线坐标到当前瓦片坐标系 */
function routeLatLngs(points: BattlePoint[], tileMode: TileMode) {
  return points.map((point) => toLatLng(point, tileMode));
}

/**
 * 根据进度百分比计算路线上的插值位置
 * 设计说明：实现敌军位置沿路线平滑移动的动画效果
 * @param progress 0-1 之间的进度值
 * @returns 路线上对应位置的坐标
 */
function routePointAt(points: BattlePoint[], progress: number): Point {
  if (points.length === 0) return { lat: 0, lng: 0 };
  if (points.length === 1) return points[0];

  // 限制 progress 在 0-1 范围内
  const safeProgress = Math.max(0, Math.min(1, progress));
  // 计算当前所在的线段索引
  const segment = Math.min(points.length - 2, Math.floor(safeProgress * (points.length - 1)));
  // 计算在线段内的插值比例
  const segmentProgress = safeProgress * (points.length - 1) - segment;
  const start = points[segment];
  const end = points[segment + 1];

  // 线性插值计算当前位置
  return {
    lat: start.lat + (end.lat - start.lat) * segmentProgress,
    lng: start.lng + (end.lng - start.lng) * segmentProgress,
  };
}

/** 计算步骤索引对应的进度百分比 */
function stepPercent(stepIndex: number, total: number) {
  if (total <= 1) return 100;
  return Math.round((stepIndex / (total - 1)) * 100);
}

/** 创建带标签的标记图标 */
function markerIcon(label: string, color: string, extra = "") {
  return L.divIcon({
    className: "battle-marker",
    html: `<span style="display:flex;align-items:center;gap:6px;border:1px solid rgba(255,255,255,.45);background:${color};color:#fff;border-radius:3px;padding:5px 9px;font-size:12px;box-shadow:0 10px 24px rgba(0,0,0,.35);white-space:nowrap">${extra}${label}</span>`,
    iconAnchor: [10, 10],
  });
}

/**
 * 创建脉冲动画标记图标
 * 设计说明：用于标识当前活跃的事件位置，视觉上更醒目
 */
function pulseIcon(label: string, color: string) {
  return L.divIcon({
    className: "battle-pulse-marker",
    html: `<span style="position:relative;display:flex;align-items:center;gap:6px;background:${color};border:1px solid rgba(255,255,255,.52);color:#fff;border-radius:999px;padding:6px 12px;font-size:12px;box-shadow:0 0 0 8px rgba(200,146,26,.12),0 14px 30px rgba(0,0,0,.42);white-space:nowrap">${label}</span>`,
    iconAnchor: [10, 10],
  });
}

/** 判断互动节点是否为选择题类型 */
function isChoiceInteraction(interaction: BattleInteraction | undefined) {
  return interaction?.type === "choice" || interaction?.type === "quick";
}

/**
 * 判断是否可以揭晓互动节点
 * 设计说明：选择题需要先选择一个选项，地图标注题需要先点击地图
 */
function canRevealInteraction(interaction: BattleInteraction | undefined, selectedPoint: Point | null, selectedChoice: string) {
  if (!interaction) return true;
  return isChoiceInteraction(interaction) ? Boolean(selectedChoice) : Boolean(selectedPoint);
}

/**
 * 计算互动节点得分
 * 设计说明：
 *   - 选择题：答对 100 分，答错 40 分（鼓励参与）
 *   - 地图标点题：基于 Haversine 距离计算，越近分越高
 *   - 距离阈值：20km 内满分，60km 内 85 分，120km 内 70 分，超过 120km 最低 30 分
 */
function scoreForInteraction(interaction: BattleInteraction | undefined, selectedPoint: Point | null, selectedChoice: string) {
  if (!interaction) return 0;
  if (isChoiceInteraction(interaction)) return selectedChoice === interaction.answer ? 100 : 40;
  if (!selectedPoint || !("target" in interaction)) return 0;

  // 使用 Haversine 公式计算球面距离
  const distance = haversineDistanceKm(selectedPoint, interaction.target);
  if (distance <= 20) return 100; // 非常精确
  if (distance <= 60) return 85;  // 较精确
  if (distance <= 120) return 70; // 一般
  return Math.max(30, Math.round(65 - distance / 10)); // 距离越远分越低，但保底 30 分
}

function Dot({ color }: { color: "red" | "blue" | "gold" }) {
  const colorMap = {
    red: "bg-[var(--battle-red)]",
    blue: "bg-[var(--battle-blue)]",
    gold: "bg-[var(--battle-gold)]",
  };
  return <span className={`mt-1 h-2 w-2 flex-none rounded-full ${colorMap[color]}`} />;
}

function eventDot(step: BattleStep, index: number): "red" | "blue" | "gold" {
  if (step.id === "advance" || step.id === "trap") return "red";
  if (step.id === "assault" || step.id === "fight" || step.id === "victory") return "blue";
  return index % 3 === 0 ? "gold" : "blue";
}

function InteractionModal({
  interaction,
  selectedPoint,
  selectedChoice,
  revealed,
  onChoice,
  onReveal,
  onSkip,
  onContinue,
}: {
  interaction: BattleInteraction;
  selectedPoint: Point | null;
  selectedChoice: string;
  revealed: boolean;
  onChoice: (value: string) => void;
  onReveal: () => void;
  onSkip: () => void;
  onContinue: () => void;
}) {
  const canReveal = canRevealInteraction(interaction, selectedPoint, selectedChoice);
  const needsMapClick = !isChoiceInteraction(interaction);
  const score = revealed ? scoreForInteraction(interaction, selectedPoint, selectedChoice) : 0;
  const pointDistance = selectedPoint && "target" in interaction
    ? Math.round(haversineDistanceKm(selectedPoint, interaction.target) * 10) / 10
    : null;

  return (
    <div
      className={`absolute inset-0 z-[470] flex px-4 ${
        needsMapClick && !revealed
          ? "pointer-events-none items-end justify-center pb-5"
          : "items-center justify-center bg-[rgba(249,245,239,0.58)] backdrop-blur-sm"
      }`}
    >
      <section className="pointer-events-auto w-full max-w-xl overflow-hidden rounded-lg border border-[var(--battle-border)] bg-[var(--battle-panel)] shadow-[0_24px_70px_rgba(24,18,14,0.18)]">
        <header className="flex items-center gap-3 border-b border-[var(--battle-border)] bg-[rgba(200,146,26,0.08)] px-5 py-4">
          <span className="rounded border border-[rgba(200,146,26,0.4)] px-2 py-1 text-[10px] tracking-[0.18em] text-[var(--battle-gold2)]">
            互动节点
          </span>
          <h2 className="font-serif text-lg font-semibold text-[var(--battle-text)]">{interaction.title}</h2>
        </header>

        <div className="px-5 py-5">
          <p className="border-l-2 border-[var(--battle-border)] pl-3 text-sm leading-7 text-[var(--battle-text2)]">
            {interaction.prompt}
          </p>

          {isChoiceInteraction(interaction) ? (
            <div className="mt-5 grid gap-2">
              {interaction.choices.map((choice) => {
                const selected = selectedChoice === choice.value;
                const correct = revealed && choice.value === interaction.answer;
                const wrong = revealed && selected && choice.value !== interaction.answer;

                return (
                  <button
                    key={choice.value}
                    type="button"
                    onClick={() => onChoice(choice.value)}
                    className={`rounded border px-4 py-3 text-left text-sm leading-6 transition ${
                      correct
                        ? "border-[var(--battle-green)] bg-[rgba(61,153,80,0.16)] text-[var(--battle-green)]"
                        : wrong
                        ? "border-[var(--battle-red)] bg-[rgba(192,57,43,0.12)] text-[var(--battle-red)]"
                        : selected
                        ? "border-[var(--battle-gold2)] bg-[rgba(200,146,26,0.12)] text-[var(--battle-gold2)]"
                    : "border-[var(--battle-border)] bg-white text-[var(--battle-text2)] hover:border-[var(--battle-gold)] hover:text-[var(--battle-text)]"
                    }`}
                  >
                    {choice.label}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="mt-5 rounded-lg border border-[var(--battle-border)] bg-[#F9F5EF] px-4 py-3 text-sm text-[var(--battle-text2)]">
              {selectedPoint
                ? `已标注：${selectedPoint.lat.toFixed(4)}，${selectedPoint.lng.toFixed(4)}`
                : "请直接点击地图完成标注。"}
            </div>
          )}

          {revealed ? (
            <div className="mt-5 rounded border border-[rgba(200,146,26,0.22)] bg-[rgba(200,146,26,0.06)] p-4">
              <p className="text-sm font-medium text-[var(--battle-gold2)]">历史揭晓</p>
              <p className="mt-2 text-sm leading-7 text-[var(--battle-text2)]">{interaction.reveal}</p>
              {pointDistance !== null ? (
                <p className="mt-2 text-sm text-[var(--battle-gold2)]">你的标注误差约 {pointDistance} 公里。</p>
              ) : null}
              <div className="mt-4 flex items-center gap-4">
                <div>
                  <div className="font-mono text-3xl text-[var(--battle-gold2)]">+{score}</div>
                  <div className="text-xs text-[var(--battle-muted)]">本题积分</div>
                </div>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[rgba(24,18,14,0.08)]">
                  <div className="h-full rounded-full bg-[var(--battle-gold)] transition-all" style={{ width: `${score}%` }} />
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <footer className="flex justify-end gap-2 px-5 pb-5">
          <button
            type="button"
            onClick={onSkip}
            className="rounded border border-[var(--battle-border)] px-4 py-2 text-sm text-[var(--battle-text2)] transition hover:border-[var(--battle-text2)]"
          >
            跳过
          </button>
          {revealed ? (
            <button
              type="button"
              onClick={onContinue}
              className="rounded bg-[rgba(200,146,26,0.22)] px-5 py-2 text-sm text-[var(--battle-gold2)] transition hover:bg-[rgba(200,146,26,0.34)]"
            >
              继续
            </button>
          ) : (
            <button
              type="button"
              disabled={!canReveal}
              onClick={onReveal}
              className={`rounded px-5 py-2 text-sm transition ${
                canReveal
                  ? "bg-[rgba(200,146,26,0.22)] text-[var(--battle-gold2)] hover:bg-[rgba(200,146,26,0.34)]"
                  : "border border-[var(--battle-border)] text-[var(--battle-muted)]"
              }`}
            >
              揭晓
            </button>
          )}
        </footer>
      </section>
    </div>
  );
}

/**
 * BattlePlayer 组件 - 战役还原播放器
 * 功能：交互式历史战役动画还原
 * 状态管理：
 *   - introOpen: 开场介绍页是否显示
 *   - stepIndex: 当前步骤索引
 *   - selectedPoint: 用户在地图上标注的点
 *   - selectedChoice: 用户选择的选择题选项
 *   - revealed: 互动节点是否已揭晓
 *   - finished: 战役是否已播放完毕
 *   - isPlaying: 是否正在自动播放
 *   - speed: 播放速度（1x 或 2x）
 *   - motionFrame: 动画帧计数器（用于脉冲动画）
 *   - scores: 每个互动节点的得分数组
 */
export default function BattlePlayer({ slug }: { slug?: string }) {
  const battle = useMemo(() => battleBySlug(slug), [slug]);
  const [introOpen, setIntroOpen] = useState(true); // 开场页
  const [stepIndex, setStepIndex] = useState(0); // 当前步骤
  const [selectedPoint, setSelectedPoint] = useState<Point | null>(null); // 地图标注点
  const [selectedChoice, setSelectedChoice] = useState(""); // 选择题答案
  const [revealed, setRevealed] = useState(false); // 是否揭晓答案
  const [finished, setFinished] = useState(false); // 是否播放完毕
  const [isPlaying, setIsPlaying] = useState(false); // 自动播放状态
  const [speed, setSpeed] = useState(1); // 播放速度
  const [motionFrame, setMotionFrame] = useState(0); // 动画帧（脉冲效果）
  const [scores, setScores] = useState<number[]>([]); // 得分记录
  const mapContainerRef = useRef<HTMLDivElement>(null); // 地图容器引用
  const mapRef = useRef<L.Map | null>(null); // Leaflet 地图实例
  const routeLayerRef = useRef<L.LayerGroup | null>(null); // 路线图层组
  const markerLayerRef = useRef<L.LayerGroup | null>(null); // 标记图层组
  const clickMarkerRef = useRef<L.Marker | null>(null); // 用户点击标记
  const tileModeRef = useRef<TileMode>("gcj02"); // 瓦片坐标系（ref 用于事件回调）
  const stepIndexRef = useRef(stepIndex); // 步骤索引（ref 用于事件回调）
  const revealedRef = useRef(revealed); // 揭晓状态（ref 用于事件回调）
  const [tileMode, setTileMode] = useState<TileMode>("gcj02"); // 瓦片坐标系（state 用于渲染）

  // 派生状态：当前步骤、互动节点、进度百分比、已展示步骤、总分
  const currentStep = battle.steps[stepIndex];
  const interaction = currentStep.interaction;
  const progress = stepPercent(stepIndex, battle.steps.length);
  const visibleSteps = battle.steps.slice(0, stepIndex + 1);
  const totalScore = scores.reduce((sum, item) => sum + item, 0);

  // 同步 state 到 ref，确保事件回调中能读取最新值
  useEffect(() => {
    stepIndexRef.current = stepIndex;
    revealedRef.current = revealed;
  }, [revealed, stepIndex]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: toLatLng(battle.center, tileModeRef.current),
      zoom: battle.zoom,
      minZoom: 5,
      maxZoom: 15,
      attributionControl: false,
      zoomControl: false,
      inertia: true,
      inertiaDeceleration: 2600,
      worldCopyJump: false,
    });

    const primaryLayer = L.tileLayer(tileLayers[0].url, {
      attribution: tileLayers[0].attribution,
      subdomains: tileLayers[0].subdomains,
      maxZoom: 18,
    }).addTo(map);

    const backupLayer = L.tileLayer(tileLayers[1].url, {
      attribution: tileLayers[1].attribution,
      subdomains: tileLayers[1].subdomains,
      maxZoom: 18,
    });

    primaryLayer.on("tileerror", () => {
      if (!map.hasLayer(backupLayer)) {
        tileModeRef.current = "wgs84";
        setTileMode("wgs84");
        backupLayer.addTo(map);
      }
    });

    routeLayerRef.current = L.layerGroup().addTo(map);
    markerLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    window.setTimeout(() => {
      if (!mapRef.current || !mapContainerRef.current) return;
      mapRef.current.invalidateSize();
      const bounds = L.latLngBounds(routeLatLngs(battle.routes.enemyAdvance, tileModeRef.current));
      if (bounds.isValid()) {
        mapRef.current.fitBounds(bounds, { padding: [70, 70], maxZoom: battle.zoom });
      }
    }, 300);

    map.on("click", (event: LeafletMouseEvent) => {
      const activeInteraction = battle.steps[stepIndexRef.current]?.interaction;
      if (!activeInteraction || isChoiceInteraction(activeInteraction) || revealedRef.current) return;
      setSelectedPoint(toStoredPoint({ lat: event.latlng.lat, lng: event.latlng.lng }, tileModeRef.current));
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [battle]);

  /**
   * 自动播放逻辑
   * 设计说明：
   *   - 开场页或播放完毕时不自动前进
   *   - 遇到互动节点时暂停，等待用户操作
   *   - 1x 速度每步 2.2 秒，2x 速度每步 1.2 秒
   */
  useEffect(() => {
    if (introOpen || finished || !isPlaying) return;
    if (interaction && !revealed) {
      setIsPlaying(false); // 遇到互动节点时暂停自动播放
      return;
    }

    const timer = window.setTimeout(() => {
      goNext();
    }, speed === 1 ? 2200 : 1200);

    return () => window.clearTimeout(timer);
  }, [finished, interaction, introOpen, isPlaying, revealed, speed, stepIndex]);

  /**
   * 脉冲动画帧计数器
   * 设计说明：用于地图标记的脉冲动画效果，帧率随速度调整
   */
  useEffect(() => {
    if (introOpen || finished || !isPlaying) return;

    const timer = window.setInterval(() => {
      setMotionFrame((current) => current + 1);
    }, speed === 1 ? 180 : 100); // 1x 约 5.5fps，2x 约 10fps

    return () => window.clearInterval(timer);
  }, [finished, introOpen, isPlaying, speed]);

  /**
   * 地图图层更新（根据步骤索引逐步显示内容）
   * 设计说明：
   *   - 每次步骤变化时清除并重建所有图层，保证数据一致性
   *   - 使用 stepIndex 条件控制每个阶段显示哪些标记和路线
   *   - motionFrame 驱动敌军位置的平滑移动动画
   */
  useEffect(() => {
    const map = mapRef.current;
    const routeLayer = routeLayerRef.current;
    const markerLayer = markerLayerRef.current;
    if (!map || !routeLayer || !markerLayer) return;

    // 清除旧图层
    routeLayer.clearLayers();
    markerLayer.clearLayers();

    const blue = "#2C5F6F";
    const red = "#B33A3A";
    const gold = "#C07B1A";
    const qiaogou = { lat: 39.324, lng: 113.985 };
    const xiaozhai = { lat: 39.35, lng: 114.07 };
    const routePulse = (motionFrame % 12) / 12;

    L.marker(toLatLng(battle.points.lingqiu, tileMode), {
      icon: markerIcon("灵丘方向", "rgba(122,110,100,.92)"),
    }).addTo(markerLayer);

    L.marker(toLatLng(xiaozhai, tileMode), {
      icon: markerIcon("小寨村附近", "rgba(122,110,100,.88)"),
    }).addTo(markerLayer);

    L.marker(toLatLng(qiaogou, tileMode), {
      icon: markerIcon("乔沟主战场", "rgba(24,18,14,.92)", "◎ "),
    }).addTo(markerLayer);

    L.circleMarker(toLatLng(battle.points.pingxingguan, tileMode), {
      radius: 7,
      color: gold,
      weight: 2,
      fillColor: "#F9F5EF",
      fillOpacity: 0.85,
    }).addTo(markerLayer);

    L.marker(toLatLng(battle.points.pingxingguan, tileMode), {
      icon: markerIcon("平型关关口", "rgba(24,18,14,.92)", "✦ "),
    }).addTo(markerLayer);

    L.polyline(routeLatLngs(battle.routes.enemyAdvance, tileMode), {
      color: "rgba(24,18,14,.34)",
      weight: 3,
      opacity: 0.72,
      dashArray: "8 8",
    }).addTo(routeLayer);

    if (stepIndex >= 0) {
      L.circle(toLatLng(battle.points.ambushNorth, tileMode), {
        radius: 1700,
        color: blue,
        weight: 1,
        fillColor: blue,
        fillOpacity: 0.08,
      }).addTo(routeLayer);
      L.circle(toLatLng(battle.points.ambushSouth, tileMode), {
        radius: 1600,
        color: blue,
        weight: 1,
        fillColor: blue,
        fillOpacity: 0.06,
      }).addTo(routeLayer);
    }

    if (stepIndex >= 1) {
      L.polyline(routeLatLngs(battle.routes.northAmbush, tileMode), {
        color: blue,
        weight: 4,
        opacity: 0.86,
        dashArray: "10 6",
      }).addTo(routeLayer);
      L.polyline(routeLatLngs(battle.routes.southAmbush, tileMode), {
        color: blue,
        weight: 4,
        opacity: 0.78,
        dashArray: "10 6",
      }).addTo(routeLayer);
      L.marker(toLatLng(battle.points.ambushNorth, tileMode), {
        icon: markerIcon("685团北侧设伏", "rgba(44,95,111,.92)"),
      }).addTo(markerLayer);
      L.marker(toLatLng(battle.points.ambushSouth, tileMode), {
        icon: markerIcon("686团南侧设伏", "rgba(44,95,111,.86)"),
      }).addTo(markerLayer);
    }

    if (stepIndex >= 2) {
      L.marker(toLatLng({ lat: 39.355, lng: 113.9 }, tileMode), {
        icon: markerIcon("115师指挥所", "rgba(192,123,26,.94)"),
      }).addTo(markerLayer);
    }

    if (stepIndex >= 3) {
      const baseProgress = stepIndex === 3 ? 0.28 : stepIndex === 4 ? 0.62 : stepIndex === 5 ? 0.88 : 1;
      const stageSpan = stepIndex === 3 ? 0.26 : stepIndex === 4 ? 0.18 : stepIndex === 5 ? 0.1 : 0;
      const advanceProgress = Math.min(1, baseProgress + routePulse * stageSpan);
      const enemyPosition = routePointAt(battle.routes.enemyAdvance, advanceProgress);
      const segment = Math.min(
        battle.routes.enemyAdvance.length - 2,
        Math.floor(advanceProgress * (battle.routes.enemyAdvance.length - 1)),
      );
      const visibleEnemyRoute = [
        ...battle.routes.enemyAdvance.slice(0, segment + 1),
        { name: "日军车队当前位置", ...enemyPosition },
      ];

      L.polyline(routeLatLngs(visibleEnemyRoute, tileMode), {
        color: red,
        weight: 5,
        opacity: 0.88,
        dashArray: "12 8",
      }).addTo(routeLayer);
      L.marker(toLatLng(enemyPosition, tileMode), {
        icon: pulseIcon(stepIndex >= 4 ? "日军主力进入乔沟" : "日军车队行进中", "rgba(179,58,58,.94)"),
      }).addTo(markerLayer);
    }

    if (stepIndex >= 4) {
      L.circle(toLatLng(qiaogou, tileMode), {
        radius: 4300,
        color: blue,
        weight: 2,
        fillColor: blue,
        fillOpacity: 0.04,
        dashArray: "12 8",
      }).addTo(routeLayer);
    }

    if (stepIndex >= 5) {
      L.polyline(routeLatLngs([battle.points.ambushNorth, { name: "乔沟夹击点", ...qiaogou }], tileMode), {
        color: blue,
        weight: 6,
        opacity: 0.95,
      }).addTo(routeLayer);
      L.polyline(routeLatLngs([battle.points.ambushSouth, { name: "乔沟夹击点", ...qiaogou }], tileMode), {
        color: blue,
        weight: 6,
        opacity: 0.88,
      }).addTo(routeLayer);
      L.marker(toLatLng(qiaogou, tileMode), {
        icon: pulseIcon("两翼夹击", "rgba(192,123,26,.95)"),
      }).addTo(markerLayer);
    }

    if (stepIndex >= 6) {
      [
        { lat: 39.326, lng: 113.99 },
        { lat: 39.318, lng: 114.005 },
        { lat: 39.337, lng: 113.965 },
        { lat: 39.31, lng: 113.982 },
      ].forEach((point) => {
        L.marker(toLatLng(point, tileMode), {
          icon: L.divIcon({
            className: "battle-burst",
            html: '<span style="font-size:22px;filter:drop-shadow(0 8px 10px rgba(0,0,0,.35))">✹</span>',
            iconAnchor: [10, 10],
          }),
        }).addTo(markerLayer);
      });
    }

    if (stepIndex >= 7) {
      L.polyline(routeLatLngs(battle.routes.withdrawal, tileMode), {
        color: gold,
        weight: 4,
        opacity: 0.88,
        dashArray: "6 8",
      }).addTo(routeLayer);
      L.marker(toLatLng(battle.points.withdrawal, tileMode), {
        icon: markerIcon("撤出方向", "rgba(200,146,26,.9)"),
      }).addTo(markerLayer);
    }

    if (revealed && interaction && "target" in interaction) {
      L.marker(toLatLng(interaction.target, tileMode), {
        icon: pulseIcon("历史位置", "rgba(61,153,80,.95)"),
      }).addTo(markerLayer);
    }
  }, [battle, interaction, motionFrame, revealed, stepIndex, tileMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (selectedPoint) {
      const icon = pulseIcon("你的标注", "rgba(42,102,52,.95)");
      if (!clickMarkerRef.current) {
        clickMarkerRef.current = L.marker(toLatLng(selectedPoint, tileMode), { icon }).addTo(map);
      } else {
        clickMarkerRef.current.setIcon(icon);
        clickMarkerRef.current.setLatLng(toLatLng(selectedPoint, tileMode));
      }
    } else if (clickMarkerRef.current) {
      clickMarkerRef.current.remove();
      clickMarkerRef.current = null;
    }
  }, [selectedPoint, tileMode]);

  /** 记录当前互动节点的得分 */
  function recordScore() {
    if (!interaction) return;
    const score = scoreForInteraction(interaction, selectedPoint, selectedChoice);
    setScores((items) => {
      const next = items.slice();
      next[stepIndex] = score;
      return next;
    });
  }

  /** 前进到下一步骤 */
  function goNext() {
    if (interaction && !revealed) return; // 互动节点未揭晓时不能前进
    if (stepIndex >= battle.steps.length - 1) {
      setFinished(true); // 最后一步完成
      setIsPlaying(false);
      return;
    }
    setStepIndex((current) => current + 1);
    setSelectedPoint(null);
    setSelectedChoice("");
    setRevealed(false);
    setMotionFrame(0);
  }

  /** 重新开始战役还原 */
  function restart() {
    setIntroOpen(true);
    setStepIndex(0);
    setSelectedPoint(null);
    setSelectedChoice("");
    setRevealed(false);
    setFinished(false);
    setIsPlaying(false);
    setSpeed(1);
    setScores([]);
  }

  /** 揭晓互动节点答案并记录得分 */
  function revealInteraction() {
    recordScore();
    setRevealed(true);
  }

  /** 跳过互动节点（得分为 0） */
  function skipInteraction() {
    setScores((items) => {
      const next = items.slice();
      next[stepIndex] = 0;
      return next;
    });
    setRevealed(true);
  }

  return (
    <main className="relative h-screen overflow-hidden bg-[var(--battle-bg)] text-[var(--battle-text)]" style={pageStyle}>
      <style jsx global>{`
        .battle-marker,
        .battle-pulse-marker,
        .battle-burst {
          background: transparent;
          border: 0;
        }
        .battle-burst {
          color: var(--battle-gold2);
          animation: battle-flash 0.8s ease-in-out infinite alternate;
        }
        .leaflet-tile-pane {
          filter: sepia(0.16) saturate(0.9) brightness(1.02) contrast(0.96);
        }
        .leaflet-container {
          background: var(--battle-map);
          font-family: inherit;
        }
        @keyframes battle-flash {
          from { transform: scale(0.85); opacity: 0.55; }
          to { transform: scale(1.22); opacity: 1; }
        }
      `}</style>

      {introOpen ? (
        <section className="absolute inset-0 z-[520] flex flex-col items-center justify-center bg-[radial-gradient(circle_at_50%_42%,rgba(192,123,26,0.16),rgba(249,245,239,0.98)_62%)] px-6 text-center">
          <h1 className="font-serif text-6xl font-black tracking-[0.08em] text-[var(--battle-text)] sm:text-8xl">
            {battle.name}
          </h1>
          <div className="my-8 h-px w-56 bg-gradient-to-r from-transparent via-[var(--battle-gold)] to-transparent" />
          <p className="text-lg tracking-[0.18em] text-[var(--battle-text)]">战役还原 · {battle.date}</p>
          <p className="mt-3 text-sm tracking-[0.18em] text-[var(--battle-muted)]">{battle.location} · 真实地图演示</p>
          <button
            type="button"
            onClick={() => {
              setIntroOpen(false);
              setIsPlaying(true);
            }}
            className="mt-10 rounded-full bg-[var(--battle-text)] px-8 py-3 text-sm tracking-[0.12em] text-[var(--battle-bg)] transition hover:bg-[var(--battle-gold)]"
          >
            开始还原
          </button>
        </section>
      ) : null}

      <header className="absolute inset-x-0 top-0 z-[450] flex h-12 items-center border-b border-[var(--battle-border)] bg-white/92 px-5 backdrop-blur">
        <a href="/" className="mr-5 rounded-full border border-[var(--battle-border)] bg-white px-3 py-1.5 text-xs text-[var(--battle-text2)] transition hover:border-[var(--battle-text)] hover:text-[var(--battle-text)]">
          返回首页
        </a>
        <a href="/play" className="mr-6 rounded-full bg-[var(--battle-text)] px-3 py-1.5 text-xs text-[var(--battle-bg)] transition hover:bg-[var(--battle-gold)]">
          返回专题
        </a>
        <a href="/battles" className="mr-6 flex items-center gap-2">
          <img src="/logo.png" alt="寻迹" className="h-6 w-6 rounded-full object-cover" />
          <span className="font-serif text-base font-bold tracking-[0.18em] text-[var(--battle-gold2)]">寻迹</span>
        </a>
        <div className="min-w-0 flex-1 truncate text-sm tracking-[0.08em] text-[var(--battle-text2)]">
          {battle.name} · {battle.date} · {battle.location}
        </div>
        <div className="flex items-center gap-3">
          <span className="rounded border border-[var(--battle-border)] px-3 py-1 font-mono text-xs text-[var(--battle-text2)]">
            {currentStep.time}
          </span>
          <span className="rounded border border-[rgba(200,146,26,0.32)] bg-[rgba(200,146,26,0.12)] px-3 py-1 text-xs text-[var(--battle-gold2)]">
            {currentStep.title}
          </span>
        </div>
      </header>

      <section className="absolute inset-x-0 bottom-[100px] top-12 grid lg:grid-cols-[1fr_320px]">
        <div className="relative overflow-hidden bg-[var(--battle-map)]">
          <div className="pointer-events-none absolute inset-0 z-[410] bg-[linear-gradient(rgba(200,146,26,0.045)_1px,transparent_1px),linear-gradient(90deg,rgba(200,146,26,0.045)_1px,transparent_1px)] bg-[length:80px_80px]" />
          <div className="pointer-events-none absolute inset-0 z-[411] bg-[radial-gradient(circle_at_35%_45%,rgba(42,102,52,0.1),transparent_44%),radial-gradient(circle_at_72%_60%,rgba(249,245,239,0.16),transparent_50%)]" />
          <div ref={mapContainerRef} className="h-full w-full" />

          <div className="absolute left-5 top-5 z-[430] max-w-sm rounded-lg border border-white/80 bg-white/92 p-4 shadow-[0_18px_45px_rgba(24,18,14,0.12)] backdrop-blur">
            <p className="text-[10px] tracking-[0.22em] text-[var(--battle-gold)]">当前战况</p>
            <h2 className="mt-2 font-serif text-2xl font-semibold text-[var(--battle-text)]">{currentStep.title}</h2>
            <p className="mt-2 text-sm leading-7 text-[var(--battle-text2)]">{currentStep.narration}</p>
            <p className="mt-3 border-l-2 border-[var(--battle-gold)] pl-3 text-xs leading-6 text-[var(--battle-muted)]">
              主战场按灵丘方向、小寨村附近、乔沟主战场、平型关关口的空间关系还原。
            </p>
          </div>

          <div className="absolute bottom-5 left-5 z-[430] rounded-lg border border-white/80 bg-white/90 p-3 text-xs text-[var(--battle-text2)] shadow-[0_12px_30px_rgba(24,18,14,0.1)] backdrop-blur">
            <div className="mb-2 text-[10px] tracking-[0.2em] text-[var(--battle-gold)]">图例</div>
            <div className="space-y-1.5">
              <div><span className="mr-2 inline-block h-2 w-4 rounded-sm bg-[var(--battle-red)]" />推进路线</div>
              <div><span className="mr-2 inline-block h-2 w-4 rounded-sm bg-[var(--battle-blue)]" />伏击阵地</div>
              <div><span className="mr-2 inline-block h-2 w-4 rounded-sm bg-[var(--battle-gold)]" />撤出方向</div>
            </div>
          </div>

          {interaction && !revealed ? (
            <InteractionModal
              interaction={interaction}
              selectedPoint={selectedPoint}
              selectedChoice={selectedChoice}
              revealed={revealed}
              onChoice={setSelectedChoice}
              onReveal={revealInteraction}
              onSkip={skipInteraction}
              onContinue={goNext}
            />
          ) : null}

          {interaction && revealed ? (
            <InteractionModal
              interaction={interaction}
              selectedPoint={selectedPoint}
              selectedChoice={selectedChoice}
              revealed={revealed}
              onChoice={setSelectedChoice}
              onReveal={revealInteraction}
              onSkip={skipInteraction}
              onContinue={goNext}
            />
          ) : null}

          {finished ? (
            <section className="absolute inset-0 z-[500] flex items-center justify-center bg-[rgba(249,245,239,0.62)] px-4 backdrop-blur-sm">
              <div className="w-full max-w-2xl overflow-hidden rounded-lg border border-[var(--battle-border)] bg-white shadow-[0_30px_90px_rgba(24,18,14,0.18)]">
                <header className="border-b border-[var(--battle-border)] bg-[rgba(200,146,26,0.08)] px-6 py-5">
                  <h2 className="font-serif text-3xl font-bold text-[var(--battle-gold2)]">{battle.name}</h2>
                  <p className="mt-1 text-sm text-[var(--battle-text2)]">战役还原完成 · {battle.date}</p>
                </header>
                <div className="px-6 py-5">
                  <div className="grid gap-3 sm:grid-cols-3">
                    {battle.result.stats.map((item) => (
                      <div key={item} className="rounded-lg border border-[var(--battle-border)] bg-[#F9F5EF] p-4 text-sm leading-6 text-[var(--battle-text)]">
                        {item}
                      </div>
                    ))}
                  </div>
                  <p className="mt-5 text-sm leading-7 text-[var(--battle-text2)]">{battle.result.meaning}</p>
                  <div className="mt-5 flex items-center gap-4 rounded border border-[rgba(200,146,26,0.22)] bg-[rgba(200,146,26,0.06)] p-4">
                    <div className="font-mono text-5xl text-[var(--battle-gold2)]">{totalScore}</div>
                    <div>
                      <div className="text-sm text-[var(--battle-text)]">战术总积分</div>
                      <div className="mt-1 text-xs text-[var(--battle-muted)]">已完成 {scores.filter((item) => item !== undefined).length} 个互动节点</div>
                    </div>
                  </div>
                </div>
                <footer className="flex justify-end gap-3 px-6 pb-6">
                  <button type="button" onClick={restart} className="rounded border border-[var(--battle-border)] px-5 py-2 text-sm text-[var(--battle-text2)]">
                    重新还原
                  </button>
                  <a href="/play" className="rounded bg-[rgba(200,146,26,0.22)] px-5 py-2 text-sm text-[var(--battle-gold2)]">
                    返回专题
                  </a>
                </footer>
              </div>
            </section>
          ) : null}
        </div>

        <aside className="hidden border-l border-[var(--battle-border)] bg-white/95 lg:flex lg:flex-col">
          <section className="border-b border-[rgba(200,146,26,0.08)] p-4">
            <p className="mb-3 text-[10px] tracking-[0.22em] text-[var(--battle-muted)]">战役信息</p>
            <div className="space-y-2 text-sm">
              <div className="flex gap-3"><span className="w-12 flex-none text-[var(--battle-muted)]">日期</span><span className="text-[var(--battle-text)]">{battle.date}</span></div>
              <div className="flex gap-3"><span className="w-12 flex-none text-[var(--battle-muted)]">地点</span><span className="text-[var(--battle-text)]">{battle.location}</span></div>
              <div className="flex gap-3"><span className="w-12 flex-none text-[var(--battle-muted)]">我军</span><span className="text-[var(--battle-text)]">八路军第115师</span></div>
              <div className="flex gap-3"><span className="w-12 flex-none text-[var(--battle-muted)]">日军</span><span className="text-[var(--battle-text)]">第5师团一部</span></div>
            </div>
          </section>

          <section className="border-b border-[rgba(200,146,26,0.08)] p-4">
            <p className="mb-3 text-[10px] tracking-[0.22em] text-[var(--battle-muted)]">兵力对比</p>
            <div className="space-y-4">
              <div>
                <div className="mb-1 flex justify-between text-xs"><span>日军</span><span className="font-mono text-[var(--battle-red)]">约 3000 人</span></div>
                <div className="h-1 overflow-hidden rounded bg-[rgba(24,18,14,0.08)]"><div className="h-full w-[55%] rounded bg-[var(--battle-red)]" /></div>
              </div>
              <div>
                <div className="mb-1 flex justify-between text-xs"><span>八路军</span><span className="font-mono text-[var(--battle-blue)]">约 6000 人</span></div>
                <div className="h-1 overflow-hidden rounded bg-[rgba(24,18,14,0.08)]"><div className="h-full w-[85%] rounded bg-[var(--battle-blue)]" /></div>
              </div>
            </div>
          </section>

          <section className="min-h-0 flex-1 p-4">
            <p className="mb-3 text-[10px] tracking-[0.22em] text-[var(--battle-muted)]">战役实时动态</p>
            <div className="h-full space-y-3 overflow-y-auto pr-1">
              {visibleSteps.map((step, index) => (
                <article key={step.id} className="flex gap-3 border-b border-[rgba(200,146,26,0.08)] pb-3">
                  <span className="w-11 flex-none font-mono text-[10px] text-[var(--battle-muted)]">{step.time}</span>
                  <Dot color={eventDot(step, index)} />
                  <p className="text-xs leading-6 text-[var(--battle-text2)]">{step.narration}</p>
                </article>
              ))}
            </div>
          </section>
        </aside>
      </section>

      <footer className="absolute inset-x-0 bottom-0 z-[450] h-[100px] border-t border-[var(--battle-border)] bg-white/94 px-6 py-4 backdrop-blur">
        <div className="mb-3 flex items-center gap-4">
          <div className="w-20 font-mono text-2xl text-[var(--battle-gold2)]">{currentStep.time}</div>
          <div className="min-w-0 flex-1 font-serif text-sm text-[var(--battle-text)]">{currentStep.title}</div>
          <button
            type="button"
            onClick={() => setIsPlaying((value) => !value)}
            className={`h-8 w-8 rounded border text-sm transition ${
              isPlaying
                ? "border-[var(--battle-gold2)] bg-[rgba(200,146,26,0.18)] text-[var(--battle-gold2)]"
                : "border-[var(--battle-border)] text-[var(--battle-gold)]"
            }`}
            title="播放或暂停"
          >
            {isPlaying ? "Ⅱ" : "▶"}
          </button>
          <button type="button" onClick={restart} className="h-8 w-8 rounded border border-[var(--battle-border)] text-sm text-[var(--battle-gold)]" title="重置">
            ↺
          </button>
          <button
            type="button"
            onClick={() => setSpeed((value) => (value === 1 ? 2 : 1))}
            className="h-8 rounded border border-[var(--battle-border)] px-3 font-mono text-xs text-[var(--battle-text2)]"
          >
            {speed}×
          </button>
        </div>
        <div className="relative h-2 cursor-pointer overflow-hidden rounded-full bg-[rgba(24,18,14,0.08)]">
          <div className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[var(--battle-gold)] to-[var(--battle-gold2)] transition-all" style={{ width: `${progress}%` }} />
          <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${battle.steps.length}, minmax(0, 1fr))` }}>
            {battle.steps.map((step, index) => (
              <button
                key={step.id}
                type="button"
                onClick={() => {
                  setStepIndex(index);
                  setSelectedPoint(null);
                  setSelectedChoice("");
                  setRevealed(false);
                  setFinished(false);
                  setMotionFrame(0);
                }}
                className="border-r border-[rgba(200,146,26,0.22)] last:border-r-0"
                title={step.title}
              />
            ))}
          </div>
        </div>
      </footer>
    </main>
  );
}

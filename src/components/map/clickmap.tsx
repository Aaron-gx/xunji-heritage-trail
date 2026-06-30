/**
 * 核心交互地图组件
 * 功能：基于 Leaflet 的中国地图，支持用户点击标注、展示正确位置、连线对比
 * 核心难点：
 *   1. GCJ-02 与 WGS-84 坐标系转换（高德地图使用 GCJ-02，标准 GPS 使用 WGS-84）
 *   2. 地图瓦片切换（高德瓦片加载失败时自动降级到 OpenStreetMap）
 *   3. 响应式标记管理（selected/correct/extraPoints 变化时更新图层）
 */

"use client";

import "leaflet/dist/leaflet.css";
import L, { LatLngBoundsExpression, LatLngExpression, LeafletMouseEvent } from "leaflet";
import { useEffect, useRef, useState } from "react";
import { gcj02ToWgs84, wgs84ToGcj02 } from "@/lib/geo/coordinate";

/** 地理坐标点（存储时使用 WGS-84） */
type Point = { lat: number; lng: number };
/** 瓦片坐标系模式：gcj02 用于高德瓦片，wgs84 用于 OpenStreetMap */
type TileMode = "gcj02" | "wgs84";

/** 组件 Props 类型 */
type ClickMapProps = {
  selected?: Point | null; // 用户选择的点（待验证）
  correct?: Point | null; // 正确答案点（验证后显示）
  extraPoints?: Array<{ point: Point; label: string; color?: string }>; // 额外标记点（如历史战役位置）
  onSelect?: (point: Point) => void; // 用户点击地图时的回调（返回存储坐标）
  readonly?: boolean; // 是否只读模式（禁用点击交互）
  heightClass?: string; // 高度 Tailwind 类名
  showHint?: boolean; // 是否显示操作提示
};

// 中国中心坐标，使用 GCJ-02 转换后适配高德瓦片
const chinaCenter = wgs84ToGcj02({ lat: 35.8617, lng: 104.1954 });

/**
 * 瓦片图层配置
 * 设计说明：准备两套瓦片源，高德作为主瓦片（中文标注友好），OSM 作为备用
 * 高德瓦片在海外可能受限，OSM 是国际通用方案
 */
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
 * 地图标记图标定义
 * 设计说明：使用 L.divIcon 替代默认 Marker，可自定义 HTML 样式
 * selectedIcon - 用户选择点（蓝色）
 * correctIcon - 正确答案点（绿色，稍大）
 */
const selectedIcon = L.divIcon({
  className: "xunji-map-marker",
  html: '<span style="display:block;width:24px;height:24px;border-radius:9999px;border:4px solid #fff;background:#2C5F6F;box-shadow:0 10px 15px rgba(0,0,0,.25)"></span>',
  iconAnchor: [12, 12],
  iconSize: [24, 24],
});

const correctIcon = L.divIcon({
  className: "xunji-map-marker",
  html: '<span style="display:block;width:28px;height:28px;border-radius:9999px;border:4px solid #fff;background:#52C41A;box-shadow:0 10px 15px rgba(0,0,0,.25)"></span>',
  iconAnchor: [14, 14],
  iconSize: [28, 28],
});

/** 动态颜色的额外标记点图标（如历史事件位置） */
function extraIcon(color = "#C07B1A") {
  return L.divIcon({
    className: "xunji-map-marker",
    html: `<span style="display:block;width:24px;height:24px;border-radius:9999px;border:4px solid #fff;background:${color};box-shadow:0 10px 15px rgba(0,0,0,.25)"></span>`,
    iconAnchor: [12, 12],
    iconSize: [24, 24],
  });
}

/**
 * 坐标系转换工具函数
 * 设计说明：内部统一存储 WGS-84 坐标，显示时根据瓦片类型转换
 *          这样即使瓦片从高德切换到 OSM，数据层坐标也不会丢失
 */
function toDisplayPoint(point: Point, tileMode: TileMode) {
  // 高德瓦片需要 GCJ-02 坐标才能对齐
  return tileMode === "gcj02" ? wgs84ToGcj02(point) : point;
}

function toStoredPoint(point: Point, tileMode: TileMode) {
  // 点击地图获得的是当前瓦片坐标系的坐标，需要转回 WGS-84 存储
  return tileMode === "gcj02" ? gcj02ToWgs84(point) : point;
}

function toLatLng(point: Point, tileMode: TileMode): LatLngExpression {
  const displayPoint = toDisplayPoint(point, tileMode);
  return [displayPoint.lat, displayPoint.lng];
}

/**
 * ClickMap 组件 - 核心交互地图
 * 核心逻辑：
 *   1. 初始化 Leaflet 地图（高德瓦片 + OSM 备用）
 *   2. 监听 selected/correct/extraPoints 变化更新图层
 *   3. 点击地图触发 onSelect 回调
 *   4. selected 和 correct 同时存在时自动 fitBounds 并连线
 */
export default function ClickMap({
  selected,
  correct,
  extraPoints = [],
  onSelect,
  readonly = false,
  heightClass = "h-full min-h-[420px]",
  showHint = true,
}: ClickMapProps) {
  const containerRef = useRef<HTMLDivElement>(null); // 地图容器 DOM 引用
  const mapRef = useRef<L.Map | null>(null); // Leaflet 地图实例
  const selectedMarkerRef = useRef<L.Marker | null>(null); // 用户选择标记
  const correctMarkerRef = useRef<L.Marker | null>(null); // 正确答案标记
  const extraMarkersRef = useRef<L.Marker[]>([]); // 额外标记点数组
  const lineRef = useRef<L.Polyline | null>(null); // selected-correct 连线
  const extraLineRefs = useRef<L.Polyline[]>([]); // extraPoints 连线数组
  const fittedPairRef = useRef(""); // 防止重复 fitBounds 的缓存键
  const interactionRef = useRef({ readonly, onSelect }); // 交互回调 ref（避免闭包陷阱）
  const tileModeRef = useRef<TileMode>("gcj02"); // 当前瓦片坐标系（ref 用于事件回调中读取最新值）
  const [mapReady, setMapReady] = useState(false); // 地图是否初始化完成
  const [tileMode, setTileMode] = useState<TileMode>("gcj02"); // 当前瓦片坐标系（state 用于触发重渲染）

  /** 生成点的唯一标识（用于 fitBounds 缓存去重） */
  function pointKey(point: Point) {
    return `${point.lat.toFixed(5)},${point.lng.toFixed(5)}`;
  }

  /** 计算两点之间的直线路径（用于绘制连线） */
  function straightPoints(from: Point, to: Point) {
    const start = toDisplayPoint(from, tileMode);
    const end = toDisplayPoint(to, tileMode);
    return [
      [start.lat, start.lng],
      [end.lat, end.lng],
    ] as LatLngExpression[];
  }

  // 交互回调同步到 ref，避免 useEffect 闭包捕获旧值
  useEffect(() => {
    interactionRef.current = { readonly, onSelect };
  }, [onSelect, readonly]);

  /**
   * 地图初始化（仅执行一次）
   * 设计说明：
   *   - 依赖数组为空，确保只初始化一次
   *   - 先加载高德瓦片，tileerror 时切换到 OSM 并切换坐标系
   *   - invalidateSize 延迟 80ms 等待 DOM 渲染完成
   */
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: chinaCenter,
      minZoom: 3,
      maxZoom: 18,
      zoom: 4,
      zoomControl: true,
      attributionControl: false,
      inertia: true, // 启用惯性拖拽，体验更流畅
      inertiaDeceleration: 2600,
      worldCopyJump: false, // 禁用世界跳转，避免中国地图边界异常
    });

    // 主瓦片层：高德地图（中文标注清晰，国内访问快）
    const primaryLayer = L.tileLayer(tileLayers[0].url, {
      attribution: tileLayers[0].attribution,
      subdomains: tileLayers[0].subdomains,
      maxZoom: 18,
    }).addTo(map);

    // 备用瓦片层：OpenStreetMap（高德加载失败时使用）
    const backupLayer = L.tileLayer(tileLayers[1].url, {
      attribution: tileLayers[1].attribution,
      subdomains: tileLayers[1].subdomains,
      maxZoom: 18,
    });

    /**
     * 瓦片加载失败时自动降级
     * 设计说明：高德瓦片在国内稳定，但海外访问可能失败
     *           降级时同步切换坐标系引用，确保后续坐标转换正确
     */
    primaryLayer.on("tileerror", () => {
      if (!map.hasLayer(backupLayer)) {
        tileModeRef.current = "wgs84";
        setTileMode("wgs84");
        backupLayer.addTo(map);
      }
    });

    // 点击地图事件处理
    map.on("click", (event: LeafletMouseEvent) => {
      const interaction = interactionRef.current;
      if (interaction.readonly || !interaction.onSelect) return;
      // 将点击位置从当前瓦片坐标系转为 WGS-84 后回调
      interaction.onSelect(toStoredPoint({
        lat: event.latlng.lat,
        lng: event.latlng.lng,
      }, tileModeRef.current));
    });

    mapRef.current = map;
    setMapReady(true);
    // 延迟刷新地图尺寸，确保容器 DOM 已渲染
    window.setTimeout(() => map.invalidateSize(), 80);

    return () => {
      map.remove(); // 组件卸载时销毁地图，防止内存泄漏
      mapRef.current = null;
      setMapReady(false);
    };
  }, []);

  /**
   * 更新用户选择标记点
   * 设计说明：复用已有 Marker 实例而非反复创建/销毁，性能更优
   */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    if (selected) {
      const latLng = toLatLng(selected, tileMode);
      if (!selectedMarkerRef.current) {
        selectedMarkerRef.current = L.marker(latLng, {
          icon: selectedIcon,
          title: "你的标注",
        }).addTo(map);
      } else {
        selectedMarkerRef.current.setLatLng(latLng);
      }
      selectedMarkerRef.current.bindTooltip("你的标注", { permanent: true, direction: "top", offset: [0, -12] });
    } else if (selectedMarkerRef.current) {
      selectedMarkerRef.current.remove();
      selectedMarkerRef.current = null;
    }
  }, [mapReady, selected, tileMode]);

  /**
   * 更新正确答案标记点
   * 设计说明：逻辑与 selected 标记类似，但使用不同颜色和尺寸区分
   */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    if (correct) {
      const latLng = toLatLng(correct, tileMode);
      if (!correctMarkerRef.current) {
        correctMarkerRef.current = L.marker(latLng, {
          icon: correctIcon,
          title: "正确位置",
        }).addTo(map);
      } else {
        correctMarkerRef.current.setLatLng(latLng);
      }
      correctMarkerRef.current.bindTooltip("正确位置", { permanent: true, direction: "top", offset: [0, -14] });
    } else if (correctMarkerRef.current) {
      correctMarkerRef.current.remove();
      correctMarkerRef.current = null;
    }
  }, [correct, mapReady, tileMode]);

  /**
   * 更新额外标记点（如历史事件位置）
   * 设计说明：每次变化时先清除所有旧标记再重新创建，保证数据一致性
   */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    extraMarkersRef.current.forEach((marker) => marker.remove());
    extraMarkersRef.current = extraPoints.map((item) => {
      const marker = L.marker(toLatLng(item.point, tileMode), {
        icon: extraIcon(item.color),
        title: item.label,
      }).addTo(map);
      marker.bindTooltip(item.label, { permanent: true, direction: "top", offset: [0, -12] });
      return marker;
    });

    return () => {
      extraMarkersRef.current.forEach((marker) => marker.remove());
      extraMarkersRef.current = [];
    };
  }, [extraPoints, mapReady, tileMode]);

  /**
   * 绘制额外点到正确答案的连线
   * 设计说明：虚线表示"如果从额外点出发到正确答案"的路径对比
   */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    extraLineRefs.current.forEach((line) => line.remove());
    extraLineRefs.current = [];

    if (correct) {
      extraLineRefs.current = extraPoints.map((item) =>
        L.polyline(straightPoints(item.point, correct), {
          color: item.color ?? "#C07B1A",
          dashArray: "5 8", // 虚线样式
          opacity: 0.72,
          weight: 2.5,
        }).addTo(map),
      );
    }

    return () => {
      extraLineRefs.current.forEach((line) => line.remove());
      extraLineRefs.current = [];
    };
  }, [correct, extraPoints, mapReady, tileMode]);

  /**
   * selected 和 correct 同时存在时的连线 + 自动缩放
   * 设计说明：fitBounds 只在配对变化时执行，避免重复缩放干扰用户
   */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    if (selected && correct) {
      const points = straightPoints(selected, correct);
      if (!lineRef.current) {
        lineRef.current = L.polyline(points, {
          color: "#D4A574",
          dashArray: "8 8",
          weight: 3,
        }).addTo(map);
      } else {
        lineRef.current.setLatLngs(points);
      }
      const pairKey = `${pointKey(selected)}:${pointKey(correct)}:${tileMode}`;
      if (fittedPairRef.current !== pairKey) {
        fittedPairRef.current = pairKey;
        map.fitBounds([toLatLng(selected, tileMode), toLatLng(correct, tileMode)] as LatLngBoundsExpression, {
          padding: [60, 60],
          maxZoom: 7,
        });
      }
    } else if (lineRef.current) {
      lineRef.current.remove();
      lineRef.current = null;
      fittedPairRef.current = "";
    }
  }, [correct, mapReady, selected, tileMode]);

  return (
    <div className={`${heightClass} relative w-full overflow-hidden bg-[#E8EFEF]`} role="application" aria-label="中国地图答题区域">
      <div ref={containerRef} className="h-full min-h-[420px] w-full" />
      {showHint ? (
        <div className="pointer-events-none absolute left-6 top-6 z-[450] rounded-lg border border-white/70 bg-white/90 px-4 py-3 text-sm text-[#2C5F6F] shadow-sm backdrop-blur">
          真实地图模式 · 点击地图标注答案
        </div>
      ) : null}
    </div>
  );
}

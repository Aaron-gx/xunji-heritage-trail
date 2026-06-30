/**
 * 非遗文旅路线地图组件
 *
 * 功能：
 * 1. 基于 Leaflet 展示所有非遗文旅路线的站点标记
 * 2. 每条路线的站点用相同颜色的折线连接
 * 3. 站点标记带序号，点击弹出详情（站点名 + 非遗项目 + 简介 + 时长）
 * 4. 自动调整地图视野以适配所有站点
 * 5. 顶部支持按城市/主题筛选路线
 *
 * 设计说明：
 * - Leaflet 通过动态 import 加载，避免 SSR 问题（Leaflet 依赖浏览器 DOM API）
 * - Leaflet CSS 通过本地 import "leaflet/dist/leaflet.css" 加载
 * - 瓦片图层延迟到 fitBounds 之后添加，避免初始 zoom 与最终 zoom 不一致导致 ERR_ABORTED
 * - 使用 LayerGroup 管理所有标记和折线，筛选变化时清除重建
 */

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { HeritageRoute } from "@/lib/data/routes";

/** 组件 Props */
type RouteMapProps = {
  /** 所有非遗文旅路线数据 */
  routes: HeritageRoute[];
};

/**
 * RouteMap 组件 - 非遗文旅路线地图
 *
 * 核心逻辑：
 *   1. 初始化时动态加载 Leaflet 并创建地图实例
 *   2. 根据筛选条件渲染路线站点标记和折线
 *   3. 筛选变化时清除旧图层并重建
 *   4. 自动 fitBounds 适配所有可见站点
 */
export default function RouteMap({ routes }: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement>(null); // 地图容器 DOM 引用
  const mapRef = useRef<L.Map | null>(null); // Leaflet 地图实例
  const layerGroupRef = useRef<L.LayerGroup | null>(null); // 标记和折线图层组
  const tileLayerRef = useRef<L.TileLayer | null>(null); // 瓦片图层引用（延迟创建）
  const leafletRef = useRef<typeof import("leaflet") | null>(null); // Leaflet 库引用
  const [mapReady, setMapReady] = useState(false); // 地图是否初始化完成
  const [selectedCity, setSelectedCity] = useState(""); // 当前选中的城市筛选
  const [selectedTheme, setSelectedTheme] = useState(""); // 当前选中的主题筛选

  /** 提取不重复的城市列表，用于筛选下拉框 */
  const cities = useMemo(() => Array.from(new Set(routes.map((r) => r.city))), [routes]);

  /** 提取不重复的主题列表，用于筛选下拉框 */
  const themes = useMemo(() => Array.from(new Set(routes.map((r) => r.theme))), [routes]);

  /** 根据城市和主题筛选路线 */
  const filteredRoutes = useMemo(() => {
    return routes.filter(
      (r) => (!selectedCity || r.city === selectedCity) && (!selectedTheme || r.theme === selectedTheme),
    );
  }, [routes, selectedCity, selectedTheme]);

  /**
   * 地图初始化（仅执行一次）
   * 设计说明：
   *   - 动态 import leaflet 避免 SSR 问题
   *   - 使用 cancelled 标志防止组件卸载后仍执行初始化
   *   - 瓦片图层在第二个 useEffect 中 fitBounds 之后延迟添加
   *   - invalidateSize 在第二个 useEffect 中 fitBounds 之前调用
   */
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!containerRef.current || mapRef.current) return;

    let cancelled = false;

    import("leaflet").then((module) => {
      if (cancelled || !containerRef.current) return;
      // module.default 在运行时存在（esModuleInterop 提供），但 TypeScript 类型中不包含
      // 使用类型断言提取 leaflet 库对象
      const lib = (module as { default: typeof import("leaflet") }).default;
      leafletRef.current = lib;

      // 创建地图实例，中心点设为中国中部
      // 注意：此处不添加瓦片图层，等 fitBounds 确定最终 zoom 后再添加
      // 避免初始 zoom=4 加载的瓦片被 fitBounds 取消导致 ERR_ABORTED
      const map = lib.map(containerRef.current, {
        center: [35.0, 108.0],
        zoom: 4,
        minZoom: 3,
        maxZoom: 18,
        attributionControl: true,
      });

      // 创建图层组用于管理所有标记和折线
      layerGroupRef.current = lib.layerGroup().addTo(map);
      mapRef.current = map;
      setMapReady(true);
    });

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      layerGroupRef.current = null;
      tileLayerRef.current = null;
      leafletRef.current = null;
      setMapReady(false);
    };
  }, []);

  /**
   * 更新地图标记和折线
   * 设计说明：当 mapReady 或 filteredRoutes 变化时执行
   *   - 清除图层组中的所有旧图层
   *   - 为每条路线绘制折线连接站点
   *   - 为每个站点创建带序号的标记并绑定弹窗
   *   - 自动 fitBounds 适配所有站点
   */
  useEffect(() => {
    if (!mapReady || !mapRef.current || !leafletRef.current || !layerGroupRef.current) return;

    const lib = leafletRef.current;
    const map = mapRef.current;
    const layerGroup = layerGroupRef.current;

    // 刷新地图尺寸，确保容器 DOM 已渲染完成
    // 放在 fitBounds 之前，避免尺寸变化导致瓦片请求被取消
    map.invalidateSize();

    // 清除所有旧图层
    layerGroup.clearLayers();

    // 收集所有站点坐标，用于自动调整视野
    const allLatLngs: [number, number][] = [];

    filteredRoutes.forEach((route) => {
      // 绘制折线连接同一路线的站点
      const stopLatLngs = route.stops.map((stop) => [stop.lat, stop.lng] as [number, number]);
      if (stopLatLngs.length > 1) {
        lib
          .polyline(stopLatLngs, {
            color: route.color,
            weight: 3,
            opacity: 0.7,
            dashArray: "6 6",
          })
          .addTo(layerGroup);
      }

      // 为每个站点创建带序号的标记
      route.stops.forEach((stop) => {
        const icon = lib.divIcon({
          className: "route-stop-marker",
          html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:50%;border:3px solid #fff;background:${route.color};color:#fff;font-size:13px;font-weight:bold;box-shadow:0 2px 6px rgba(0,0,0,0.3)">${stop.order}</div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        });

        const marker = lib.marker([stop.lat, stop.lng], { icon }).addTo(layerGroup);

        // 绑定弹窗，展示站点详情
        marker.bindPopup(
          `<div style="min-width:220px">` +
            `<div style="font-weight:bold;font-size:15px;margin-bottom:4px;color:${route.color}">${stop.name}</div>` +
            `<div style="font-size:13px;color:#666;margin-bottom:6px">非遗项目：${stop.heritageName}</div>` +
            `<div style="font-size:13px;line-height:1.6;margin-bottom:6px">${stop.description}</div>` +
            `<div style="font-size:12px;color:#999">建议时长：${stop.duration}</div>` +
            `</div>`,
        );

        allLatLngs.push([stop.lat, stop.lng]);
      });
    });

    // 自动调整地图视野以适配所有站点
    // 使用 animate: false 禁用缩放动画，避免动画期间在旧 zoom 加载瓦片后被取消 (ERR_ABORTED)
    if (allLatLngs.length > 0) {
      const bounds = lib.latLngBounds(allLatLngs);
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 12, animate: false });
    }

    // 延迟添加瓦片图层：等 fitBounds 确定最终 zoom 后再加载瓦片
    // 避免初始 zoom=4 的瓦片请求被 fitBounds 取消导致 ERR_ABORTED
    // Leaflet 的 tilePane(z-index 200) 低于 markerPane(z-index 600)，后添加不影响层级
    if (!tileLayerRef.current) {
      tileLayerRef.current = lib.tileLayer(
        "https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=7&x={x}&y={y}&z={z}",
        {
          attribution: "&copy; 高德地图",
          subdomains: ["1", "2", "3", "4"],
          maxZoom: 18,
        },
      ).addTo(map);
    }
  }, [mapReady, filteredRoutes]);

  return (
    <div style={{ position: "relative", zIndex: 0 }}>
      {/* Leaflet z-index 覆盖：将地图内部所有层级压到 0，避免遮挡导航栏二级菜单（z-50） */}
      <style jsx global>{`
        .leaflet-container { z-index: 0 !important; }
        .leaflet-pane { z-index: 0 !important; }
        .leaflet-control { z-index: 0 !important; }
        .leaflet-top, .leaflet-bottom { z-index: 0 !important; }
      `}</style>

      {/* 路线筛选栏 */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className="text-sm font-medium text-[#18120E]">筛选路线：</span>
        <select
          value={selectedCity}
          onChange={(e) => setSelectedCity(e.target.value)}
          className="app-input w-auto"
        >
          <option value="">全部城市</option>
          {cities.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </select>
        <select
          value={selectedTheme}
          onChange={(e) => setSelectedTheme(e.target.value)}
          className="app-input w-auto"
        >
          <option value="">全部主题</option>
          {themes.map((theme) => (
            <option key={theme} value={theme}>
              {theme}
            </option>
          ))}
        </select>
        {/* 清除筛选按钮：仅在已选筛选条件时显示 */}
        {(selectedCity || selectedTheme) && (
          <button
            type="button"
            onClick={() => {
              setSelectedCity("");
              setSelectedTheme("");
            }}
            className="text-sm text-[#7A6E64] transition hover:text-[#18120E]"
          >
            清除筛选
          </button>
        )}
        <span className="ml-auto text-sm text-muted">共 {filteredRoutes.length} 条路线</span>
      </div>

      {/* 地图容器 — position:relative + zIndex:0 确保地图层级低于导航栏 */}
      <div
        className="h-[560px] w-full overflow-hidden rounded-lg"
        style={{ border: "1px solid var(--border)", position: "relative", zIndex: 0 }}
      >
        <div ref={containerRef} className="h-full w-full" />
      </div>
    </div>
  );
}

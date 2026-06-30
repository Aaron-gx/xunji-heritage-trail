/**
 * 非遗知识图谱页面 - Canvas 力导向图可视化
 *
 * 功能：
 * 1. 使用 Canvas 自实现力导向图物理引擎（库仑斥力 + 胡克弹簧力 + 阻尼）
 * 2. 节点按类型着色，大小按连接数决定
 * 3. 支持鼠标拖拽节点、悬停高亮、点击查看详情
 * 4. 支持画布缩放（滚轮）和平移（拖拽空白处）
 * 5. 顶部筛选栏按节点类型显示/隐藏
 * 6. 右侧详情面板展示选中节点的属性
 * 7. 左下角图例展示各类型颜色和数量
 *
 * 物理引擎参数：
 * - 库仑斥力：F = REPULSION / r²（所有节点对之间）
 * - 胡克弹簧力：F = SPRING_K × (d - REST_LENGTH)（边连接的节点对）
 * - 中心引力：F = -CENTER_K × position（拉向世界原点）
 * - 阻尼系数：0.85（每帧速度衰减）
 * - 最大速度限制：防止节点飞出屏幕
 */

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/layout/navbar";
import {
  KNOWLEDGE_GRAPH,
  NODE_TYPE_COLORS,
  NODE_TYPE_LABELS,
  ALL_NODE_TYPES,
  type GraphNode,
  type GraphEdge,
  type NodeType,
} from "@/lib/data/knowledge-graph";

/* ── 物理引擎参数 ── */

/** 库仑斥力常数 */
const REPULSION = 4000;
/** 胡克弹簧常数 */
const SPRING_K = 0.035;
/** 弹簧静止长度（理想边长） */
const REST_LENGTH = 140;
/** 中心引力常数（拉向世界原点） */
const CENTER_K = 0.002;
/** 阻尼系数（每帧速度衰减比例） */
const DAMPING = 0.85;
/** 最大速度限制（防止节点飞出） */
const MAX_VELOCITY = 18;
/** 最小节点半径 */
const MIN_RADIUS = 8;
/** 最大节点半径 */
const MAX_RADIUS = 20;

/* ── 类型定义 ── */

/** 物理模拟节点（在 GraphNode 基础上增加位置、速度等物理属性） */
interface SimNode extends GraphNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  degree: number;
}

/** 相机状态（平移 + 缩放） */
interface Camera {
  offsetX: number;
  offsetY: number;
  scale: number;
}

/** 拖拽交互状态 */
interface DragState {
  nodeId: string | null;
  isPanning: boolean;
  lastX: number;
  lastY: number;
  didDrag: boolean;
}

/* ── 静态计算：各类型节点总数（用于图例） ── */
const NODE_COUNTS: Record<NodeType, number> = {
  project: 0,
  inheritor: 0,
  region: 0,
  artifact: 0,
  event: 0,
};
for (const node of KNOWLEDGE_GRAPH.nodes) {
  NODE_COUNTS[node.type]++;
}

/** 图谱节点总数（用于统计栏） */
const TOTAL_NODES = KNOWLEDGE_GRAPH.nodes.length;
/** 图谱关系总数（用于统计栏） */
const TOTAL_EDGES = KNOWLEDGE_GRAPH.edges.length;

/**
 * 非遗知识图谱页面组件
 * 使用 Canvas 渲染力导向图，支持丰富的交互操作
 */
export default function HeritageGraphPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  /* ── React state（触发 UI 重新渲染） ── */
  const [visibleTypes, setVisibleTypes] = useState<Set<NodeType>>(new Set(ALL_NODE_TYPES));
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [searchQuery, setSearchQuery] = useState(""); // 搜索关键词
  const [searchMessage, setSearchMessage] = useState(""); // 搜索结果提示
  const [hiddenNodeIds, setHiddenNodeIds] = useState<Set<string>>(new Set()); // 双击收起的邻居节点

  /* ── Refs（动画循环读取，不触发 re-render） ── */
  /** 当前模拟节点列表 */
  const nodesRef = useRef<SimNode[]>([]);
  /** 当前模拟边列表 */
  const edgesRef = useRef<GraphEdge[]>([]);
  /** 相机状态 */
  const cameraRef = useRef<Camera>({ offsetX: 0, offsetY: 0, scale: 1 });
  /** 拖拽状态 */
  const dragRef = useRef<DragState>({
    nodeId: null,
    isPanning: false,
    lastX: 0,
    lastY: 0,
    didDrag: false,
  });
  /** 当前悬停节点 ID */
  const hoveredRef = useRef<string | null>(null);
  /** 当前选中节点 ID */
  const selectedRef = useRef<string | null>(null);
  /** 可见类型集合（ref 镜像，供动画循环读取） */
  const visibleTypesRef = useRef<Set<NodeType>>(new Set(ALL_NODE_TYPES));
  /** 隐藏节点 ID 集合（ref 镜像，双击收起邻居时使用） */
  const hiddenNodeIdsRef = useRef<Set<string>>(new Set());
  /** requestAnimationFrame ID */
  const animRef = useRef<number>(0);
  /** 节点位置缓存（跨筛选切换保持位置） */
  const positionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());

  /* ── 重建物理模拟 ── */
  const rebuildSimulation = useCallback(() => {
    const visible = visibleTypesRef.current;
    const hidden = hiddenNodeIdsRef.current;

    // 筛选可见节点（类型可见且未被双击收起）
    const visibleNodes = KNOWLEDGE_GRAPH.nodes.filter(
      (n) => visible.has(n.type) && !hidden.has(n.id),
    );
    const visibleIds = new Set(visibleNodes.map((n) => n.id));
    // 筛选可见边（两端节点都必须可见）
    const visibleEdges = KNOWLEDGE_GRAPH.edges.filter(
      (e) => visibleIds.has(e.source) && visibleIds.has(e.target),
    );

    // 计算每个节点的连接度（degree）
    const degreeMap = new Map<string, number>();
    for (const n of visibleNodes) degreeMap.set(n.id, 0);
    for (const e of visibleEdges) {
      degreeMap.set(e.source, (degreeMap.get(e.source) ?? 0) + 1);
      degreeMap.set(e.target, (degreeMap.get(e.target) ?? 0) + 1);
    }
    const maxDegree = Math.max(1, ...Array.from(degreeMap.values()));

    // 创建模拟节点（保留已有位置，新节点圆形分布初始化）
    const simNodes: SimNode[] = visibleNodes.map((n, i) => {
      const degree = degreeMap.get(n.id) ?? 0;
      const radius = MIN_RADIUS + (degree / maxDegree) * (MAX_RADIUS - MIN_RADIUS);
      const pos = positionsRef.current.get(n.id);
      // 新节点按圆形分布，避免重叠
      const angle = (i / Math.max(1, visibleNodes.length)) * Math.PI * 2;
      const r = 200 + Math.random() * 100;
      return {
        ...n,
        x: pos?.x ?? Math.cos(angle) * r,
        y: pos?.y ?? Math.sin(angle) * r,
        vx: 0,
        vy: 0,
        radius,
        degree,
      };
    });

    nodesRef.current = simNodes;
    edgesRef.current = visibleEdges;
  }, []);

  /* ── 同步 visibleTypes 到 ref 并重建模拟 ── */
  useEffect(() => {
    visibleTypesRef.current = new Set(visibleTypes);
    hiddenNodeIdsRef.current = new Set(hiddenNodeIds);
    rebuildSimulation();
    // 如果选中节点被隐藏（类型筛选或双击收起），清除选中状态
    if (selectedRef.current) {
      const selected = KNOWLEDGE_GRAPH.nodes.find((n) => n.id === selectedRef.current);
      if (selected && (!visibleTypes.has(selected.type) || hiddenNodeIds.has(selected.id))) {
        selectedRef.current = null;
        setSelectedNode(null);
      }
    }
  }, [visibleTypes, hiddenNodeIds, rebuildSimulation]);

  /* ── 同步 selectedNode 到 ref ── */
  useEffect(() => {
    selectedRef.current = selectedNode?.id ?? null;
  }, [selectedNode]);

  /* ── 切换节点类型可见性 ── */
  const toggleType = useCallback((type: NodeType) => {
    setVisibleTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) {
        next.delete(type);
      } else {
        next.add(type);
      }
      return next;
    });
  }, []);

  /* ── 搜索节点：高亮并居中匹配的节点 ── */
  const handleSearch = useCallback(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      setSearchMessage("");
      return;
    }

    // 在当前可见节点中查找标签包含搜索词的节点
    const nodes = nodesRef.current;
    const match = nodes.find((n) => n.label.toLowerCase().includes(query));

    if (match) {
      // 选中匹配节点（高亮 + 显示详情面板）
      selectedRef.current = match.id;
      setSelectedNode(match);

      // 居中相机到该节点：调整 offset 使节点位于画布中心
      const container = containerRef.current;
      if (container) {
        const rect = container.getBoundingClientRect();
        const camera = cameraRef.current;
        // 适度放大缩放级别，便于查看
        camera.scale = 1.6;
        camera.offsetX = rect.width / 2 - match.x * camera.scale;
        camera.offsetY = rect.height / 2 - match.y * camera.scale;
      }
      setSearchMessage(`已定位到"${match.label}"`);
    } else {
      setSearchMessage("未找到匹配的节点，请调整筛选或关键词");
    }
  }, [searchQuery]);

  /* ── 重置视图：恢复初始缩放和平移 ── */
  const resetView = useCallback(() => {
    const container = containerRef.current;
    if (container) {
      const rect = container.getBoundingClientRect();
      cameraRef.current.offsetX = rect.width / 2;
      cameraRef.current.offsetY = rect.height / 2;
      cameraRef.current.scale = 1;
    }
    setSearchMessage("");
  }, []);

  /* ── 随机布局：清除位置缓存并重新分布节点 ── */
  const randomizeLayout = useCallback(() => {
    // 清除位置缓存，使 rebuildSimulation 为所有节点生成新位置
    positionsRef.current.clear();
    // 重新构建物理模拟，节点将以圆形随机分布重新初始化
    rebuildSimulation();
    setSearchMessage("");
  }, [rebuildSimulation]);

  /* ── 主 useEffect：Canvas 初始化 + 物理引擎 + 交互 ── */
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    // getContext("2d") 在 canvas 元素存在时不会返回 null
    // 使用非空断言避免在嵌套函数中反复判空
    const ctx = canvas.getContext("2d")!;

    let initialized = false;

    /**
     * 调整 Canvas 尺寸（处理高 DPI 屏幕）
     * 设置物理像素尺寸和 CSS 尺寸，并重置变换矩阵为 DPR 缩放
     */
    function resizeCanvas() {
      if (!canvas || !container) return;
      const dpr = window.devicePixelRatio || 1;
      const rect = container.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
      // 重置变换矩阵为基础 DPR 缩放
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 首次初始化时将相机居中
      if (!initialized) {
        cameraRef.current.offsetX = rect.width / 2;
        cameraRef.current.offsetY = rect.height / 2;
        initialized = true;
      }
    }

    resizeCanvas();
    const resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(container);

    // 初始构建物理模拟
    rebuildSimulation();

    /* ── 物理引擎：每帧计算力并更新位置 ── */
    function step() {
      const nodes = nodesRef.current;
      const edges = edgesRef.current;
      if (nodes.length === 0) return;

      const n = nodes.length;
      // 力累加数组（每帧重置为 0）
      const fx: number[] = new Array(n).fill(0);
      const fy: number[] = new Array(n).fill(0);

      // 库仑斥力：所有节点对之间的排斥力，F = REPULSION / r²
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const dx = nodes[i].x - nodes[j].x;
          const dy = nodes[i].y - nodes[j].y;
          let distSq = dx * dx + dy * dy;
          // 最小距离限制，防止力过大导致不稳定
          if (distSq < 25) distSq = 25;
          const dist = Math.sqrt(distSq);
          const force = REPULSION / distSq;
          const fxF = (force * dx) / dist;
          const fyF = (force * dy) / dist;
          fx[i] += fxF;
          fy[i] += fyF;
          fx[j] -= fxF;
          fy[j] -= fyF;
        }
      }

      // 胡克弹簧力：边连接的节点对之间的吸引力，F = SPRING_K × (d - REST_LENGTH)
      const nodeIndex = new Map<string, number>();
      nodes.forEach((node, i) => nodeIndex.set(node.id, i));
      for (const edge of edges) {
        const i = nodeIndex.get(edge.source);
        const j = nodeIndex.get(edge.target);
        if (i === undefined || j === undefined) continue;
        const dx = nodes[j].x - nodes[i].x;
        const dy = nodes[j].y - nodes[i].y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const displacement = dist - REST_LENGTH;
        const force = SPRING_K * displacement;
        const fxF = (force * dx) / dist;
        const fyF = (force * dy) / dist;
        fx[i] += fxF;
        fy[i] += fyF;
        fx[j] -= fxF;
        fy[j] -= fyF;
      }

      // 中心引力：将节点拉向世界原点，防止漂移
      for (let i = 0; i < n; i++) {
        fx[i] -= nodes[i].x * CENTER_K;
        fy[i] -= nodes[i].y * CENTER_K;
      }

      // 更新速度和位置（被拖拽的节点跳过物理计算）
      const draggedId = dragRef.current.nodeId;
      for (let i = 0; i < n; i++) {
        if (nodes[i].id === draggedId) {
          nodes[i].vx = 0;
          nodes[i].vy = 0;
          continue;
        }

        // 速度 = (旧速度 + 力) × 阻尼
        nodes[i].vx = (nodes[i].vx + fx[i]) * DAMPING;
        nodes[i].vy = (nodes[i].vy + fy[i]) * DAMPING;

        // 限制最大速度，防止飞出
        const speed = Math.sqrt(nodes[i].vx ** 2 + nodes[i].vy ** 2);
        if (speed > MAX_VELOCITY) {
          nodes[i].vx = (nodes[i].vx / speed) * MAX_VELOCITY;
          nodes[i].vy = (nodes[i].vy / speed) * MAX_VELOCITY;
        }

        // 更新位置
        nodes[i].x += nodes[i].vx;
        nodes[i].y += nodes[i].vy;

        // 缓存位置（跨筛选切换保持）
        positionsRef.current.set(nodes[i].id, { x: nodes[i].x, y: nodes[i].y });
      }
    }

    /* ── 渲染：绘制边和节点 ── */
    function render() {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const width = rect.width;
      const height = rect.height;
      const nodes = nodesRef.current;
      const edges = edgesRef.current;
      const camera = cameraRef.current;
      const hoveredId = hoveredRef.current;
      const selectedId = selectedRef.current;

      // 清空画布
      ctx.fillStyle = "#F9F5EF";
      ctx.fillRect(0, 0, width, height);

      // 应用相机变换（平移 + 缩放）
      ctx.save();
      ctx.translate(camera.offsetX, camera.offsetY);
      ctx.scale(camera.scale, camera.scale);

      // 计算高亮集合（选中节点 + 其直接邻居）
      let highlightSet: Set<string> | null = null;
      if (selectedId) {
        highlightSet = new Set([selectedId]);
        for (const e of edges) {
          if (e.source === selectedId) highlightSet.add(e.target);
          if (e.target === selectedId) highlightSet.add(e.source);
        }
      }

      // 构建节点查找表
      const nodeMap = new Map<string, SimNode>();
      for (const node of nodes) nodeMap.set(node.id, node);

      /* 绘制边 */
      for (const edge of edges) {
        const source = nodeMap.get(edge.source);
        const target = nodeMap.get(edge.target);
        if (!source || !target) continue;

        // 判断边是否高亮（悬停或选中节点的关联边）
        const isHighlighted =
          (hoveredId !== null && (edge.source === hoveredId || edge.target === hoveredId)) ||
          (selectedId !== null && (edge.source === selectedId || edge.target === selectedId));
        // 判断边是否淡化（选中状态下非关联边）
        const isDimmed =
          highlightSet !== null &&
          !highlightSet.has(edge.source) &&
          !highlightSet.has(edge.target);

        ctx.beginPath();
        ctx.moveTo(source.x, source.y);
        ctx.lineTo(target.x, target.y);
        if (isHighlighted) {
          ctx.strokeStyle = "rgba(192, 123, 26, 0.7)";
          ctx.lineWidth = 2 / camera.scale;
        } else if (isDimmed) {
          ctx.strokeStyle = "rgba(100, 100, 100, 0.04)";
          ctx.lineWidth = 1 / camera.scale;
        } else {
          ctx.strokeStyle = "rgba(100, 100, 100, 0.18)";
          ctx.lineWidth = 1 / camera.scale;
        }
        ctx.stroke();
      }

      /* 绘制节点 */
      // 标签字号：反向缩放以保持屏幕上的可读大小
      const labelFontSize = Math.max(4, Math.min(20, 12 / camera.scale));
      for (const node of nodes) {
        const color = NODE_TYPE_COLORS[node.type];
        const isHovered = node.id === hoveredId;
        const isSelected = node.id === selectedId;
        const isDimmed = highlightSet !== null && !highlightSet.has(node.id);
        const alpha = isDimmed ? 0.15 : 1;

        // 悬停/选中光晕
        if (isHovered || isSelected) {
          ctx.beginPath();
          ctx.arc(node.x, node.y, node.radius + 8 / camera.scale, 0, Math.PI * 2);
          ctx.fillStyle = color + "30";
          ctx.fill();
        }

        // 节点圆
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.fill();

        // 选中边框
        if (isSelected) {
          ctx.strokeStyle = "#18120E";
          ctx.lineWidth = 2 / camera.scale;
          ctx.stroke();
        }

        ctx.globalAlpha = 1;

        // 节点标签
        ctx.globalAlpha = isDimmed ? 0.15 : 1;
        ctx.fillStyle = "#18120E";
        ctx.font = `${isHovered || isSelected ? "bold " : ""}${labelFontSize}px "Noto Sans SC", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(node.label, node.x, node.y + node.radius + 3 / camera.scale);
        ctx.globalAlpha = 1;
      }

      ctx.restore();
    }

    /* ── 动画循环 ── */
    function animate() {
      step();
      render();
      animRef.current = requestAnimationFrame(animate);
    }
    animRef.current = requestAnimationFrame(animate);

    /* ── 坐标转换：屏幕坐标 → 世界坐标 ── */
    function screenToWorld(sx: number, sy: number) {
      const camera = cameraRef.current;
      return {
        x: (sx - camera.offsetX) / camera.scale,
        y: (sy - camera.offsetY) / camera.scale,
      };
    }

    /* ── 碰撞检测：判断世界坐标是否命中某节点 ── */
    function hitTest(wx: number, wy: number): SimNode | null {
      const nodes = nodesRef.current;
      // 从后往前检测（后绘制的节点在上层）
      for (let i = nodes.length - 1; i >= 0; i--) {
        const node = nodes[i];
        const dx = wx - node.x;
        const dy = wy - node.y;
        if (dx * dx + dy * dy <= node.radius * node.radius) {
          return node;
        }
      }
      return null;
    }

    /* ── 鼠标按下：开始拖拽节点或平移画布 ── */
    function handleMouseDown(e: MouseEvent) {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const { x: wx, y: wy } = screenToWorld(sx, sy);
      const hit = hitTest(wx, wy);

      dragRef.current.didDrag = false;
      dragRef.current.lastX = sx;
      dragRef.current.lastY = sy;

      if (hit) {
        // 命中节点：准备拖拽节点
        dragRef.current.nodeId = hit.id;
        dragRef.current.isPanning = false;
      } else {
        // 未命中：准备平移画布
        dragRef.current.nodeId = null;
        dragRef.current.isPanning = true;
      }
      canvas.style.cursor = "grabbing";
    }

    /* ── 鼠标移动：拖拽节点 / 平移画布 / 悬停检测 ── */
    function handleMouseMove(e: MouseEvent) {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      if (dragRef.current.nodeId) {
        // 拖拽节点：将节点位置设为鼠标世界坐标
        const { x: wx, y: wy } = screenToWorld(sx, sy);
        const node = nodesRef.current.find((n) => n.id === dragRef.current.nodeId);
        if (node) {
          node.x = wx;
          node.y = wy;
          node.vx = 0;
          node.vy = 0;
          positionsRef.current.set(node.id, { x: wx, y: wy });
        }
        const dx = sx - dragRef.current.lastX;
        const dy = sy - dragRef.current.lastY;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
          dragRef.current.didDrag = true;
        }
        dragRef.current.lastX = sx;
        dragRef.current.lastY = sy;
      } else if (dragRef.current.isPanning) {
        // 平移画布：更新相机偏移
        const dx = sx - dragRef.current.lastX;
        const dy = sy - dragRef.current.lastY;
        cameraRef.current.offsetX += dx;
        cameraRef.current.offsetY += dy;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
          dragRef.current.didDrag = true;
        }
        dragRef.current.lastX = sx;
        dragRef.current.lastY = sy;
      } else {
        // 悬停检测：更新悬停节点 ID 和鼠标样式
        const { x: wx, y: wy } = screenToWorld(sx, sy);
        const hit = hitTest(wx, wy);
        const newHovered = hit ? hit.id : null;
        if (newHovered !== hoveredRef.current) {
          hoveredRef.current = newHovered;
          canvas.style.cursor = hit ? "pointer" : "default";
        }
      }
    }

    /* ── 鼠标释放：结束拖拽，未拖拽时视为点击 ── */
    function handleMouseUp(e: MouseEvent) {
      if (!canvas) return;

      // 未发生拖拽时，视为点击操作
      if (!dragRef.current.didDrag) {
        const rect = canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const { x: wx, y: wy } = screenToWorld(sx, sy);
        const hit = hitTest(wx, wy);

        if (hit) {
          // 选中节点：更新 ref 和 state
          selectedRef.current = hit.id;
          setSelectedNode(hit);
        } else {
          // 点击空白：取消选中
          selectedRef.current = null;
          setSelectedNode(null);
        }
      }

      dragRef.current.nodeId = null;
      dragRef.current.isPanning = false;
      canvas.style.cursor = "default";
    }

    /* ── 滚轮缩放：以鼠标位置为中心缩放 ── */
    function handleWheel(e: WheelEvent) {
      e.preventDefault();
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      const camera = cameraRef.current;
      // 缩放因子：向上滚放大，向下滚缩小
      const delta = e.deltaY > 0 ? 0.9 : 1.1;
      const newScale = Math.max(0.2, Math.min(3, camera.scale * delta));

      // 以鼠标位置为缩放中心：保持鼠标下的世界坐标不变
      const worldX = (sx - camera.offsetX) / camera.scale;
      const worldY = (sy - camera.offsetY) / camera.scale;
      camera.offsetX = sx - worldX * newScale;
      camera.offsetY = sy - worldY * newScale;
      camera.scale = newScale;
    }

    /* ── 鼠标离开：清除悬停和拖拽状态 ── */
    function handleMouseLeave() {
      hoveredRef.current = null;
      dragRef.current.nodeId = null;
      dragRef.current.isPanning = false;
      if (canvas) canvas.style.cursor = "default";
    }

    /* ── 双击节点：展开/收起直接邻居 ── */
    function handleDoubleClick(e: MouseEvent) {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const { x: wx, y: wy } = screenToWorld(sx, sy);
      const hit = hitTest(wx, wy);
      if (!hit) return;

      // 收集该节点的所有直接邻居 ID
      const neighborIds = new Set<string>();
      for (const edge of KNOWLEDGE_GRAPH.edges) {
        if (edge.source === hit.id) neighborIds.add(edge.target);
        if (edge.target === hit.id) neighborIds.add(edge.source);
      }

      // 判断当前邻居是否全部已隐藏
      const hidden = hiddenNodeIdsRef.current;
      const allHidden =
        neighborIds.size > 0 && Array.from(neighborIds).every((id) => hidden.has(id));

      setHiddenNodeIds((prev) => {
        const next = new Set(prev);
        if (allHidden) {
          // 展开：移除所有邻居的隐藏状态
          for (const id of neighborIds) next.delete(id);
        } else {
          // 收起：隐藏所有邻居
          for (const id of neighborIds) next.add(id);
        }
        return next;
      });
    }

    // 注册事件监听
    canvas.addEventListener("mousedown", handleMouseDown);
    canvas.addEventListener("mousemove", handleMouseMove);
    canvas.addEventListener("mouseup", handleMouseUp);
    canvas.addEventListener("wheel", handleWheel, { passive: false });
    canvas.addEventListener("mouseleave", handleMouseLeave);
    canvas.addEventListener("dblclick", handleDoubleClick);

    // 清理函数：取消动画帧和移除事件监听
    return () => {
      resizeObserver.disconnect();
      cancelAnimationFrame(animRef.current);
      canvas.removeEventListener("mousedown", handleMouseDown);
      canvas.removeEventListener("mousemove", handleMouseMove);
      canvas.removeEventListener("mouseup", handleMouseUp);
      canvas.removeEventListener("wheel", handleWheel);
      canvas.removeEventListener("mouseleave", handleMouseLeave);
      canvas.removeEventListener("dblclick", handleDoubleClick);
    };
  }, [rebuildSimulation]);

  /* ── JSX 渲染 ── */
  return (
    <div className="app-shell">
      <Navbar />
      <main className="app-main">
        {/* 页面标题 */}
        <section className="app-page-head">
          <div>
            <div className="app-kicker">知识图谱</div>
            <h1 className="app-title">非遗知识图谱</h1>
          </div>
        </section>

        {/* 筛选栏：按节点类型显示/隐藏 */}
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-[rgba(24,18,14,0.1)] bg-white px-5 py-3">
          <span className="text-sm font-semibold text-[#7A6E64]">筛选：</span>
          {ALL_NODE_TYPES.map((type) => (
            <label
              key={type}
              className="flex cursor-pointer items-center gap-2 rounded-full bg-[#F9F5EF] px-3 py-1.5 text-sm transition hover:bg-[rgba(24,18,14,0.06)]"
            >
              <input
                type="checkbox"
                checked={visibleTypes.has(type)}
                onChange={() => toggleType(type)}
                className="h-3.5 w-3.5 accent-[#C07B1A]"
              />
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: NODE_TYPE_COLORS[type] }}
              />
              <span className="font-medium text-[#18120E]">{NODE_TYPE_LABELS[type]}</span>
              <span className="text-xs text-[#7A6E64]">({NODE_COUNTS[type]})</span>
            </label>
          ))}
        </div>

        {/* 交互工具栏：搜索节点 + 重置视图 + 随机布局 */}
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-[rgba(24,18,14,0.1)] bg-white px-5 py-3">
          {/* 搜索框 */}
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <div className="relative flex-1 sm:flex-none">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSearch();
                }}
                placeholder="搜索节点名称..."
                className="w-full rounded-md border border-[rgba(24,18,14,0.15)] bg-[#F9F5EF] px-3 py-1.5 pr-9 text-sm text-[#18120E] outline-none transition focus:border-[#C07B1A] focus:ring-1 focus:ring-[#C07B1A] sm:w-56"
              />
              {/* 搜索图标 */}
              <svg
                width="14"
                height="14"
                viewBox="0 0 14 14"
                fill="none"
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#7A6E64]"
              >
                <circle cx="6" cy="6" r="4.5" stroke="currentColor" strokeWidth="1.5" />
                <path d="M9.5 9.5L12 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </div>
            <button
              type="button"
              onClick={handleSearch}
              className="rounded-md bg-[#18120E] px-4 py-1.5 text-sm font-medium text-[#F9F5EF] transition hover:bg-[#C07B1A]"
            >
              搜索
            </button>
          </div>

          {/* 分隔线 */}
          <div className="h-6 w-px bg-[rgba(24,18,14,0.1)]" />

          {/* 重置视图按钮 */}
          <button
            type="button"
            onClick={resetView}
            className="flex items-center gap-1.5 rounded-md border border-[rgba(24,18,14,0.15)] bg-[#F9F5EF] px-4 py-1.5 text-sm font-medium text-[#18120E] transition hover:border-[#1A6B5A] hover:text-[#1A6B5A]"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M2 7a5 5 0 1 1 1.46 3.54M2 7V4m0 3h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            重置视图
          </button>

          {/* 随机布局按钮 */}
          <button
            type="button"
            onClick={randomizeLayout}
            className="flex items-center gap-1.5 rounded-md border border-[rgba(24,18,14,0.15)] bg-[#F9F5EF] px-4 py-1.5 text-sm font-medium text-[#18120E] transition hover:border-[#C07B1A] hover:text-[#C07B1A]"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M3 3h4v4M11 11H7V7M3 11l8-8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            随机布局
          </button>

          {/* 搜索结果提示 */}
          {searchMessage && (
            <span className="ml-auto text-sm text-[#1A6B5A]">{searchMessage}</span>
          )}
        </div>

        {/* Canvas 画布容器 + 图例 + 详情面板 */}
        <div
          ref={containerRef}
          className="relative h-[calc(100vh-15rem)] min-h-[480px] overflow-hidden rounded-lg border border-[rgba(24,18,14,0.1)] bg-white"
        >
          <canvas ref={canvasRef} className="absolute inset-0 block touch-none select-none" />

          {/* 操作提示：移动端显示简短版，桌面端显示完整版 */}
          <div className="pointer-events-none absolute left-4 top-4 z-10 rounded-lg bg-white/80 px-3 py-2 text-xs text-[#7A6E64] backdrop-blur">
            <span className="md:hidden">拖拽节点 · 点击详情 · 双击收起</span>
            <span className="hidden md:inline">拖拽节点移动 · 滚轮缩放 · 拖拽空白处平移 · 点击查看详情 · 双击收起/展开邻居</span>
          </div>

          {/* 图例：各节点类型颜色和数量（移动端隐藏，避免遮挡画布） */}
          <div className="absolute bottom-4 left-4 z-10 hidden rounded-lg bg-white/90 px-4 py-3 backdrop-blur md:block">
            <div className="mb-2 text-xs font-semibold text-[#7A6E64]">图例</div>
            <div className="space-y-1.5">
              {ALL_NODE_TYPES.map((type) => (
                <div key={type} className="flex items-center gap-2">
                  <span
                    className="inline-block h-3 w-3 rounded-full"
                    style={{ backgroundColor: NODE_TYPE_COLORS[type] }}
                  />
                  <span className="text-xs text-[#18120E]">{NODE_TYPE_LABELS[type]}</span>
                  <span className="text-xs text-[#7A6E64]">{NODE_COUNTS[type]}</span>
                </div>
              ))}
            </div>
          </div>

          {/* 图谱统计栏：节点总数、关系总数、各类型节点数量 */}
          <div className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-3 rounded-lg bg-white/80 px-4 py-2 backdrop-blur">
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-[#7A6E64]">节点</span>
              <span className="text-sm font-bold text-[#18120E]">{TOTAL_NODES}</span>
            </div>
            <div className="h-4 w-px bg-[rgba(24,18,14,0.1)]" />
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-[#7A6E64]">关系</span>
              <span className="text-sm font-bold text-[#18120E]">{TOTAL_EDGES}</span>
            </div>
            <div className="h-4 w-px bg-[rgba(24,18,14,0.1)]" />
            <div className="flex items-center gap-2">
              {ALL_NODE_TYPES.map((type) => (
                <div key={type} className="flex items-center gap-1">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: NODE_TYPE_COLORS[type] }}
                  />
                  <span className="text-xs font-medium text-[#18120E]">{NODE_COUNTS[type]}</span>
                </div>
              ))}
            </div>
          </div>

          {/* 详情面板：选中节点时显示。移动端底部全宽面板，桌面端右上角固定宽度 */}
          {selectedNode && (
            <div className="absolute bottom-4 left-4 right-4 z-10 max-h-[60vh] overflow-y-auto rounded-lg border border-[rgba(24,18,14,0.1)] bg-white p-5 shadow-[0_16px_48px_rgba(24,18,14,0.12)] md:bottom-auto md:left-auto md:right-4 md:top-4 md:max-h-none md:w-72">
              <div className="mb-3 flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-block h-3 w-3 rounded-full"
                      style={{ backgroundColor: NODE_TYPE_COLORS[selectedNode.type] }}
                    />
                    <span className="text-xs font-semibold tracking-wider text-[#7A6E64]">
                      {NODE_TYPE_LABELS[selectedNode.type]}
                    </span>
                  </div>
                  <h3 className="mt-1.5 font-serif text-xl font-semibold text-[#18120E]">
                    {selectedNode.label}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedNode(null);
                    selectedRef.current = null;
                  }}
                  className="ml-2 flex h-6 w-6 items-center justify-center rounded-full text-[#7A6E64] transition hover:bg-[rgba(24,18,14,0.06)] hover:text-[#18120E]"
                  aria-label="关闭详情"
                >
                  ✕
                </button>
              </div>

              {/* 属性列表 */}
              <dl className="space-y-3 text-sm">
                {selectedNode.properties.category && (
                  <div>
                    <dt className="text-xs text-[#7A6E64]">类别</dt>
                    <dd className="mt-0.5 font-medium text-[#18120E]">
                      {selectedNode.properties.category}
                    </dd>
                  </div>
                )}
                {selectedNode.properties.province && (
                  <div>
                    <dt className="text-xs text-[#7A6E64]">地区</dt>
                    <dd className="mt-0.5 font-medium text-[#18120E]">
                      {selectedNode.properties.province}
                    </dd>
                  </div>
                )}
                {selectedNode.properties.dynasty && (
                  <div>
                    <dt className="text-xs text-[#7A6E64]">年代</dt>
                    <dd className="mt-0.5 font-medium text-[#18120E]">
                      {selectedNode.properties.dynasty}
                    </dd>
                  </div>
                )}
                {selectedNode.properties.description && (
                  <div>
                    <dt className="text-xs text-[#7A6E64]">简介</dt>
                    <dd className="mt-1 text-sm leading-6 text-[#18120E]">
                      {selectedNode.properties.description}
                    </dd>
                  </div>
                )}
              </dl>

              {/* 跳转按钮：根据节点类型提供快捷入口 */}
              {selectedNode.type === "project" && (
                <Link
                  href={`/heritagelibrary?id=${selectedNode.id}`}
                  className="mt-4 flex items-center justify-center gap-2 rounded-lg bg-[#18120E] px-4 py-2.5 text-sm font-medium text-[#F9F5EF] transition hover:bg-[#C07B1A]"
                >
                  查看非遗详情
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <path d="M3 7h8m0 0L7 3m4 4L7 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Link>
              )}
              {selectedNode.type === "region" && (
                <Link
                  href="/map"
                  className="mt-4 flex items-center justify-center gap-2 rounded-lg bg-[#18120E] px-4 py-2.5 text-sm font-medium text-[#F9F5EF] transition hover:bg-[#C07B1A]"
                >
                  探索该地区
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <path d="M3 7h8m0 0L7 3m4 4L7 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Link>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

/**
 * 非遗知识图谱 API - 返回完整知识图谱数据
 *
 * 功能说明：
 * - 返回 KNOWLEDGE_GRAPH 完整数据（节点 + 边）
 * - 支持查询参数 ?type=project|inheritor|region|artifact|event 筛选节点类型
 * - 支持查询参数 ?node=id 获取指定节点的关联子图（该节点 + 直接邻居）
 *
 * 查询参数：
 * - type: 可选，按节点类型筛选（返回该类型节点 + 相关联的边）
 * - node: 可选，获取指定节点 ID 的关联子图
 *
 * 响应：成功返回 GraphData 对象，包含 nodes 和 edges
 */
import { fail, ok } from "@/lib/api/response";
import {
  KNOWLEDGE_GRAPH,
  getNeighbors,
  getNodesByType,
  type NodeType,
} from "@/lib/data/knowledge-graph";

/** 禁用静态缓存，知识图谱数据可能随项目更新而变化 */
export const dynamic = "force-dynamic";

/** 合法的节点类型集合，用于参数校验 */
const VALID_TYPES: Set<string> = new Set([
  "project",
  "inheritor",
  "region",
  "artifact",
  "event",
]);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");
  const node = searchParams.get("node");

  // 优先处理 ?node= 参数：返回指定节点的关联子图
  if (node) {
    const subgraph = getNeighbors(node);
    if (!subgraph) {
      return fail(404, "NOT_FOUND", "未找到对应节点");
    }
    return ok(subgraph);
  }

  // 处理 ?type= 参数：按节点类型筛选
  if (type) {
    if (!VALID_TYPES.has(type)) {
      return fail(
        400,
        "VALIDATION_ERROR",
        `无效的节点类型: ${type}，可选值: project, inheritor, region, artifact, event`,
        "type",
      );
    }
    // 筛选该类型的节点
    const filteredNodes = getNodesByType(type as NodeType);
    // 收集这些节点的 ID 集合
    const nodeIdSet = new Set(filteredNodes.map((n) => n.id));
    // 仅保留两端节点都在筛选集合中的边
    const filteredEdges = KNOWLEDGE_GRAPH.edges.filter(
      (edge) => nodeIdSet.has(edge.source) && nodeIdSet.has(edge.target),
    );
    return ok({ nodes: filteredNodes, edges: filteredEdges });
  }

  // 无参数：返回完整知识图谱
  return ok(KNOWLEDGE_GRAPH);
}

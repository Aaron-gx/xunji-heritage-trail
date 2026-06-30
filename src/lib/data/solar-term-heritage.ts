/**
 * 节气关联非遗项目数据（精简版）
 *
 * 从 data/ihchina/projects.json 中提取节气引用的非遗项目标题
 * 仅保留 source_id 和 title 字段，避免客户端加载 20MB 完整数据
 *
 * 数据提取自 projects.json，共 19 个唯一非遗项目
 */

/** 季节类型 */
export type Season = "spring" | "summer" | "autumn" | "winter";

/**
 * 节气传统季节映射表
 * 按中国传统四季划分：立春-谷雨为春，立夏-大暑为夏，立秋-霜降为秋，立冬-大寒为冬
 */
const TERM_SEASON_MAP: Record<string, Season> = {
  lichun: "spring", yushui: "spring", jingzhe: "spring",
  chunfen: "spring", qingming: "spring", guyu: "spring",
  lixia: "summer", xiaoman: "summer", mangzhong: "summer",
  xiazhi: "summer", xiaoshu: "summer", dashu: "summer",
  liqiu: "autumn", chushu: "autumn", bailu: "autumn",
  qiufen: "autumn", hanlu: "autumn", shuangjiang: "autumn",
  lidong: "winter", xiaoxue: "winter", daxue: "winter",
  dongzhi: "winter", xiaohan: "winter", dahan: "winter",
};

/**
 * 根据节气 ID 获取传统季节
 * @param termId - 节气唯一标识
 * @returns 季节类型
 */
export function getSeasonByTermId(termId: string): Season {
  return TERM_SEASON_MAP[termId] ?? "spring";
}

/** 四季配色方案 */
export const SEASON_COLORS: Record<Season, { primary: string; light: string; label: string }> = {
  spring: { primary: "#5B8C5A", light: "#E8F5E0", label: "春" },
  summer: { primary: "#C07B1A", light: "#FFF0D0", label: "夏" },
  autumn: { primary: "#9F3E2F", light: "#F5E8D0", label: "秋" },
  winter: { primary: "#4A6FA5", light: "#E0EAF5", label: "冬" },
};

/** 节气关联非遗项目映射表：source_id → title */
export const SOLAR_TERM_HERITAGE_MAP: Record<string, string> = {
  "14368": "绍兴黄酒酿制技艺",
  "14434": "风筝制作技艺（潍坊风筝）",
  "14605": "绿茶制作技艺（西湖龙井）",
  "14904": "春节",
  "14905": "春节（怀仁旺火习俗）",
  "14907": "清明节",
  "14931": "中秋节",
  "14939": "重阳节",
  "15059": "农历二十四节气",
  "15060": "农历二十四节气（九华立春祭）",
  "15062": "农历二十四节气（石阡说春）",
  "15063": "农历二十四节气（三门祭冬）",
  "15064": "农历二十四节气（安仁赶分社）",
  "15065": "农历二十四节气（苗族赶秋）",
  "15066": "农历二十四节气（壮族霜降节）",
  "23622": "腊八节习俗",
  "23867": "农历二十四节气（半山立夏习俗）",
  "23868": "农历二十四节气（送大暑船）",
  "23869": "农历二十四节气（梅源芒种开犁节）",
};

/**
 * 根据 heritageIds 数组获取关联非遗项目列表
 * @param heritageIds - 节气数据中的 heritageIds 字段
 * @returns 包含 id 和 title 的非遗项目数组
 */
export function getHeritageItems(
  heritageIds: string[]
): { id: string; title: string }[] {
  return heritageIds
    .map((id) => {
      const title = SOLAR_TERM_HERITAGE_MAP[id];
      return title ? { id, title } : null;
    })
    .filter((item): item is { id: string; title: string } => item !== null);
}

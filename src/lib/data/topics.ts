/**
 * 专题定义模块
 *
 * 定义非遗探索的游戏专题分类：
 * - 每个专题对应国家非遗名录的一个或多个类别
 * - 提供专题的视觉设计参数（封面字、主题色）
 * - 支持按专题筛选题目
 *
 * 设计说明：
 * 1. 专题分类参考《国家级非物质文化遗产代表性项目名录》
 * 2. 每个专题的题目数量反映该类别的实际项目数
 * 3. "今日挑战"作为特殊专题，每日更新
 */

/**
 * 专题代码类型
 */
export type TopicCode = "all" | "craft" | "festival" | "stage" | "music-dance" | "story" | "daily";

/**
 * 专题数据类型
 */
export type Topic = {
  /** 专题代码 */
  code: TopicCode;
  /** 专题标题 */
  title: string;
  /** 副标题（显示项目数量） */
  subtitle: string;
  /** 专题描述 */
  description: string;
  /** 封面显示的单字 */
  cover: string;
  /** 主题色（十六进制） */
  accent: string;
  /** 对应的题目专题分类 */
  questionTopic: "all" | "heritage" | "culture" | "history" | "poetry";
  /** 源数据类别（用于筛选） */
  sourceCategories: string[];
};

/**
 * 专题列表数据
 * 包含 6 个主要专题
 */
export const topics: Topic[] = [
  {
    code: "all",
    title: "全部专题",
    subtitle: "3610项名录索引",
    description: "从全部非遗专题中随机出题，适合第一次体验完整地图标点玩法。",
    cover: "全",
    accent: "#2C5F6F",
    questionTopic: "all",
    sourceCategories: ["全部"],
  },
  {
    code: "craft",
    title: "匠作技艺",
    subtitle: "传统技艺 629项",
    description: "从陶瓷、织造、髹漆、造纸和器物工艺中寻找手艺的故乡。",
    cover: "艺",
    accent: "#C07B1A",
    questionTopic: "heritage",
    sourceCategories: ["传统技艺"],
  },
  {
    code: "festival",
    title: "节俗生活",
    subtitle: "民俗 492项",
    description: "沿着岁时节令、庙会礼俗和地方生活，理解日常里的文化坐标。",
    cover: "俗",
    accent: "#1A6B5A",
    questionTopic: "culture",
    sourceCategories: ["民俗"],
  },
  {
    code: "stage",
    title: "戏曲舞台",
    subtitle: "戏剧曲艺 686项",
    description: "追踪昆曲、地方戏、评弹和说唱艺术的流布路径。",
    cover: "戏",
    accent: "#8C5510",
    questionTopic: "heritage",
    sourceCategories: ["传统戏剧", "曲艺"],
  },
  {
    code: "music-dance",
    title: "音舞山河",
    subtitle: "音乐舞蹈 787项",
    description: "从民歌、长调、鼓舞、秧歌与民族舞蹈中听见山河。",
    cover: "舞",
    accent: "#4A7C8C",
    questionTopic: "heritage",
    sourceCategories: ["传统音乐", "传统舞蹈"],
  },
  {
    code: "story",
    title: "民间故事",
    subtitle: "民间文学 251项",
    description: "以传说、史诗、古歌和地方故事为线索，把口头传统放回地图。",
    cover: "文",
    accent: "#7C3AED",
    questionTopic: "poetry",
    sourceCategories: ["民间文学"],
  },
];

/**
 * 根据专题代码查找专题
 *
 * @param code - 专题代码
 * @returns 返回匹配的专题对象，未找到返回 undefined
 *
 * 设计说明：
 * - "今日挑战"作为特殊专题，每次调用都返回新对象
 * - 其他专题从静态列表中查找
 */
export function topicByCode(code: string | null | undefined) {
  // 特殊处理"今日挑战"专题
  if (code === "daily") {
    return {
      code: "daily" as TopicCode,
      title: "今日挑战",
      subtitle: "每日精选非遗题目",
      description: "每天一道精选非遗题目，连续打卡探索中国文化遗产。",
      cover: "日",
      accent: "#C07B1A",
      questionTopic: "all" as const,
      sourceCategories: ["全部"],
    };
  }
  return topics.find((topic) => topic.code === code);
}

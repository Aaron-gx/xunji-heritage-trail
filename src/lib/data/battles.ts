/**
 * 战役还原数据模块
 *
 * 定义历史战役的交互式还原数据：
 * - 平型关大捷：完整的时间线、地理坐标、互动环节
 * - 支持多种交互类型：点位标注、部署还原、选择题、快速判断
 * - 每个步骤包含叙述文本和可选的互动环节
 *
 * 设计说明：
 * 1. 战役还原采用时间线叙事结构
 * 2. 互动环节增强用户的历史参与感
 * 3. 地理坐标精确到战役实际发生地点
 */

/**
 * 战役地理坐标点
 */
export type BattlePoint = {
  /** 地点名称 */
  name: string;
  /** 纬度 */
  lat: number;
  /** 经度 */
  lng: number;
};

/**
 * 选择题选项
 */
export type BattleChoice = {
  /** 选项标签 */
  label: string;
  /** 选项值 */
  value: string;
};

/**
 * 互动环节类型（联合类型）
 *
 * 支持 5 种互动类型：
 * - point: 地图标点
 * - deploy: 部署还原
 * - choice: 选择题
 * - quick: 快速判断
 * - restore: 位置还原
 */
export type BattleInteraction =
  | {
      type: "point";
      title: string;
      prompt: string;
      reveal: string;
      target: BattlePoint;
    }
  | {
      type: "deploy";
      title: string;
      prompt: string;
      reveal: string;
      target: BattlePoint;
    }
  | {
      type: "choice";
      title: string;
      prompt: string;
      choices: BattleChoice[];
      answer: string;
      reveal: string;
    }
  | {
      type: "quick";
      title: string;
      prompt: string;
      choices: BattleChoice[];
      answer: string;
      reveal: string;
    }
  | {
      type: "restore";
      title: string;
      prompt: string;
      reveal: string;
      target: BattlePoint;
    };

/**
 * 战役步骤
 */
export type BattleStep = {
  /** 步骤 ID */
  id: string;
  /** 时间点（如 "05:20"） */
  time: string;
  /** 步骤标题 */
  title: string;
  /** 叙述文本 */
  narration: string;
  /** 可选的互动环节 */
  interaction?: BattleInteraction;
};

/**
 * 战役完整记录
 */
export type BattleRecord = {
  /** 战役标识符（URL 友好） */
  slug: string;
  /** 战役名称 */
  name: string;
  /** 战役日期 */
  date: string;
  /** 战役地点 */
  location: string;
  /** 副标题 */
  subtitle: string;
  /** 地图中心点 */
  center: BattlePoint;
  /** 地图缩放级别 */
  zoom: number;
  /** 关键地理坐标点 */
  points: {
    lingqiu: BattlePoint;
    pingxingguan: BattlePoint;
    ambushNorth: BattlePoint;
    ambushSouth: BattlePoint;
    withdrawal: BattlePoint;
  };
  /** 行军路线 */
  routes: {
    enemyAdvance: BattlePoint[];
    northAmbush: BattlePoint[];
    southAmbush: BattlePoint[];
    withdrawal: BattlePoint[];
  };
  /** 战役步骤 */
  steps: BattleStep[];
  /** 战役结果 */
  result: {
    stats: string[];
    meaning: string;
  };
};

/**
 * 战役数据列表
 * 目前包含平型关大捷的完整还原数据
 */
export const battles: BattleRecord[] = [
  {
    slug: "pingxingguan",
    name: "平型关大捷",
    date: "1937年9月25日",
    location: "山西灵丘",
    subtitle: "沿峡谷公路展开的伏击战还原",
    center: { name: "乔沟主战场", lat: 39.325, lng: 113.985 },
    zoom: 11,
    points: {
      lingqiu: { name: "灵丘方向", lat: 39.438, lng: 114.23 },
      pingxingguan: { name: "平型关关口", lat: 39.3209, lng: 113.9236 },
      ambushNorth: { name: "乔沟北侧山地伏击阵地", lat: 39.348, lng: 113.988 },
      ambushSouth: { name: "乔沟南侧山地伏击阵地", lat: 39.303, lng: 113.988 },
      withdrawal: { name: "战后转移方向", lat: 39.36, lng: 113.86 },
    },
    routes: {
      enemyAdvance: [
        { name: "灵丘方向", lat: 39.438, lng: 114.23 },
        { name: "小寨村附近", lat: 39.35, lng: 114.07 },
        { name: "乔沟东口", lat: 39.334, lng: 114.025 },
        { name: "乔沟主战场", lat: 39.324, lng: 113.985 },
        { name: "平型关关口", lat: 39.3209, lng: 113.9236 },
      ],
      northAmbush: [
        { name: "北侧山地", lat: 39.348, lng: 113.988 },
        { name: "乔沟夹击点", lat: 39.326, lng: 113.99 },
      ],
      southAmbush: [
        { name: "南侧山地", lat: 39.303, lng: 113.988 },
        { name: "乔沟夹击点", lat: 39.326, lng: 113.99 },
      ],
      withdrawal: [
        { name: "乔沟主战场", lat: 39.324, lng: 113.985 },
        { name: "战后转移方向", lat: 39.36, lng: 113.86 },
      ],
    },
    steps: [
      {
        id: "hide",
        time: "05:20",
        title: "凌晨潜伏",
        narration:
          "第115师各部连夜向乔沟一带秘密开进，在公路两侧山地展开潜伏，等待战场条件成熟。",
      },
      {
        id: "ready",
        time: "06:00",
        title: "伏击就绪",
        narration:
          "343旅、344旅依托山地和峡谷展开部署，战场中心逐渐指向平型关附近的乔沟公路。",
        interaction: {
          type: "deploy",
          title: "部署还原",
          prompt: "从地图上看，最适合形成伏击的阵地应靠近哪里？请点击你判断的山地位置。",
          target: { name: "乔沟北侧山地伏击阵地", lat: 39.348, lng: 113.988 },
          reveal:
            "历史部署依托公路两侧山地形成交叉火力。隐蔽、居高临下和道路受限，是伏击条件成立的关键。",
        },
      },
      {
        id: "command",
        time: "06:30",
        title: "指挥所确认部署",
        narration:
          "指挥所确认各部位置，等待日军车队进入峡谷。此时战斗尚未打响，隐蔽比主动暴露更重要。",
      },
      {
        id: "advance",
        time: "07:20",
        title: "车队沿公路西进",
        narration:
          "日军辎重车队从灵丘方向沿公路推进，队列逐渐进入狭窄路段，战场态势开始收紧。",
        interaction: {
          type: "choice",
          title: "历史决策理解",
          prompt: "当前前锋已经进入峡谷，队尾尚未完全进入伏击范围。历史上更接近实际的处理是什么？",
          choices: [
            { label: "继续等待，待主力进入峡谷后再发起攻击", value: "wait" },
            { label: "立即开火，先打击前锋部队", value: "attack-now" },
            { label: "脱离阵地，转入远距离追击", value: "leave" },
          ],
          answer: "wait",
          reveal:
            "历史上强调等待有利时机。过早行动会暴露部署，等主力进入受限地形后，伏击效果才更完整。",
        },
      },
      {
        id: "trap",
        time: "07:50",
        title: "主力进入峡谷",
        narration:
          "车队全部进入乔沟一带，公路、山地和队列长度共同形成了伏击战的关键空间。",
        interaction: {
          type: "point",
          title: "地形判断",
          prompt: "请在地图上标出你认为伏击战最关键的峡谷公路位置。",
          target: { name: "乔沟主战场", lat: 39.324, lng: 113.985 },
          reveal:
            "关键位置靠近平型关附近的峡谷公路。道路狭窄使部队难以展开，两侧山地则提供了伏击视角。",
        },
      },
      {
        id: "assault",
        time: "09:00",
        title: "全线总攻",
        narration:
          "两侧山地的部队同时压上，战场从行军状态转入夹击状态，包围圈在地图上合拢。",
        interaction: {
          type: "quick",
          title: "快速判断",
          prompt: "乔沟地形对伏击战最重要的作用是什么？",
          choices: [
            { label: "居高临下，限制对方展开", value: "height" },
            { label: "水路便利，便于补给", value: "water" },
            { label: "地势开阔，适合正面推进", value: "plain" },
          ],
          answer: "height",
          reveal:
            "关键在于居高临下和限制展开。峡谷地形让队列难以迅速改变阵形，也让两侧伏击更具突然性。",
        },
      },
      {
        id: "fight",
        time: "10:30",
        title: "激战与缴获",
        narration:
          "战斗持续推进，日军队列陷入混乱，大量辎重车辆和军需物资成为战场焦点。",
      },
      {
        id: "withdraw",
        time: "11:30",
        title: "收尾与撤出",
        narration:
          "战斗接近尾声后，部队需要在达成战役目的和避免与后续增援长期消耗之间做出取舍。",
        interaction: {
          type: "choice",
          title: "理解战术取舍",
          prompt: "如果后续增援可能接近，历史上更合理的战术原则是什么？",
          choices: [
            { label: "速战速决，及时撤出", value: "withdraw" },
            { label: "继续扩大追击，拉长战线", value: "pursue" },
          ],
          answer: "withdraw",
          reveal:
            "速战速决更符合当时条件。武器弹药有限时，避免被拖入长期消耗，是这类伏击战的重要原则。",
        },
      },
      {
        id: "victory",
        time: "12:00",
        title: "战役定格",
        narration:
          "地图上留下了推进路线、伏击阵地、交战中心和撤出方向。战役记忆最终落到真实地理位置上。",
        interaction: {
          type: "restore",
          title: "位置还原",
          prompt: "请在地图上标出平型关大捷发生地附近的位置。",
          target: { name: "乔沟主战场", lat: 39.324, lng: 113.985 },
          reveal:
            "平型关位于山西灵丘一带。先观看战役过程，再完成选点，可以把历史事件与地理空间真正连接起来。",
        },
      },
    ],
    result: {
      stats: ["歼灭日军一千余人", "缴获一批武器装备和军需物资", "以伏击战形式取得重要胜利"],
      meaning:
        "这场战役常被概括为全面抗战爆发以来中国军队取得的重要胜利之一，对鼓舞抗战信心具有重要意义。",
    },
  },
];

/**
 * 根据标识符查找战役
 *
 * @param slug - 战役标识符
 * @returns 返回匹配的战役记录，未找到返回第一条战役
 *
 * 设计说明：
 * - 如果未找到匹配的战役，默认返回第一条（平型关大捷）
 * - 确保总有战役数据可用
 */
export function battleBySlug(slug: string | null | undefined) {
  return battles.find((battle) => battle.slug === slug) ?? battles[0];
}

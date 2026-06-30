/**
 * 成就徽章数据模块
 *
 * 定义四大类成就徽章：
 * - 答题成就：完成省份题包后解锁的文化徽章
 * - 工坊成就：创作工坊作品解锁的成就
 * - 社区成就：参与社区互动解锁的成就
 * - 探索成就：浏览非遗项目解锁的成就
 *
 * 每个徽章记录解锁状态、解锁条件和解锁日期。
 */

/**
 * 徽章分类
 */
export type BadgeCategory = "答题" | "工坊" | "社区" | "探索";

/**
 * 徽章数据类型
 */
export type Badge = {
  /** 徽章唯一标识 */
  id: string;
  /** 徽章代码（英文缩写） */
  code: string;
  /** 徽章标题 */
  title: string;
  /** 徽章描述 */
  description: string;
  /** 徽章图片路径 */
  image: string;
  /** 成就分类 */
  category: BadgeCategory;
  /** 对应的省份（仅答题类徽章） */
  province?: string;
  /** 是否已解锁 */
  isUnlocked: boolean;
  /** 解锁条件描述 */
  unlockCondition: string;
  /** 解锁日期（已解锁的才有） */
  unlockedDate?: string;
};

/**
 * 所有成就徽章数据列表
 */
export const badges: Badge[] = [
  /* ── 答题成就（省份文化徽章）── */

  {
    id: "quiz-guangxi",
    code: "guangxi",
    title: "八桂山水徽章",
    description: "以山水与民族纹样为线索，记录八桂大地的非遗记忆。",
    image: "/badges/guangxi.png",
    category: "答题",
    province: "广西",
    isUnlocked: true,
    unlockCondition: "完成广西题包全部题目",
    unlockedDate: "2025-03-15",
  },
  {
    id: "quiz-guangdong",
    code: "guangdong",
    title: "岭南风华徽章",
    description: "从广府、潮汕到客家，点亮岭南文化的流动脉络。",
    image: "/badges/guangdong.png",
    category: "答题",
    province: "广东",
    isUnlocked: true,
    unlockCondition: "完成广东题包全部题目",
    unlockedDate: "2025-04-02",
  },
  {
    id: "quiz-yunnan",
    code: "yunnan",
    title: "云岭万象徽章",
    description: "在多民族交汇的云岭大地，收藏山川与风物的文化坐标。",
    image: "/badges/yunnan.png",
    category: "答题",
    province: "云南",
    isUnlocked: true,
    unlockCondition: "完成云南题包全部题目",
    unlockedDate: "2025-05-10",
  },
  {
    id: "quiz-beijing",
    code: "beijing",
    title: "燕京古韵徽章",
    description: "皇城根下，胡同深处，收藏京华六百年的非遗记忆。",
    image: "/badges/placeholder.jpg",
    category: "答题",
    province: "北京",
    isUnlocked: false,
    unlockCondition: "完成北京题包全部题目",
  },
  {
    id: "quiz-shanghai",
    code: "shanghai",
    title: "浦江风华徽章",
    description: "海派文化的交汇之地，记录石库门与弄堂里的非遗故事。",
    image: "/badges/placeholder.jpg",
    category: "答题",
    province: "上海",
    isUnlocked: false,
    unlockCondition: "完成上海题包全部题目",
  },
  {
    id: "quiz-sichuan",
    code: "sichuan",
    title: "蜀地锦绣徽章",
    description: "天府之国，锦官城外，收藏蜀绣、川剧与三星堆的文化密码。",
    image: "/badges/placeholder.jpg",
    category: "答题",
    province: "四川",
    isUnlocked: false,
    unlockCondition: "完成四川题包全部题目",
  },
  {
    id: "quiz-zhejiang",
    code: "zhejiang",
    title: "钱塘雅韵徽章",
    description: "江南水乡，丝绸之府，记录西湖龙井与龙泉青瓷的雅致传承。",
    image: "/badges/placeholder.jpg",
    category: "答题",
    province: "浙江",
    isUnlocked: false,
    unlockCondition: "完成浙江题包全部题目",
  },
  {
    id: "quiz-fujian",
    code: "fujian",
    title: "闽海流风徽章",
    description: "武夷山下，闽南红砖，收藏福建茶文化与海上丝路的非遗印记。",
    image: "/badges/placeholder.jpg",
    category: "答题",
    province: "福建",
    isUnlocked: false,
    unlockCondition: "完成福建题包全部题目",
  },

  /* ── 工坊成就 ── */

  {
    id: "workshop-first",
    code: "workshop-first",
    title: "初出茅庐",
    description: "迈出传承的第一步，在工坊中创作了第一件非遗作品。",
    image: "/badges/placeholder.jpg",
    category: "工坊",
    isUnlocked: false,
    unlockCondition: "首次创作工坊作品",
  },
  {
    id: "workshop-five",
    code: "workshop-five",
    title: "能工巧匠",
    description: "技艺日渐精进，已创作 5 件工坊作品，渐入佳境。",
    image: "/badges/placeholder.jpg",
    category: "工坊",
    isUnlocked: false,
    unlockCondition: "创作 5 件工坊作品",
  },
  {
    id: "workshop-twenty",
    code: "workshop-twenty",
    title: "非遗匠人",
    description: "匠心独运，已创作 20 件工坊作品，堪称非遗传承达人。",
    image: "/badges/placeholder.jpg",
    category: "工坊",
    isUnlocked: false,
    unlockCondition: "创作 20 件工坊作品",
  },

  /* ── 社区成就 ── */

  {
    id: "community-first-post",
    code: "community-first-post",
    title: "初来乍到",
    description: "在非遗社区发出了第一篇帖子，开启了交流分享之旅。",
    image: "/badges/placeholder.jpg",
    category: "社区",
    isUnlocked: false,
    unlockCondition: "首次发帖",
  },
  {
    id: "community-ten-posts",
    code: "community-ten-posts",
    title: "活跃分子",
    description: "已在社区发表 10 篇帖子，是大家熟悉的活跃面孔。",
    image: "/badges/placeholder.jpg",
    category: "社区",
    isUnlocked: false,
    unlockCondition: "发帖 10 篇",
  },
  {
    id: "community-hundred-likes",
    code: "community-hundred-likes",
    title: "人气王",
    description: "收获 100 个赞，你的分享深受社区成员喜爱。",
    image: "/badges/placeholder.jpg",
    category: "社区",
    isUnlocked: false,
    unlockCondition: "获得 100 个赞",
  },

  /* ── 探索成就 ── */

  {
    id: "explore-ten",
    code: "explore-ten",
    title: "初窥门径",
    description: "浏览了 10 个非遗项目，开始了解中华非遗的博大精深。",
    image: "/badges/placeholder.jpg",
    category: "探索",
    isUnlocked: false,
    unlockCondition: "浏览 10 个非遗项目",
  },
  {
    id: "explore-fifty",
    code: "explore-fifty",
    title: "博古通今",
    description: "浏览了 50 个非遗项目，已是非遗领域的博学之士。",
    image: "/badges/placeholder.jpg",
    category: "探索",
    isUnlocked: false,
    unlockCondition: "浏览 50 个非遗项目",
  },
  {
    id: "explore-all",
    code: "explore-all",
    title: "全览群书",
    description: "浏览了全部非遗项目，堪称非遗文化的全景探索者。",
    image: "/badges/placeholder.jpg",
    category: "探索",
    isUnlocked: false,
    unlockCondition: "浏览全部非遗项目",
  },
];

/**
 * 成就分类列表
 */
export const BADGE_CATEGORIES: BadgeCategory[] = ["答题", "工坊", "社区", "探索"];

/**
 * 向后兼容：省份徽章列表（已解锁的答题类徽章）
 */
export const provinceBadges = badges.filter((b) => b.category === "答题");

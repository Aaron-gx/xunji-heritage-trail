/**
 * 二十四节气数据模块
 *
 * 定义中国传统二十四节气的完整数据：
 * - 每个节气包含名称、日期、简介、习俗、关联非遗项目等
 * - 提供 getCurrentSolarTerm() 根据当前日期返回当令节气
 *
 * 设计说明：
 * 1. 节气按公历日期排列，每月两个节气（上半年约在 6 日和 21 日，下半年约在 8 日和 23 日）
 * 2. heritageIds 关联 data/ihchina/projects.json 中的 source_id
 * 3. 颜色配色参考四季物候：春绿、夏红、秋金、冬蓝
 */

/**
 * 节气数据接口
 */
export interface SolarTerm {
  /** 节气唯一标识 */
  id: string;
  /** 节气中文名称 */
  name: string;
  /** 节气英文名称 */
  englishName: string;
  /** 日期区间描述（如 2月3日—5日） */
  period: string;
  /** 月份索引 0-11（0 = 一月） */
  monthIndex: number;
  /** 月内序号 1 或 2（每月两个节气） */
  orderInMonth: number;
  /** 节气简介 */
  summary: string;
  /** 时令习俗列表 */
  customs: string[];
  /** 关联非遗项目的 source_id 列表 */
  heritageIds: string[];
  /** 时令活动建议 */
  activities: string[];
  /** 主题色（十六进制） */
  color: string;
  /** 图标 emoji */
  icon: string;
  /** 粒子类型标识（可选，用于驱动独立粒子动画，默认按季节） */
  particleType?: string;
}

/**
 * 二十四节气完整数据
 *
 * 顺序按公历年份排列：小寒 → 大寒 → 立春 → ... → 冬至
 * 每个节气配有主题色，春绿、夏红、秋金、冬蓝
 */
export const SOLAR_TERMS: SolarTerm[] = [
  // ── 冬季（1月）──
  {
    id: "xiaohan",
    name: "小寒",
    englishName: "Minor Cold",
    period: "1月5日—7日",
    monthIndex: 0,
    orderInMonth: 1,
    summary: "小寒标志着进入一年中最寒冷的时段。冷气积久而寒，但尚未到达极点。此时腊梅初绽，喜鹊始巢，大雁北乡。",
    customs: ["吃腊八粥", "探梅赏梅", "画图数九", "准备年货"],
    heritageIds: ["15059", "23622"],
    activities: ["腊八节品粥", "踏雪寻梅", "九九消寒图"],
    color: "#4A6FA5",
    icon: "❄️",
  },
  {
    id: "dahan",
    name: "大寒",
    englishName: "Major Cold",
    period: "1月20日—21日",
    monthIndex: 0,
    orderInMonth: 2,
    summary: "大寒是二十四节气中最后一个节气，意为天气寒冷到极点。此时正值辞旧迎新之际，人们开始忙着准备春节。",
    customs: ["除旧布新", "腌制年肴", "准备年货", "尾牙祭"],
    heritageIds: ["15059"],
    activities: ["写春联", "备年货", "扫尘除旧"],
    color: "#3A5A8C",
    icon: "🧊",
  },
  // ── 春季（2月-4月）──
  {
    id: "lichun",
    name: "立春",
    englishName: "Beginning of Spring",
    period: "2月3日—5日",
    monthIndex: 1,
    orderInMonth: 1,
    summary: "立春是二十四节气之首，标志着新一轮节气循环的开始。万物复苏，春回大地。民间有「咬春」习俗，吃春饼、春卷以迎新春。",
    customs: ["咬春吃春饼", "打春牛", "戴春鸡", "迎春接福"],
    heritageIds: ["14904", "14905", "15060"],
    activities: ["立春祭", "踏春迎新", "品春饼春卷"],
    color: "#5B8C5A",
    icon: "🌱",
  },
  {
    id: "yushui",
    name: "雨水",
    englishName: "Rain Water",
    period: "2月18日—20日",
    monthIndex: 1,
    orderInMonth: 2,
    summary: "雨水节气意味着降雨开始，雨量渐增。气温回升，冰雪融化。此时獭祭鱼，候雁北，草木萌动，大地呈现生机勃勃的景象。",
    customs: ["回娘屋", "撞拜寄", "占稻色", "接寿"],
    heritageIds: ["15059"],
    activities: ["观察春雨", "踏青赏绿", "种植育苗"],
    color: "#6B9B6A",
    icon: "🌧️",
  },
  {
    id: "jingzhe",
    name: "惊蛰",
    englishName: "Awakening of Insects",
    period: "3月5日—7日",
    monthIndex: 2,
    orderInMonth: 1,
    summary: "惊蛰意为春雷乍动，惊醒了蛰伏在土壤中冬眠的动物。桃花红、李花白，黄鹂鸣叫、鹰化为鸠，是春耕的重要时节。",
    customs: ["祭白虎", "打小人", "吃梨润肺", "蒙鼓皮"],
    heritageIds: ["15059"],
    activities: ["吃梨养生", "春耕开始", "观察昆虫苏醒"],
    color: "#7BAA7A",
    icon: "🐞",
  },
  {
    id: "chunfen",
    name: "春分",
    englishName: "Spring Equinox",
    period: "3月20日—22日",
    monthIndex: 2,
    orderInMonth: 2,
    summary: "春分这一天太阳直射赤道，昼夜几乎相等。春分后北半球白昼渐长。燕子飞来，雷乃发声，始电。民间有「春分到，蛋儿俏」的说法。",
    customs: ["竖蛋", "吃春菜", "送春牛图", "放风筝"],
    heritageIds: ["15064", "15062"],
    activities: ["竖蛋游戏", "放风筝", "踏青采野菜"],
    color: "#8ABA89",
    icon: "🌸",
  },
  {
    id: "qingming",
    name: "清明",
    englishName: "Pure Brightness",
    period: "4月4日—6日",
    monthIndex: 3,
    orderInMonth: 1,
    summary: "清明既是节气也是传统节日。此时天气晴朗，草木繁茂。桐始华，田鼠化为鴽，虹始见。民间扫墓祭祖、踏青郊游、放风筝。",
    customs: ["扫墓祭祖", "踏青郊游", "放风筝", "插柳戴柳", "吃青团"],
    heritageIds: ["14907", "14434"],
    activities: ["清明祭扫", "踏青赏春", "放风筝", "品青团"],
    color: "#5A9B5A",
    icon: "🌿",
  },
  {
    id: "guyu",
    name: "谷雨",
    englishName: "Grain Rain",
    period: "4月19日—21日",
    monthIndex: 3,
    orderInMonth: 2,
    summary: "谷雨意为「雨生百谷」，是春季最后一个节气。此时降雨增加，有利于谷物生长。萍始生，鸣鸠拂其羽，戴胜降于桑。有「谷雨采茶」的传统。",
    customs: ["采谷雨茶", "食香椿", "赏牡丹", "祭仓颉"],
    heritageIds: ["14605", "15059"],
    activities: ["品谷雨茶", "赏牡丹花会", "吃香椿芽"],
    color: "#4A8B4A",
    icon: "🍵",
  },
  // ── 夏季（5月-7月）──
  {
    id: "lixia",
    name: "立夏",
    englishName: "Beginning of Summer",
    period: "5月5日—7日",
    monthIndex: 4,
    orderInMonth: 1,
    summary: "立夏标志着夏天开始，气温显著升高，万物生长旺盛。蝼蝈鸣，蚯蚓出，王瓜生。民间有「立夏吃蛋」和「称人」的习俗。",
    customs: ["立夏吃蛋", "称人", "尝三鲜", "斗蛋"],
    heritageIds: ["23867", "15059"],
    activities: ["立夏称人", "斗蛋游戏", "品尝时鲜"],
    color: "#C07B1A",
    icon: "☀️",
  },
  {
    id: "xiaoman",
    name: "小满",
    englishName: "Grain Buds",
    period: "5月20日—22日",
    monthIndex: 4,
    orderInMonth: 2,
    summary: "小满意为夏熟作物的籽粒开始灌浆饱满，但还未成熟。苦菜秀，靡草死，麦秋至。此时正是农事繁忙的时节。",
    customs: ["祭车神", "祈蚕节", "食苦菜", "抢水"],
    heritageIds: ["15059"],
    activities: ["食苦菜清热", "观麦浪", "养蚕体验"],
    color: "#D08B2A",
    icon: "🌾",
  },
  {
    id: "mangzhong",
    name: "芒种",
    englishName: "Grain in Ear",
    period: "6月5日—7日",
    monthIndex: 5,
    orderInMonth: 1,
    summary: "芒种意为「有芒的麦子快收，有芒的稻子可种」，是农事最为繁忙的节气。螳螂生，鵙始鸣，反舌无声。此时临近端午，民间有送花神的习俗。",
    customs: ["送花神", "安苗", "煮梅", "打泥巴仗"],
    heritageIds: ["23869", "15059"],
    activities: ["开犁节", "煮梅品酒", "插秧体验"],
    color: "#E09B3A",
    icon: "🌽",
  },
  {
    id: "xiazhi",
    name: "夏至",
    englishName: "Summer Solstice",
    period: "6月21日—22日",
    monthIndex: 5,
    orderInMonth: 2,
    summary: "夏至这一天北半球白昼最长，夜晚最短。鹿角解，蝉始鸣，半夏生。民间有「冬至饺子夏至面」的食俗，夏至吃面寓意长寿。",
    customs: ["夏至吃面", "祭神祀祖", "消夏避伏", "称人"],
    heritageIds: ["15059"],
    activities: ["吃夏至面", "消夏避暑", "观蝉鸣"],
    color: "#F0AB4A",
    icon: "🌞",
  },
  {
    id: "xiaoshu",
    name: "小暑",
    englishName: "Minor Heat",
    period: "7月6日—8日",
    monthIndex: 6,
    orderInMonth: 1,
    summary: "小暑意为天气开始炎热，但还没到最热。温风至，蟋蟀居宇，鹰始鸷。此时正值「三伏天」前夕，民间有「头伏饺子二伏面」的食俗。",
    customs: ["食新", "吃饺子", "晒伏", "簪茉莉"],
    heritageIds: ["15059"],
    activities: ["晒书晒衣", "食新尝鲜", "赏荷花"],
    color: "#E0743A",
    icon: "🔥",
  },
  {
    id: "dashu",
    name: "大暑",
    englishName: "Major Heat",
    period: "7月22日—24日",
    monthIndex: 6,
    orderInMonth: 2,
    summary: "大暑是一年中最热的节气。腐草为萤，土润溽暑，大雨时行。此时正值中伏，民间有饮伏茶、晒伏姜的习俗，浙江台州有「送大暑船」的传统。",
    customs: ["饮伏茶", "晒伏姜", "烧伏香", "送大暑船"],
    heritageIds: ["23868", "15059"],
    activities: ["送大暑船", "饮伏茶", "赏萤火虫"],
    color: "#D0502A",
    icon: "🏖️",
  },
  // ── 秋季（8月-10月）──
  {
    id: "liqiu",
    name: "立秋",
    englishName: "Beginning of Autumn",
    period: "8月7日—9日",
    monthIndex: 7,
    orderInMonth: 1,
    summary: "立秋标志着秋天开始，但暑气未消。凉风至，白露生，寒蝉鸣。民间有「贴秋膘」的习俗，通过吃肉来补偿夏天的消耗。",
    customs: ["贴秋膘", "咬秋", "晒秋", "秋社"],
    heritageIds: ["15065", "15059"],
    activities: ["贴秋膘", "啃西瓜", "晒秋"],
    color: "#C07B1A",
    icon: "🍂",
  },
  {
    id: "chushu",
    name: "处暑",
    englishName: "End of Heat",
    period: "8月22日—24日",
    monthIndex: 7,
    orderInMonth: 2,
    summary: "处暑意为「暑气至此而止」，炎热即将过去。鹰乃祭鸟，天地始肃，禾乃登。此时秋高气爽，民间有放河灯、开渔节的习俗。",
    customs: ["放河灯", "开渔节", "吃鸭子", "煎药茶"],
    heritageIds: ["15059"],
    activities: ["放河灯", "沿海观开渔", "吃鸭养生"],
    color: "#B88B2A",
    icon: "🎐",
  },
  {
    id: "bailu",
    name: "白露",
    englishName: "White Dew",
    period: "9月7日—9日",
    monthIndex: 8,
    orderInMonth: 1,
    summary: "白露意为天气转凉，清晨露水凝结成白色。鸿雁来，玄鸟归，群鸟养羞。此时秋意渐浓，民间有「白露身不露」的说法，还有饮白露茶的习俗。",
    customs: ["收清露", "饮白露茶", "酿白露米酒", "祭禹王"],
    heritageIds: ["15059"],
    activities: ["饮白露茶", "观候鸟南飞", "品龙眼"],
    color: "#A89B3A",
    icon: "💧",
  },
  {
    id: "qiufen",
    name: "秋分",
    englishName: "Autumn Equinox",
    period: "9月22日—24日",
    monthIndex: 8,
    orderInMonth: 2,
    summary: "秋分这一天太阳再次直射赤道，昼夜平分。雷始收声，蛰虫坯户，水始涸。此时正值中秋前后，秋高气爽，丹桂飘香，是赏月的好时节。",
    customs: ["祭月赏月", "吃秋菜", "送秋牛", "竖蛋"],
    heritageIds: ["14931", "15059"],
    activities: ["中秋赏月", "品桂花酒", "竖蛋"],
    color: "#98AB4A",
    icon: "🌕",
  },
  {
    id: "hanlu",
    name: "寒露",
    englishName: "Cold Dew",
    period: "10月8日—9日",
    monthIndex: 9,
    orderInMonth: 1,
    summary: "寒露意为气温更低，露水更寒。鸿雁来宾，雀入大水为蛤，菊有黄华。此时正值重阳节前后，民间有登高望远、赏菊饮酒的习俗。",
    customs: ["登高望远", "赏菊花", "饮菊花酒", "插茱萸"],
    heritageIds: ["14939", "15059"],
    activities: ["重阳登高", "赏菊饮酒", "插茱萸"],
    color: "#889B5A",
    icon: "🍁",
  },
  {
    id: "shuangjiang",
    name: "霜降",
    englishName: "Frost's Descent",
    period: "10月23日—24日",
    monthIndex: 9,
    orderInMonth: 2,
    summary: "霜降是秋季最后一个节气，意为天气渐冷、开始降霜。豺乃祭兽，草木黄落，蛰虫咸俯。民间有「霜降吃柿子」的习俗，广西壮族有霜降节传统。",
    customs: ["吃柿子", "赏红叶", "进补", "壮族霜降节"],
    heritageIds: ["15066", "15059"],
    activities: ["赏红叶", "吃柿子", "壮族霜降节"],
    color: "#9F3E2F",
    icon: "🍂",
  },
  // ── 冬季（11月-12月）──
  {
    id: "lidong",
    name: "立冬",
    englishName: "Beginning of Winter",
    period: "11月7日—8日",
    monthIndex: 10,
    orderInMonth: 1,
    summary: "立冬标志着冬天开始，万物收藏。水始冰，地始冻，雉入大水为蜃。民间有「立冬补冬」的习俗，北方吃饺子，南方吃鸡鸭鱼肉进补。",
    customs: ["补冬", "吃饺子", "酿黄酒", "扫疥"],
    heritageIds: ["14368", "15059"],
    activities: ["立冬进补", "吃饺子", "酿冬酒"],
    color: "#5A7AA5",
    icon: "🧥",
  },
  {
    id: "xiaoxue",
    name: "小雪",
    englishName: "Minor Snow",
    period: "11月22日—23日",
    monthIndex: 10,
    orderInMonth: 2,
    summary: "小雪意为开始降雪，但雪量不大。虹藏不见，天气上升地气下降，闭塞而成冬。民间有腌腊肉、吃糍粑的习俗，为过冬做准备。",
    customs: ["腌腊肉", "吃糍粑", "晒鱼干", "酿小雪酒"],
    heritageIds: ["15059"],
    activities: ["腌腊肉", "打糍粑", "品刨汤"],
    color: "#4A6A95",
    icon: "🌨️",
  },
  {
    id: "daxue",
    name: "大雪",
    englishName: "Major Snow",
    period: "12月6日—8日",
    monthIndex: 11,
    orderInMonth: 1,
    summary: "大雪意为降雪量增多，地面可能积雪。鹖鴠不鸣，虎始交，荔挺出。民间有「大雪进补」的习俗，「冬天进补，开春打虎」。",
    customs: ["大雪进补", "腌肉", "观雪赏雪", "吃红薯粥"],
    heritageIds: ["15059"],
    activities: ["赏雪景", "进补养生", "观封河"],
    color: "#3A5A85",
    icon: "⛄",
  },
  {
    id: "dongzhi",
    name: "冬至",
    englishName: "Winter Solstice",
    period: "12月21日—23日",
    monthIndex: 11,
    orderInMonth: 2,
    summary: "冬至这一天北半球白昼最短、夜晚最长。蚯蚓结，麋角解，水泉动。冬至是重要传统节日，「冬至大如年」，北方吃饺子，南方吃汤圆。浙江三门有祭冬习俗。",
    customs: ["吃饺子", "吃汤圆", "祭祖", "数九", "三门祭冬"],
    heritageIds: ["15063", "15059"],
    activities: ["冬至祭祖", "吃饺子汤圆", "画九九消寒图"],
    color: "#2A4A75",
    icon: "🥟",
  },
];

/**
 * 节气近似日期表（公历）
 * 用于根据当前日期判断当令节气
 * 每项为 [月份(1-12), 日] 格式，表示该节气的起始日期
 */
const SOLAR_TERM_DATES: { id: string; month: number; day: number }[] = [
  { id: "xiaohan", month: 1, day: 6 },
  { id: "dahan", month: 1, day: 20 },
  { id: "lichun", month: 2, day: 4 },
  { id: "yushui", month: 2, day: 19 },
  { id: "jingzhe", month: 3, day: 6 },
  { id: "chunfen", month: 3, day: 21 },
  { id: "qingming", month: 4, day: 5 },
  { id: "guyu", month: 4, day: 20 },
  { id: "lixia", month: 5, day: 6 },
  { id: "xiaoman", month: 5, day: 21 },
  { id: "mangzhong", month: 6, day: 6 },
  { id: "xiazhi", month: 6, day: 21 },
  { id: "xiaoshu", month: 7, day: 7 },
  { id: "dashu", month: 7, day: 23 },
  { id: "liqiu", month: 8, day: 8 },
  { id: "chushu", month: 8, day: 23 },
  { id: "bailu", month: 9, day: 8 },
  { id: "qiufen", month: 9, day: 23 },
  { id: "hanlu", month: 10, day: 8 },
  { id: "shuangjiang", month: 10, day: 24 },
  { id: "lidong", month: 11, day: 7 },
  { id: "xiaoxue", month: 11, day: 22 },
  { id: "daxue", month: 12, day: 7 },
  { id: "dongzhi", month: 12, day: 22 },
];

/**
 * 根据当前日期返回当令节气的 id
 *
 * 算法说明：
 * - 将 SOLAR_TERM_DATES 按公历日期排序后逐一遍历
 * - 找到最后一个起始日期不超过当前日期的节气
 * - 如果当前日期在冬至之后、小寒之前，则当令节气为冬至
 *
 * @param date - 可选的日期参数，默认使用当前日期
 * @returns 当令节气的 id
 */
export function getCurrentSolarTerm(date: Date = new Date()): string {
  const month = date.getMonth() + 1; // getMonth() 返回 0-11，转换为 1-12
  const day = date.getDate();

  // 将当前日期转换为一个可比的数值（月份 * 100 + 日）
  const current = month * 100 + day;

  let currentTermId = "dongzhi"; // 默认为冬至（跨年时）

  for (const term of SOLAR_TERM_DATES) {
    const termDate = term.month * 100 + term.day;
    if (current >= termDate) {
      currentTermId = term.id;
    } else {
      break; // 日期已超过当前节气，停止遍历
    }
  }

  return currentTermId;
}

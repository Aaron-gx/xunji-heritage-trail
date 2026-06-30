/**
 * 种子题目数据模块
 *
 * 提供系统初始化所需的预定义题目：
 * - 涵盖非遗、文化、历史、诗词四大专题
 * - 每道题包含完整的地理坐标、提示信息和文化内容
 * - 用于演示环境和新用户引导
 *
 * 设计说明：
 * 1. 题目设计遵循"从线索到地点"的认知逻辑
 * 2. 每道题都有明确的地理坐标，支持距离评分
 * 3. 文化内容提供学习价值，增强用户体验
 */

/**
 * 种子题目数据类型
 */
export type SeedQuestion = {
  /** 专题分类 */
  topic: "heritage" | "culture" | "history" | "poetry";
  /** 题目标题（问题描述） */
  title: string;
  /** 非遗项目名称 */
  heritageName: string;
  /** 项目类别 */
  category: string;
  /** 难度等级（1-5） */
  difficulty: number;
  /** 正确答案纬度 */
  correctLat: number;
  /** 正确答案经度 */
  correctLng: number;
  /** 所在省份 */
  province: string;
  /** 省份代码 */
  provinceCode: string;
  /** 所属大区 */
  region: string;
  /** 所在城市 */
  city: string;
  /** AI 生成的题目图片 URL */
  aiImageUrl: string;
  /** 图片生成提示词 */
  prompt: string;
  /** 给用户的提示信息 */
  hint: string;
  /** 文化背景内容 */
  cultureContent: string;
};

/**
 * 种子题目数据列表
 * 包含 16 道预定义题目，覆盖多个省份和专题
 */
export const seedQuestions: SeedQuestion[] = [
  {
    topic: "heritage",
    title: "这项以蓝白釉色闻名的传统制瓷技艺发源于哪里？",
    heritageName: "景德镇手工制瓷技艺",
    category: "传统工艺",
    difficulty: 2,
    correctLat: 29.2688,
    correctLng: 117.1784,
    province: "江西",
    provinceCode: "CN-JX",
    region: "华东",
    city: "景德镇",
    aiImageUrl: "/heritageimages/intoduction.png",
    prompt: "景德镇青花瓷作坊，宋瓷青色调，水墨风，匠人拉坯与窑火",
    hint: "这座城市在江西省，被誉为瓷都。",
    cultureContent:
      "景德镇手工制瓷技艺以拉坯、利坯、施釉、绘坯、烧窑等复杂工序构成。青花瓷以钴料在瓷坯上绘画，经高温烧成后呈现清亮的蓝白层次，是中国瓷器外销与审美传播的重要符号。",
  },
  {
    topic: "heritage",
    title: "这门以变脸、吐火和锣鼓场面著称的戏曲艺术主要流行于哪里？",
    heritageName: "川剧",
    category: "戏曲",
    difficulty: 1,
    correctLat: 30.6598,
    correctLng: 104.0633,
    province: "四川",
    provinceCode: "CN-SC",
    region: "西南",
    city: "成都",
    aiImageUrl: "/heritageimages/intoduction.png",
    prompt: "川剧变脸演员，红金戏服，成都茶馆舞台，戏曲灯光",
    hint: "它与火锅、茶馆文化一样，是巴蜀生活的一部分。",
    cultureContent:
      "川剧融合高腔、昆腔、胡琴、弹戏、灯调等声腔，表演讲究身段与节奏。变脸是川剧最具辨识度的绝活之一，但川剧真正的魅力还在于市井语言、幽默表达和巴蜀地域气质。",
  },
  {
    topic: "culture",
    title: "图中的龙舟竞渡和香草习俗，与哪座江南水乡城市关系最密切？",
    heritageName: "端午节民俗",
    category: "民俗节庆",
    difficulty: 2,
    correctLat: 30.7539,
    correctLng: 120.7585,
    province: "浙江",
    provinceCode: "CN-ZJ",
    region: "华东",
    city: "嘉兴",
    aiImageUrl: "/heritageimages/intoduction.png",
    prompt: "江南水乡龙舟竞渡，粽叶与香囊，晨雾河道，节庆人群",
    hint: "这座城市以粽子和江南水网闻名。",
    cultureContent:
      "端午节包含龙舟竞渡、包粽子、挂艾草、佩香囊等民俗。嘉兴粽子与江南水乡的端午景观，使节令、饮食与河网空间形成鲜明记忆点。",
  },
  {
    topic: "heritage",
    title: "这种以铜鼓、几何纹样和织锦为线索的民族技艺来自哪个自治区？",
    heritageName: "壮锦织造技艺",
    category: "传统工艺",
    difficulty: 2,
    correctLat: 22.817,
    correctLng: 108.3669,
    province: "广西",
    provinceCode: "CN-GX",
    region: "华南",
    city: "南宁",
    aiImageUrl: "/heritageimages/intoduction.png",
    prompt: "壮锦织机，铜鼓纹样，明亮民族色彩，广西山水背景",
    hint: "这里有壮族三月三和铜鼓文化。",
    cultureContent:
      "壮锦是壮族代表性织造技艺，常见云雷纹、铜鼓纹、花鸟纹等图案。它既是生活用品，也是族群审美、婚嫁礼俗与地方记忆的载体。",
  },
  {
    topic: "heritage",
    title: "这种以银饰、挑花和细密针脚闻名的刺绣传统主要来自哪里？",
    heritageName: "苗绣",
    category: "传统美术",
    difficulty: 2,
    correctLat: 26.5834,
    correctLng: 107.9828,
    province: "贵州",
    provinceCode: "CN-GZ",
    region: "西南",
    city: "黔东南",
    aiImageUrl: "/heritageimages/intoduction.png",
    prompt: "苗绣纹样与银饰，山地村寨，靛蓝布料，细密针脚",
    hint: "这里的苗寨、侗寨和银饰都很有辨识度。",
    cultureContent:
      "苗绣以纹样保存族群迁徙、神话、自然崇拜和生活经验，被称作穿在身上的史书。其图案不只是装饰，也是一套可被阅读的文化系统。",
  },
  {
    topic: "heritage",
    title: "这种以高亢唱腔和厚重历史气质著称的戏曲来自古都周边，它是哪里？",
    heritageName: "秦腔",
    category: "戏曲",
    difficulty: 2,
    correctLat: 34.3416,
    correctLng: 108.9398,
    province: "陕西",
    provinceCode: "CN-SN",
    region: "西北",
    city: "西安",
    aiImageUrl: "/heritageimages/intoduction.png",
    prompt: "秦腔舞台，关中城墙，粗犷高亢，红黑脸谱",
    hint: "它的名字里就藏着秦地。",
    cultureContent:
      "秦腔流行于陕西及西北地区，唱腔高亢激越，常被称作梆子腔的源头之一。它承载着关中平原的历史气息与民间表达。",
  },
  {
    topic: "culture",
    title: "这种以精致园林、评弹和细腻工艺为背景的传统营造审美来自哪里？",
    heritageName: "苏州园林营造技艺",
    category: "建筑",
    difficulty: 1,
    correctLat: 31.2989,
    correctLng: 120.5853,
    province: "江苏",
    provinceCode: "CN-JS",
    region: "华东",
    city: "苏州",
    aiImageUrl: "/heritageimages/intoduction.png",
    prompt: "苏州园林，粉墙黛瓦，曲桥漏窗，文人雅集",
    hint: "这座城市以园林、昆曲和评弹闻名。",
    cultureContent:
      "苏州园林以借景、框景、叠山理水和空间转折见长。它体现了江南文人的生活理想，也让有限空间生成层层可游可居的诗意。",
  },
  {
    topic: "culture",
    title: "这种色彩浓烈、与洞窟壁画相关的舞蹈和绘画想象来自哪里？",
    heritageName: "敦煌艺术",
    category: "传统美术",
    difficulty: 2,
    correctLat: 40.1421,
    correctLng: 94.6618,
    province: "甘肃",
    provinceCode: "CN-GS",
    region: "西北",
    city: "敦煌",
    aiImageUrl: "/heritageimages/intoduction.png",
    prompt: "敦煌飞天，莫高窟壁画，沙漠绿洲，矿物色彩",
    hint: "它位于河西走廊西端，与莫高窟相关。",
    cultureContent:
      "敦煌艺术连接丝绸之路、宗教传播、壁画技法与舞蹈想象。飞天形象以飘带和流动姿态创造出跨越时间的视觉记忆。",
  },
  {
    topic: "heritage",
    title: "图中以粤语鼓点、南派武术和醒狮采青为线索，应该标注在哪里？",
    heritageName: "广东醒狮",
    category: "民俗节庆",
    difficulty: 1,
    correctLat: 23.1291,
    correctLng: 113.2644,
    province: "广东",
    provinceCode: "CN-GD",
    region: "华南",
    city: "广州",
    aiImageUrl: "/heritageimages/intoduction.png",
    prompt: "广东醒狮采青，岭南骑楼，锣鼓，红黄狮头",
    hint: "岭南文化、早茶和骑楼都是线索。",
    cultureContent:
      "广东醒狮融合南派武术、鼓乐与节庆仪式，常见于春节、开业和庙会。醒狮的采青、点睛、步法都具有象征意味。",
  },
  {
    topic: "heritage",
    title: "这种以长调、马头琴和辽阔草原为核心意象的音乐传统来自哪里？",
    heritageName: "蒙古族长调民歌",
    category: "表演艺术",
    difficulty: 1,
    correctLat: 40.8426,
    correctLng: 111.7492,
    province: "内蒙古",
    provinceCode: "CN-NM",
    region: "华北",
    city: "呼和浩特",
    aiImageUrl: "/heritageimages/intoduction.png",
    prompt: "蒙古族长调，马头琴，草原日落，牧民歌唱",
    hint: "辽阔草原和马头琴是最明显的线索。",
    cultureContent:
      "蒙古族长调民歌节奏自由、气息悠长，与游牧生活、草原空间和族群记忆紧密相连。它让地理开阔感直接进入声音。",
  },
  {
    topic: "heritage",
    title: "这种以热瓦普、十二木卡姆和绿洲舞蹈为线索的艺术来自哪里？",
    heritageName: "新疆维吾尔木卡姆艺术",
    category: "表演艺术",
    difficulty: 2,
    correctLat: 43.8256,
    correctLng: 87.6168,
    province: "新疆",
    provinceCode: "CN-XJ",
    region: "西北",
    city: "乌鲁木齐",
    aiImageUrl: "/heritageimages/intoduction.png",
    prompt: "新疆木卡姆，热瓦普，绿洲集市，舞蹈与花帽",
    hint: "十二木卡姆是丝路绿洲上的艺术综合体。",
    cultureContent:
      "新疆维吾尔木卡姆艺术集歌、舞、乐于一体，结构庞大，情绪丰富。它体现了丝绸之路多元交流与绿洲城市的生活节奏。",
  },
  {
    topic: "heritage",
    title: "这种以徽墨、宣纸和文房雅事为线索的传统工艺群集中在哪里？",
    heritageName: "徽墨制作技艺",
    category: "传统工艺",
    difficulty: 2,
    correctLat: 29.7147,
    correctLng: 118.3376,
    province: "安徽",
    provinceCode: "CN-AH",
    region: "华东",
    city: "黄山",
    aiImageUrl: "/heritageimages/intoduction.png",
    prompt: "徽墨制作，松烟墨锭，徽派建筑，文房四宝",
    hint: "徽州文化和文房四宝是关键。",
    cultureContent:
      "徽墨制作讲究烟料、胶料、香料与模具工序，是文房四宝体系中的重要技艺。徽州商业、书画传统和山地空间共同塑造了它的品质。",
  },
  {
    topic: "history",
    title: "甲午海战后北洋水师最后的防线，主要发生在哪座海湾城市？",
    heritageName: "威海卫保卫战",
    category: "历史事件",
    difficulty: 2,
    correctLat: 37.5131,
    correctLng: 122.1204,
    province: "山东",
    provinceCode: "CN-SD",
    region: "华东",
    city: "威海",
    aiImageUrl: "/heritageimages/intoduction.png",
    prompt: "近代海防炮台，北洋水师，威海湾，历史事件插画",
    hint: "它位于山东半岛东端，是近代海防的重要地点。",
    cultureContent:
      "威海卫保卫战与甲午战争后期密切相关。把事件放回地图，可以看到海湾、炮台、舰队和近代海防之间的空间关系。",
  },
  {
    topic: "history",
    title: "红军长征中「飞夺泸定桥」的地点应标注在哪里？",
    heritageName: "飞夺泸定桥",
    category: "历史事件",
    difficulty: 1,
    correctLat: 29.9145,
    correctLng: 102.2301,
    province: "四川",
    provinceCode: "CN-SC",
    region: "西南",
    city: "泸定",
    aiImageUrl: "/heritageimages/intoduction.png",
    prompt: "大渡河铁索桥，长征，山谷急流，历史场景插画",
    hint: "这座桥跨越大渡河，位于四川西部山地。",
    cultureContent:
      "泸定桥横跨大渡河，是长征叙事中极具空间感的地点。地图标注能帮助理解河谷、桥梁和行军路线之间的关系。",
  },
  {
    topic: "poetry",
    title: "「故人西辞黄鹤楼，烟花三月下扬州。」诗中的黄鹤楼应标注在哪里？",
    heritageName: "黄鹤楼送孟浩然之广陵",
    category: "诗词",
    difficulty: 1,
    correctLat: 30.5465,
    correctLng: 114.3026,
    province: "湖北",
    provinceCode: "CN-HB",
    region: "华中",
    city: "武汉",
    aiImageUrl: "/heritageimages/intoduction.png",
    prompt: "黄鹤楼，长江，送别诗，唐诗意境插画",
    hint: "黄鹤楼在长江边，与武汉这座城市关系密切。",
    cultureContent:
      "李白这首送别诗把黄鹤楼、长江与扬州连接起来。标注黄鹤楼的位置，可以更直观理解唐诗中的行旅方向。",
  },
  {
    topic: "poetry",
    title: "「姑苏城外寒山寺，夜半钟声到客船。」寒山寺应标注在哪里？",
    heritageName: "枫桥夜泊",
    category: "诗词",
    difficulty: 1,
    correctLat: 31.3129,
    correctLng: 120.5753,
    province: "江苏",
    provinceCode: "CN-JS",
    region: "华东",
    city: "苏州",
    aiImageUrl: "/heritageimages/intoduction.png",
    prompt: "寒山寺，夜泊客船，江南水道，唐诗意境插画",
    hint: "姑苏是苏州的古称。",
    cultureContent:
      "《枫桥夜泊》让寒山寺、钟声、客船和江南水道共同构成经典意象。地图标注能把诗词中的地点从文字里提出来。",
  },
  {
    topic: "poetry",
    title: "「劝君更尽一杯酒，西出阳关无故人。」阳关大致应标注在哪里？",
    heritageName: "送元二使安西",
    category: "诗词",
    difficulty: 2,
    correctLat: 39.9317,
    correctLng: 94.0633,
    province: "甘肃",
    provinceCode: "CN-GS",
    region: "西北",
    city: "敦煌",
    aiImageUrl: "/heritageimages/intoduction.png",
    prompt: "阳关古道，西北边塞，送别诗，沙漠关隘",
    hint: "阳关在河西走廊西端，靠近敦煌。",
    cultureContent:
      "王维的送别诗将阳关变成边塞离别的文化坐标。把阳关标到地图上，可以理解长安、河西走廊与西域方向的关系。",
  },
];

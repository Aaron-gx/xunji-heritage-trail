/**
 * 非遗文旅路线数据模块
 *
 * 定义全国 12 条非遗主题文旅路线，覆盖苏州、北京、成都等城市，
 * 涵盖丝织锦绣、雕刻塑作、陶瓷漆艺、民间演艺、民俗百艺五大主题。
 *
 * 设计说明：
 * 1. 每条路线为一日游行程，包含 3-4 个非遗体验站点
 * 2. 站点经纬度基于真实非遗保护单位/博物馆的近似坐标
 * 3. 每条路线配有独立颜色，用于地图折线和标记区分
 * 4. 主题字段用于页面分组展示和地图筛选
 */

/**
 * 路线站点接口
 */
export interface RouteStop {
  /** 站点序号（从 1 开始） */
  order: number;
  /** 站点名称（如"苏绣研究所"） */
  name: string;
  /** 关联非遗项目名称（如"苏绣"） */
  heritageName: string;
  /** 纬度（WGS-84） */
  lat: number;
  /** 经度（WGS-84） */
  lng: number;
  /** 站点简介 */
  description: string;
  /** 建议游览时长（如"1.5 小时"） */
  duration: string;
}

/**
 * 非遗文旅路线接口
 */
export interface HeritageRoute {
  /** 路线唯一标识 */
  id: string;
  /** 路线标题（如"苏州一日：丝绸之旅"） */
  title: string;
  /** 所在城市 */
  city: string;
  /** 所在省份 */
  province: string;
  /** 行程时长（如"一日游"） */
  duration: string;
  /** 主题分类（如"丝织锦绣"） */
  theme: string;
  /** 路线简介 */
  description: string;
  /** 路线主题色（十六进制，用于地图折线和标记） */
  color: string;
  /** 路线站点列表 */
  stops: RouteStop[];
}

/**
 * 12 条非遗文旅路线完整数据
 *
 * 主题分布：
 * - 丝织锦绣：苏州、杭州、南京
 * - 雕刻塑作：北京、广州、长沙
 * - 陶瓷漆艺：成都、景德镇
 * - 民间演艺：泉州、西安
 * - 民俗百艺：云南、天津
 */
export const HERITAGE_ROUTES: HeritageRoute[] = [
  // ── 丝织锦绣 ──
  {
    id: "suzhou-silk",
    title: "苏州一日：丝绸之旅",
    city: "苏州",
    province: "江苏省",
    duration: "一日游",
    theme: "丝织锦绣",
    description:
      "漫步江南水乡，探访苏绣、宋锦、缂丝三大丝绸非遗，感受「以针代笔、以线晕色」的苏作精工，领略千年丝绸文化的细腻与华美。",
    color: "#C0392B",
    stops: [
      {
        order: 1,
        name: "苏州刺绣研究所",
        heritageName: "苏绣",
        lat: 31.304,
        lng: 120.62,
        description:
          "苏绣以「平、齐、和、光、顺、匀」六字诀著称，双面绣更是巧夺天工。研究所内可观摩绣娘飞针走线，欣赏国家级大师代表作品。",
        duration: "1.5 小时",
      },
      {
        order: 2,
        name: "苏州丝绸博物馆",
        heritageName: "宋锦",
        lat: 31.312,
        lng: 120.608,
        description:
          "宋锦被誉为「锦绣之冠」，色泽华丽、图案典雅。博物馆展示宋锦织造全流程，从缫丝到提花，再现宋代织锦技艺的精妙。",
        duration: "1.5 小时",
      },
      {
        order: 3,
        name: "苏州缂丝博物馆",
        heritageName: "缂丝",
        lat: 31.298,
        lng: 120.595,
        description:
          "缂丝以「通经断纬」技法闻名，「承空观之，如雕镂之象」，是中国丝织艺术中的极品。可近距离观看缂丝艺人「一寸缂丝一寸金」的精工细作。",
        duration: "1 小时",
      },
    ],
  },
  {
    id: "hangzhou-elegance",
    title: "杭州一日：江南雅韵",
    city: "杭州",
    province: "浙江省",
    duration: "一日游",
    theme: "丝织锦绣",
    description:
      "西湖之畔品龙井茶香，丝绸博物馆览千年织造，铜雕馆赏熔铜艺术。一日尽览杭州「茶、丝、铜」三大非遗，感受江南文化的雅致与匠心。",
    color: "#27AE60",
    stops: [
      {
        order: 1,
        name: "龙井村",
        heritageName: "西湖龙井",
        lat: 30.228,
        lng: 120.112,
        description:
          "西湖龙井茶以「色绿、香郁、味甘、形美」四绝著称。在龙井村可体验采茶、炒茶全流程，品鉴明前龙井的清雅茶韵。",
        duration: "2 小时",
      },
      {
        order: 2,
        name: "中国丝绸博物馆",
        heritageName: "杭州丝绸",
        lat: 30.268,
        lng: 120.158,
        description:
          "世界最大的丝绸专业博物馆，展示从蚕桑到织造的完整丝绸文化。馆内藏品丰富，涵盖历代丝绸文物与现代创新设计。",
        duration: "1.5 小时",
      },
      {
        order: 3,
        name: "朱炳仁铜雕博物馆",
        heritageName: "铜雕",
        lat: 30.252,
        lng: 120.182,
        description:
          "国家级非遗「铜雕技艺」展示馆，独创「熔铜艺术」技法，作品造型灵动、意境深远，展现了传统铜雕的当代创新。",
        duration: "1 小时",
      },
    ],
  },
  {
    id: "nanjing-craft",
    title: "南京一日：金陵工巧",
    city: "南京",
    province: "江苏省",
    duration: "一日游",
    theme: "丝织锦绣",
    description:
      "探访金陵三大非遗绝技：云锦的灿若云霞、金箔的薄如蝉翼、绒花的栩栩如生。在六朝古都感受皇家工艺与民间匠心的交相辉映。",
    color: "#CB4335",
    stops: [
      {
        order: 1,
        name: "南京云锦博物馆",
        heritageName: "南京云锦",
        lat: 32.042,
        lng: 118.778,
        description:
          "南京云锦以「妆金、妆缎、妆孔雀羽」闻名，木机妆花手工织造，一天仅织数厘米。博物馆展示大花楼木织机操作全过程。",
        duration: "1.5 小时",
      },
      {
        order: 2,
        name: "南京金箔锻制技艺展示馆",
        heritageName: "金箔锻制",
        lat: 32.062,
        lng: 118.762,
        description:
          "南京金箔锻制技艺传承千年，「打金箔」需经十二道工序，捶打数万次，成品薄如蝉翼、光可鉴人。可现场观摩匠人挥锤打箔。",
        duration: "1 小时",
      },
      {
        order: 3,
        name: "南京绒花制作工坊",
        heritageName: "绒花",
        lat: 32.052,
        lng: 118.802,
        description:
          "南京绒花谐音「荣华」，以蚕丝染色搓制而成，造型逼真、色彩艳丽。工坊内可体验绒花制作，了解「劈丝、打绒、修剪」等传统工序。",
        duration: "1 小时",
      },
    ],
  },
  // ── 雕刻塑作 ──
  {
    id: "beijing-royal",
    title: "北京一日：皇家工艺",
    city: "北京",
    province: "北京市",
    duration: "一日游",
    theme: "雕刻塑作",
    description:
      "走进帝都，探访景泰蓝的铜胎掐丝、京绣的盘金绣艺、玉雕的因材施艺。感受「燕京八绝」的皇家气派与匠人精神的完美融合。",
    color: "#8E44AD",
    stops: [
      {
        order: 1,
        name: "北京市珐琅厂",
        heritageName: "景泰蓝",
        lat: 39.905,
        lng: 116.402,
        description:
          "景泰蓝学名铜胎掐丝珐琅，经制胎、掐丝、点蓝、烧蓝、磨光、镀金六道大工序完成。珐琅厂可近距离观摩「掐丝」与「点蓝」绝技。",
        duration: "1.5 小时",
      },
      {
        order: 2,
        name: "京绣传习所",
        heritageName: "京绣",
        lat: 39.892,
        lng: 116.41,
        description:
          "京绣以「平金打籽」针法见长，龙袍蟒袍上的盘金绣熠熠生辉。传习所展示清代宫廷绣品，可体验基础针法，感受「针尖上的皇权」。",
        duration: "1 小时",
      },
      {
        order: 3,
        name: "故宫玉雕馆",
        heritageName: "玉雕",
        lat: 39.918,
        lng: 116.385,
        description:
          "北京玉雕讲究「量料取材、因材施艺」，山子雕、薄胎器皿堪称一绝。馆内陈列历代玉雕珍品，展现「大禹治水」等传世之作的精湛技艺。",
        duration: "1.5 小时",
      },
      {
        order: 4,
        name: "宫毯织造工坊",
        heritageName: "宫毯",
        lat: 39.9,
        lng: 116.39,
        description:
          "宫毯又称「宫线毯」，以「抽绞」与「拉绞」两大技法织就，图案富丽堂皇。工坊展示从打图到剪活的全流程，感受皇家御用地毯的织造之美。",
        duration: "1 小时",
      },
    ],
  },
  {
    id: "guangzhou-lingnan",
    title: "广州一日：岭南风物",
    city: "广州",
    province: "广东省",
    duration: "一日游",
    theme: "雕刻塑作",
    description:
      "穿行岭南街巷，赏广绣的繁花似锦、品牙雕的鬼斧神工、听打铜的叮当悦耳。一日尽览「三雕一彩一绣」中的岭南非遗精粹。",
    color: "#E74C3C",
    stops: [
      {
        order: 1,
        name: "广绣研究所",
        heritageName: "广绣",
        lat: 23.128,
        lng: 113.272,
        description:
          "广绣以「构图饱满、色彩绚丽」著称，「留水路」技法独树一帜。研究所陈列当代广绣精品，可观摩绣娘运用「洒插针」等数十种针法。",
        duration: "1.5 小时",
      },
      {
        order: 2,
        name: "广州牙雕工艺厂",
        heritageName: "牙雕",
        lat: 23.122,
        lng: 113.262,
        description:
          "广州牙雕以「象牙球」闻名于世，层层可转、鬼斧神工。工艺厂展示镂空雕、茜色等绝技，了解「鬼工球」的层层套雕奥秘。",
        duration: "1 小时",
      },
      {
        order: 3,
        name: "西关打铜老铺",
        heritageName: "打铜",
        lat: 23.115,
        lng: 113.255,
        description:
          "广州打铜技艺传承百年，「一片铜皮千锤百炼」方成器皿。老铺内叮当声不绝于耳，可亲手体验「锻打、收口、抛光」等传统铜器制作工序。",
        duration: "1 小时",
      },
    ],
  },
  {
    id: "changsha-xiangchu",
    title: "长沙一日：湘楚传韵",
    city: "长沙",
    province: "湖南省",
    duration: "一日游",
    theme: "雕刻塑作",
    description:
      "湘江之滨访湘绣的鬅毛针法、菊花石雕的天成之美、棕编的草野趣味。在楚汉名城感受「心忧天下、敢为人先」的湘楚非遗风韵。",
    color: "#2874A6",
    stops: [
      {
        order: 1,
        name: "湖南湘绣城",
        heritageName: "湘绣",
        lat: 28.198,
        lng: 112.972,
        description:
          "湘绣以「鬅毛针」绣虎狮闻名，毛色逼真、虎目传神。湘绣城展示双面全异绣等绝技，可观摩绣娘「以针代笔、以线晕色」的创作过程。",
        duration: "1.5 小时",
      },
      {
        order: 2,
        name: "菊花石雕工艺馆",
        heritageName: "菊花石雕",
        lat: 28.218,
        lng: 112.948,
        description:
          "菊花石因石中天然呈现白色菊花状晶体而得名，「因石取势、依花造型」是其精髓。工艺馆陈列各类菊花石雕珍品，展现「天人合一」的雕刻哲学。",
        duration: "1 小时",
      },
      {
        order: 3,
        name: "棕编非遗工坊",
        heritageName: "棕编",
        lat: 28.192,
        lng: 112.932,
        description:
          "长沙棕编以新鲜棕叶为材，「编、结、扣、套」四法成器，蚱蜢、蜻蜓栩栩如生。工坊内可亲手体验棕编技艺，感受民间手工艺的质朴之美。",
        duration: "1 小时",
      },
    ],
  },
  // ── 陶瓷漆艺 ──
  {
    id: "chengdu-craftsmanship",
    title: "成都一日：蜀地匠心",
    city: "成都",
    province: "四川省",
    duration: "一日游",
    theme: "陶瓷漆艺",
    description:
      "锦官城里访蜀绣的芙蓉鲤鱼、漆器的雕花填彩、银花丝的纤如发丝。在天府之国感受巴蜀匠人「巧夺天工、精雕细琢」的非遗传承。",
    color: "#E67E22",
    stops: [
      {
        order: 1,
        name: "成都蜀绣博物馆",
        heritageName: "蜀绣",
        lat: 30.682,
        lng: 104.062,
        description:
          "蜀绣以「芙蓉鲤鱼」和「熊猫」题材闻名，「晕针、铺针、滚针」等技法独树一帜。博物馆展示蜀绣代表作，可观摩绣娘「施针、滚针」的精妙手法。",
        duration: "1.5 小时",
      },
      {
        order: 2,
        name: "成都漆器工艺厂",
        heritageName: "成都漆艺",
        lat: 30.675,
        lng: 104.075,
        description:
          "成都漆艺以「雕花填彩」著称，经制胎、髹漆、雕刻、填彩数十道工序而成。工艺厂展示「三雕一刻」绝技，漆器色泽温润、纹饰精美。",
        duration: "1.5 小时",
      },
      {
        order: 3,
        name: "银花丝制作工坊",
        heritageName: "银花丝",
        lat: 30.665,
        lng: 104.058,
        description:
          "成都银花丝以「无胎成型」技法闻名，银丝细如发丝，盘织成器。工坊内可观摩匠人将银丝编织成花鸟虫鱼，感受「银丝入画」的精妙。",
        duration: "1 小时",
      },
    ],
  },
  {
    id: "jingdezhen-porcelain",
    title: "景德镇一日：瓷都探秘",
    city: "景德镇",
    province: "江西省",
    duration: "一日游",
    theme: "陶瓷漆艺",
    description:
      "千年瓷都寻古窑薪火、御窑遗址、陶瓷民俗。从柴窑烧造到御窑贡瓷，一日穿越千年陶瓷史，感受「白如玉、明如镜、薄如纸、声如磬」的瓷都神韵。",
    color: "#2980B9",
    stops: [
      {
        order: 1,
        name: "古窑民俗博览区",
        heritageName: "景德镇手工制瓷",
        lat: 29.268,
        lng: 117.178,
        description:
          "古窑保留镇窑、葫芦窑等历代窑炉，可观摩「揉泥、拉坯、利坯、画坯、施釉」全套手工制瓷工序，更有柴窑烧造的实景演示。",
        duration: "2 小时",
      },
      {
        order: 2,
        name: "御窑厂遗址",
        heritageName: "御窑金砖",
        lat: 29.302,
        lng: 117.215,
        description:
          "明清两代皇家御用瓷器的烧造中心，出土修复文物数以万计。遗址展示御窑「落选品打碎掩埋」制度，再现「百里挑一」的御窑标准。",
        duration: "1.5 小时",
      },
      {
        order: 3,
        name: "陶瓷民俗博物馆",
        heritageName: "陶瓷民俗",
        lat: 29.285,
        lng: 117.22,
        description:
          "展示景德镇瓷业习俗与行规行约，从「窑神崇拜」到「瓷业帮会」，全面呈现瓷都千年民俗文化。可体验彩绘、填色等互动项目。",
        duration: "1 小时",
      },
      {
        order: 4,
        name: "陶溪川文创街区",
        heritageName: "陶瓷创新",
        lat: 29.29,
        lng: 117.23,
        description:
          "由宇宙瓷厂改造而成的文创地标，汇聚青年陶艺工作室与创意市集。可在此体验现代陶艺创作，感受传统瓷都的当代活力。",
        duration: "1.5 小时",
      },
    ],
  },
  // ── 民间演艺 ──
  {
    id: "quanzhou-maritime",
    title: "泉州一日：海丝遗韵",
    city: "泉州",
    province: "福建省",
    duration: "一日游",
    theme: "民间演艺",
    description:
      "海上丝绸之路起点，听南音的唐宋遗响、观木偶戏的悬丝傀儡、赏花灯的刺桐华彩。在世遗古城感受闽南非遗的活态传承与海洋文化底蕴。",
    color: "#16A085",
    stops: [
      {
        order: 1,
        name: "泉州南音艺苑",
        heritageName: "南音",
        lat: 24.912,
        lng: 118.585,
        description:
          "南音被誉为「中国音乐史上的活化石」，保留唐宋古曲遗韵。艺苑内可聆听「上四管」与「下四管」的清雅演奏，感受「御前清曲」的古韵悠长。",
        duration: "1.5 小时",
      },
      {
        order: 2,
        name: "泉州木偶剧院",
        heritageName: "泉州提线木偶",
        lat: 24.905,
        lng: 118.578,
        description:
          "泉州提线木偶「悬丝傀儡」名扬四海，一根木偶数十根线，「命线」在头、「功线」在手，操纵自如。剧院可观看经典剧目，体验提线操控。",
        duration: "1.5 小时",
      },
      {
        order: 3,
        name: "泉州花灯展示馆",
        heritageName: "泉州花灯",
        lat: 24.92,
        lng: 118.59,
        description:
          "泉州花灯以「针刺无骨」和「刻纸料丝」两大技艺著称，元宵灯会盛况空前。展示馆陈列各类花灯精品，可体验刻纸与针刺灯制作。",
        duration: "1 小时",
      },
    ],
  },
  {
    id: "xian-ancient",
    title: "西安一日：长安古韵",
    city: "西安",
    province: "陕西省",
    duration: "一日游",
    theme: "民间演艺",
    description:
      "十三朝古都寻访皮影的光影传奇、鼓乐的盛唐遗音、剪纸的黄土风情。在长安故地感受「八百里秦川」非遗的厚重历史与民间活力。",
    color: "#D4AC0D",
    stops: [
      {
        order: 1,
        name: "西安皮影博物馆",
        heritageName: "皮影戏",
        lat: 34.268,
        lng: 108.948,
        description:
          "陕西皮影以牛皮雕刻、灯影表演闻名，「一口叙说千古事，双手对舞百万兵」。博物馆展示明清皮影珍品，可观看皮影表演并体验雕刻。",
        duration: "1.5 小时",
      },
      {
        order: 2,
        name: "西安鼓乐传习所",
        heritageName: "西安鼓乐",
        lat: 34.262,
        lng: 108.932,
        description:
          "西安鼓乐被誉为「中国古代音乐的活化石」，保留唐代燕乐半字谱。传习所可聆听鼓乐演奏，了解「坐乐」与「行乐」两种表演形式。",
        duration: "1 小时",
      },
      {
        order: 3,
        name: "陕北剪纸艺术馆",
        heritageName: "剪纸",
        lat: 34.278,
        lng: 108.915,
        description:
          "陕西剪纸以「粗犷质朴、大胆夸张」著称，窗花、炕围花充满黄土高原的生活气息。艺术馆可观摩剪纸能手「铰花」绝技，体验一把剪刀剪出万千世界。",
        duration: "1 小时",
      },
      {
        order: 4,
        name: "凤翔泥塑工坊",
        heritageName: "凤翔泥塑",
        lat: 34.27,
        lng: 108.94,
        description:
          "凤翔泥塑以「挂虎」和「坐虎」最为经典，「大红大绿、线条粗犷」。工坊展示「捏塑、彩绘、勾线」全流程，可亲手体验泥塑上色。",
        duration: "1 小时",
      },
    ],
  },
  // ── 民俗百艺 ──
  {
    id: "yunnan-ethnic",
    title: "云南一日：民族瑰宝",
    city: "云南",
    province: "云南省",
    duration: "一日游",
    theme: "民俗百艺",
    description:
      "彩云之南寻访白族扎染的青白世界、纳西东巴的象形密码、彝族刺绣的火塘色彩。在多民族聚居之地感受「一山一民族、一族一绝技」的非遗瑰宝。",
    color: "#7D3C98",
    stops: [
      {
        order: 1,
        name: "白族扎染工坊",
        heritageName: "白族扎染",
        lat: 25.045,
        lng: 100.18,
        description:
          "白族扎染以板蓝根为染料，「扎花」与「浸染」交替进行，青白相间、纹样自然。工坊可体验「绞扎、浸染、拆线」全过程，制作属于自己的扎染作品。",
        duration: "2 小时",
      },
      {
        order: 2,
        name: "纳西东巴文化传习馆",
        heritageName: "纳西东巴画",
        lat: 25.12,
        lng: 100.22,
        description:
          "东巴画以纳西族东巴象形文字为基础，「画中有字、字中有画」。传习馆展示东巴经卷与绘画，可了解「世界上唯一活着的象形文字」。",
        duration: "1.5 小时",
      },
      {
        order: 3,
        name: "彝族刺绣合作社",
        heritageName: "彝族刺绣",
        lat: 25.08,
        lng: 100.25,
        description:
          "彝族刺绣以「火纹」、「日纹」等图腾为特色，色彩浓烈、针法多样。合作社可观摩绣娘「挑花、贴花、锁绣」等技法，感受「穿在身上的史诗」。",
        duration: "1.5 小时",
      },
    ],
  },
  {
    id: "tianjin-arts",
    title: "天津一日：津门百艺",
    city: "天津",
    province: "天津市",
    duration: "一日游",
    theme: "民俗百艺",
    description:
      "九河下梢访泥人张的捏塑传神、杨柳青年画的娃娃喜庆、风筝魏的骨架精巧。在津门故里感受「卫派」民间艺术的市井烟火与百年传承。",
    color: "#138D75",
    stops: [
      {
        order: 1,
        name: "泥人张彩塑工作室",
        heritageName: "泥人张",
        lat: 39.142,
        lng: 117.205,
        description:
          "泥人张彩塑「捏小像顷刻立就」，人物形神兼备、栩栩如生。工作室展示「捶打、捏塑、上色」全流程，可观摩匠人「一捏就成」的绝技。",
        duration: "1.5 小时",
      },
      {
        order: 2,
        name: "杨柳青年画馆",
        heritageName: "杨柳青木版年画",
        lat: 39.145,
        lng: 117.035,
        description:
          "杨柳青年画以「勾、刻、印、绘、裱」五道工序闻名，「娃娃样」最为经典。年画馆展示木版套印与手工彩绘，可体验「印一幅年画」的乐趣。",
        duration: "1.5 小时",
      },
      {
        order: 3,
        name: "风筝魏制作坊",
        heritageName: "风筝魏",
        lat: 39.135,
        lng: 117.215,
        description:
          "风筝魏以「骨架平正、彩绘精美、飞行稳定」著称，「折叠风筝」更是独创。制作坊可了解「扎、糊、绘、放」四艺，体验风筝骨架扎制。",
        duration: "1 小时",
      },
      {
        order: 4,
        name: "天津木雕艺术馆",
        heritageName: "天津木雕",
        lat: 39.14,
        lng: 117.19,
        description:
          "天津木雕以「透雕」和「浮雕」见长，刀法细腻、层次分明。艺术馆陈列建筑木雕与案头小品，可观摩匠人「以刀代笔」的雕刻过程。",
        duration: "1 小时",
      },
    ],
  },
];

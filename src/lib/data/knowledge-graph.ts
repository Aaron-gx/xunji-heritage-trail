/**
 * 非遗知识图谱数据模块
 *
 * 定义非遗知识图谱的节点、边数据结构，以及完整的图谱数据。
 *
 * 节点类型：
 * - project：非遗项目（苏绣、蜀绣、昆曲、京剧等）
 * - inheritor：代表性传承人
 * - region：地理区域（省份）
 * - artifact：代表器物（工具、材料、设备）
 * - event：历史事件（丝绸之路、大运河等）
 *
 * 关系类型：
 * - located_in：项目/传承人 位于 某地区
 * - created_by：项目 由 某传承人 代表
 * - uses_tool：项目 使用 某器物
 * - related_to：通用关联关系
 * - originated_in：项目 起源于/兴盛于 某历史事件/时期
 */

/** 节点类型 */
export type NodeType = "project" | "inheritor" | "region" | "artifact" | "event";

/** 图谱节点 */
export interface GraphNode {
  id: string;
  label: string;
  type: NodeType;
  properties: {
    category?: string;
    province?: string;
    dynasty?: string;
    description?: string;
  };
}

/** 图谱边 */
export interface GraphEdge {
  source: string;
  target: string;
  relation: "located_in" | "created_by" | "uses_tool" | "related_to" | "originated_in";
}

/** 完整图谱数据 */
export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

/* ─────────────────────────── 节点数据 ─────────────────────────── */

/** 非遗项目节点（40 个） */
const projectNodes: GraphNode[] = [
  { id: "p_suxiu", label: "苏绣", type: "project", properties: { category: "传统美术", province: "江苏", dynasty: "明清", description: "以苏州为中心的刺绣艺术，以精细雅洁著称，四大名绣之一。" } },
  { id: "p_shuxiu", label: "蜀绣", type: "project", properties: { category: "传统美术", province: "四川", dynasty: "明清", description: "以四川成都为中心的刺绣，色彩明丽、针法严谨，四大名绣之一。" } },
  { id: "p_xiangxiu", label: "湘绣", type: "project", properties: { category: "传统美术", province: "湖南", dynasty: "清代", description: "以湖南长沙为中心，以掺针法表现物象质感，四大名绣之一。" } },
  { id: "p_yuexiu", label: "粤绣", type: "project", properties: { category: "传统美术", province: "广东", dynasty: "唐代", description: "广东刺绣艺术，构图饱满、色彩华丽，四大名绣之一。" } },
  { id: "p_jingtailan", label: "景泰蓝制作技艺", type: "project", properties: { category: "传统技艺", province: "北京", dynasty: "明代", description: "铜胎掐丝珐琅工艺，因明代景泰年间盛行而得名。" } },
  { id: "p_jingdezhenci", label: "景德镇手工制瓷技艺", type: "project", properties: { category: "传统技艺", province: "江西", dynasty: "宋元", description: "千年瓷都的核心技艺，包含拉坯、施釉、烧窑等完整流程。" } },
  { id: "p_longquanyouci", label: "龙泉青瓷烧制技艺", type: "project", properties: { category: "传统技艺", province: "浙江", dynasty: "宋代", description: "以粉青、梅子青釉色闻名，代表中国青瓷烧制最高水平。" } },
  { id: "p_yixingzisha", label: "宜兴紫砂陶制作技艺", type: "project", properties: { category: "传统技艺", province: "江苏", dynasty: "明代", description: "以宜兴紫砂泥为原料，手工拍打成型，茶具首选。" } },
  { id: "p_kunqu", label: "昆曲", type: "project", properties: { category: "传统戏剧", province: "江苏", dynasty: "明代", description: "百戏之祖，以婉转唱腔和典雅文词著称，联合国非遗代表作。" } },
  { id: "p_jingju", label: "京剧", type: "project", properties: { category: "传统戏剧", province: "北京", dynasty: "清代", description: "国粹艺术，融合徽调、汉调、昆曲等，生旦净丑行当齐全。" } },
  { id: "p_piyingxi", label: "皮影戏", type: "project", properties: { category: "传统戏剧", province: "陕西", dynasty: "宋代", description: "以兽皮剪刻人物，借灯光投影表演，流传千年的民间戏剧。" } },
  { id: "p_guqin", label: "古琴艺术", type: "project", properties: { category: "民间音乐", province: "江苏", dynasty: "先秦", description: "中国最古老的弹拨乐器之一，文人雅士修身养性之器。" } },
  { id: "p_yueju", label: "越剧", type: "project", properties: { category: "传统戏剧", province: "浙江", dynasty: "清代", description: "发源于浙江嵊州，以女子越剧闻名，唱腔清丽婉转。" } },
  { id: "p_huangmeixi", label: "黄梅戏", type: "project", properties: { category: "传统戏剧", province: "安徽", dynasty: "清代", description: "源于湖北黄梅采茶调，在安徽安庆发展壮大，曲调优美。" } },
  { id: "p_chuanju", label: "川剧", type: "project", properties: { category: "传统戏剧", province: "四川", dynasty: "清代", description: "以变脸、吐火等绝技闻名，融合高腔、昆腔、胡琴等声腔。" } },
  { id: "p_yuju", label: "豫剧", type: "project", properties: { category: "传统戏剧", province: "河南", dynasty: "清代", description: "河南地方戏，唱腔铿锵大气、抑扬有度，受众广泛。" } },
  { id: "p_pingju", label: "评剧", type: "project", properties: { category: "传统戏剧", province: "河北", dynasty: "清代", description: "源于河北滦州一带的莲花落，以贴近生活的唱词见长。" } },
  { id: "p_yueju_gd", label: "粤剧", type: "project", properties: { category: "传统戏剧", province: "广东", dynasty: "明代", description: "广东戏曲代表，融合梆子、二黄声腔，流行于岭南及海外。" } },
  { id: "p_zangxi", label: "藏戏", type: "project", properties: { category: "传统戏剧", province: "西藏", dynasty: "明代", description: "藏族传统戏剧，戴面具表演，带有浓厚宗教色彩。" } },
  { id: "p_muouxi", label: "木偶戏", type: "project", properties: { category: "传统戏剧", province: "福建", dynasty: "宋代", description: "以木偶代演员表演，泉州提线木偶尤为精绝。" } },
  { id: "p_jianzhi", label: "中国剪纸", type: "project", properties: { category: "民间美术", province: "陕西", dynasty: "南北朝", description: "用剪刀或刻刀在纸上创作图案，广泛用于节庆装饰。" } },
  { id: "p_yangliuqing", label: "杨柳青木版年画", type: "project", properties: { category: "民间美术", province: "天津", dynasty: "明代", description: "天津杨柳青镇年画，以工笔重彩、娃娃画闻名。" } },
  { id: "p_taohuawu", label: "桃花坞木版年画", type: "project", properties: { category: "民间美术", province: "江苏", dynasty: "明代", description: "苏州桃花坞年画，与杨柳青并称南桃北杨。" } },
  { id: "p_tangsancai", label: "唐三彩烧制技艺", type: "project", properties: { category: "传统技艺", province: "河南", dynasty: "唐代", description: "以黄、绿、白三色为主的低温铅釉陶器，盛唐艺术代表。" } },
  { id: "p_xuanzhi", label: "宣纸制作技艺", type: "project", properties: { category: "传统技艺", province: "安徽", dynasty: "唐代", description: "以青檀皮和沙田稻草为原料，纸质柔韧洁白，千年寿纸。" } },
  { id: "p_duanyan", label: "端砚制作技艺", type: "project", properties: { category: "传统技艺", province: "广东", dynasty: "唐代", description: "以肇庆端石雕琢成砚，发墨不损毫，四大名砚之首。" } },
  { id: "p_hubi", label: "湖笔制作技艺", type: "project", properties: { category: "传统技艺", province: "浙江", dynasty: "元代", description: "湖州毛笔，以尖齐圆健四德著称，文房四宝之一。" } },
  { id: "p_huimo", label: "徽墨制作技艺", type: "project", properties: { category: "传统技艺", province: "安徽", dynasty: "唐代", description: "以松烟、油烟为主要原料，墨色黑润光泽，文房四宝之一。" } },
  { id: "p_sheyan", label: "歙砚制作技艺", type: "project", properties: { category: "传统技艺", province: "安徽", dynasty: "唐代", description: "以婺源歙石雕琢，纹理天然，四大名砚之一。" } },
  { id: "p_nanjingyunjin", label: "南京云锦织造技艺", type: "project", properties: { category: "传统技艺", province: "江苏", dynasty: "明代", description: "以大花楼木织机手工织造，金线妆花，皇家御用。" } },
  { id: "p_songjin", label: "宋锦织造技艺", type: "project", properties: { category: "传统技艺", province: "江苏", dynasty: "宋代", description: "苏州宋锦，色泽华丽、图案典雅，与云锦、蜀锦齐名。" } },
  { id: "p_shujin", label: "蜀锦织造技艺", type: "project", properties: { category: "传统技艺", province: "四川", dynasty: "汉代", description: "成都蜀锦，以经锦工艺著称，四大名锦之一。" } },
  { id: "p_yangzhouqiqi", label: "扬州漆器髹饰技艺", type: "project", properties: { category: "传统技艺", province: "江苏", dynasty: "汉代", description: "以螺钿镶嵌、雕漆嵌玉等技法闻名，工艺精湛。" } },
  { id: "p_fuzhouqiqi", label: "福州脱胎漆器髹饰技艺", type: "project", properties: { category: "传统技艺", province: "福建", dynasty: "清代", description: "以脱胎技法制成轻巧坚牢的漆器，三宝之一。" } },
  { id: "p_longquanbaojian", label: "龙泉宝剑锻制技艺", type: "project", properties: { category: "传统技艺", province: "浙江", dynasty: "春秋", description: "以坚韧锋利、寒光逼人著称，千年传承的铸剑工艺。" } },
  { id: "p_huasi", label: "花丝镶嵌制作技艺", type: "project", properties: { category: "传统技艺", province: "北京", dynasty: "明代", description: "以金银丝编织焊接成型，镶嵌宝石，宫廷技艺。" } },
  { id: "p_sushan", label: "苏扇制作技艺", type: "project", properties: { category: "传统技艺", province: "江苏", dynasty: "明代", description: "苏州折扇、檀香扇、绢宫扇，精工细作的文人雅物。" } },
  { id: "p_youzhisan", label: "油纸伞制作技艺", type: "project", properties: { category: "传统技艺", province: "四川", dynasty: "明代", description: "以竹为骨、涂桐油防水，兼具实用与美感的传统雨具。" } },
  { id: "p_shufa", label: "中国书法", type: "project", properties: { category: "传统美术", province: "北京", dynasty: "先秦", description: "以汉字为载体的书写艺术，篆隶楷行草五体兼备。" } },
  { id: "p_zhuanke", label: "中国篆刻", type: "project", properties: { category: "传统美术", province: "北京", dynasty: "先秦", description: "以石为纸、以刀为笔，融书法与雕刻于一体的方寸艺术。" } },
];

/** 地区节点（14 个） */
const regionNodes: GraphNode[] = [
  { id: "r_jiangsu", label: "江苏", type: "region", properties: { province: "江苏", description: "吴文化发源地，非遗资源密集，苏绣、昆曲、云锦等闻名于世。" } },
  { id: "r_sichuan", label: "四川", type: "region", properties: { province: "四川", description: "巴蜀文化重镇，蜀绣、蜀锦、川剧等传承千年。" } },
  { id: "r_beijing", label: "北京", type: "region", properties: { province: "北京", description: "六朝古都，宫廷技艺与民间艺术交融，京剧、景泰蓝在此发扬。" } },
  { id: "r_jiangxi", label: "江西", type: "region", properties: { province: "江西", description: "景德镇瓷都所在，千年制瓷技艺薪火相传。" } },
  { id: "r_zhejiang", label: "浙江", type: "region", properties: { province: "浙江", description: "越文化核心区，龙泉青瓷、越剧、湖笔等享誉海内外。" } },
  { id: "r_shaanxi", label: "陕西", type: "region", properties: { province: "陕西", description: "三秦大地，皮影戏、剪纸等民间艺术源远流长。" } },
  { id: "r_hunan", label: "湖南", type: "region", properties: { province: "湖南", description: "楚文化故地，湘绣以狮虎题材闻名天下。" } },
  { id: "r_guangdong", label: "广东", type: "region", properties: { province: "广东", description: "岭南文化中心，粤绣、粤剧、端砚等独具特色。" } },
  { id: "r_anhui", label: "安徽", type: "region", properties: { province: "安徽", description: "徽文化发祥地，宣纸、徽墨、歙砚文房之宝汇聚于此。" } },
  { id: "r_henan", label: "河南", type: "region", properties: { province: "河南", description: "中原腹地，唐三彩、豫剧等承载厚重历史。" } },
  { id: "r_hebei", label: "河北", type: "region", properties: { province: "河北", description: "燕赵大地，评剧、曲艺等民间艺术丰富多彩。" } },
  { id: "r_tianjin", label: "天津", type: "region", properties: { province: "天津", description: "杨柳青年画之乡，漕运文化催生繁荣的民间美术。" } },
  { id: "r_fujian", label: "福建", type: "region", properties: { province: "福建", description: "闽文化重镇，脱胎漆器、木偶戏等工艺精湛。" } },
  { id: "r_xizang", label: "西藏", type: "region", properties: { province: "西藏", description: "雪域高原，藏戏、唐卡等承载独特的藏族文化。" } },
];

/** 传承人节点（10 个） */
const inheritorNodes: GraphNode[] = [
  { id: "i_yaojianping", label: "姚建萍", type: "inheritor", properties: { category: "苏绣", province: "江苏", dynasty: "当代", description: "国家级非遗苏绣代表性传承人，被誉为苏绣皇后，开创融针绣技法。" } },
  { id: "i_haoshuping", label: "郝淑萍", type: "inheritor", properties: { category: "蜀绣", province: "四川", dynasty: "当代", description: "国家级非遗蜀绣代表性传承人，精通蜀绣传统针法与创新设计。" } },
  { id: "i_zhangtonglu", label: "张同禄", type: "inheritor", properties: { category: "景泰蓝", province: "北京", dynasty: "当代", description: "国家级非遗景泰蓝制作技艺代表性传承人，中国工艺美术大师。" } },
  { id: "i_baixianyong", label: "白先勇", type: "inheritor", properties: { category: "昆曲", province: "江苏", dynasty: "当代", description: "昆曲推广使者，制作青春版牡丹亭，推动昆曲走向年轻一代。" } },
  { id: "i_meibaojiu", label: "梅葆玖", type: "inheritor", properties: { category: "京剧", province: "北京", dynasty: "当代", description: "京剧梅派艺术传人，梅兰芳之子，致力于梅派艺术传承。" } },
  { id: "i_liuaiyun", label: "刘爱云", type: "inheritor", properties: { category: "湘绣", province: "湖南", dynasty: "当代", description: "国家级非遗湘绣代表性传承人，擅绣狮虎，鬅毛针法传人。" } },
  { id: "i_chenshaofang", label: "陈少芳", type: "inheritor", properties: { category: "粤绣", province: "广东", dynasty: "当代", description: "国家级非遗广绣代表性传承人，开创现代广绣新风。" } },
  { id: "i_dengxiping", label: "邓希平", type: "inheritor", properties: { category: "景德镇制瓷", province: "江西", dynasty: "当代", description: "国家级非遗景德镇颜色釉瓷烧制技艺传承人，颜色釉瓷专家。" } },
  { id: "i_xuchaoxing", label: "徐朝兴", type: "inheritor", properties: { category: "龙泉青瓷", province: "浙江", dynasty: "当代", description: "国家级非遗龙泉青瓷烧制技艺传承人，中国工艺美术大师。" } },
  { id: "i_wangyinxian", label: "汪寅仙", type: "inheritor", properties: { category: "宜兴紫砂", province: "江苏", dynasty: "当代", description: "国家级非遗宜兴紫砂陶制作技艺传承人，紫砂花器大师。" } },
];

/** 器物节点（10 个） */
const artifactNodes: GraphNode[] = [
  { id: "a_xiuzhen", label: "绣针", type: "artifact", properties: { category: "刺绣工具", description: "刺绣专用细针，针尖锋利、针孔细小，是四大名绣的共同工具。" } },
  { id: "a_sixian", label: "丝线", type: "artifact", properties: { category: "刺绣材料", description: "以蚕丝纺成的彩色绣线，光泽柔润，是刺绣艺术的核心材料。" } },
  { id: "a_ciyao", label: "瓷窑", type: "artifact", properties: { category: "制瓷设备", description: "烧制瓷器的窑炉，从龙窑到馒头窑，温度控制决定瓷器品质。" } },
  { id: "a_tongtai", label: "铜胎", type: "artifact", properties: { category: "景泰蓝原料", description: "景泰蓝的铜质基底，经掐丝、点蓝、烧蓝、磨光等工序成型。" } },
  { id: "a_piying", label: "皮影人偶", type: "artifact", properties: { category: "皮影道具", description: "以牛皮或驴皮雕镂彩绘而成的影偶，关节灵活，借光投影表演。" } },
  { id: "a_muban", label: "木版", type: "artifact", properties: { category: "年画工具", description: "木版年画的雕版，以梨木或枣木雕刻图案，用于套色印刷。" } },
  { id: "a_zhiji", label: "织机", type: "artifact", properties: { category: "织锦设备", description: "织造锦缎的木织机，云锦大花楼织机需两人配合操作。" } },
  { id: "a_maobi", label: "毛笔", type: "artifact", properties: { category: "文房用具", description: "以动物毛为笔头、竹木为笔管，书法与绘画的核心工具。" } },
  { id: "a_xuanzhi", label: "宣纸", type: "artifact", properties: { category: "书画材料", description: "以青檀皮制成的高级书画用纸，润墨性好，纸寿千年。" } },
  { id: "a_yantai", label: "砚台", type: "artifact", properties: { category: "文房用具", description: "研墨之石，端砚、歙砚为四大名砚，发墨细腻不损毫。" } },
];

/** 历史事件节点（7 个） */
const eventNodes: GraphNode[] = [
  { id: "e_silkroad", label: "丝绸之路", type: "event", properties: { dynasty: "汉代", description: "横贯欧亚的贸易通道，瓷器、丝绸经此传播世界，推动文化交流。" } },
  { id: "e_grandcanal", label: "大运河", type: "event", properties: { dynasty: "隋代", description: "贯通南北的漕运水道，促进沿线手工业繁荣，云锦、油纸伞等随之兴盛。" } },
  { id: "e_mingqing", label: "明清宫廷", type: "event", properties: { dynasty: "明清", description: "宫廷设立造办处，景泰蓝、花丝镶嵌等宫廷技艺达到巅峰。" } },
  { id: "e_tangsong", label: "唐宋繁荣", type: "event", properties: { dynasty: "唐宋", description: "经济文化鼎盛时期，制瓷、刺绣、戏曲等技艺蓬勃发展。" } },
  { id: "e_wusi", label: "五四新文化", type: "event", properties: { dynasty: "近代", description: "新文化运动推动传统艺术革新，戏曲改良、书法变革影响深远。" } },
  { id: "e_kaifang", label: "改革开放", type: "event", properties: { dynasty: "当代", description: "非遗保护意识觉醒，传统工艺复苏并走向国际舞台。" } },
  { id: "e_feiyibaohu", label: "非遗保护运动", type: "event", properties: { dynasty: "当代", description: "2004 年中国加入非遗公约，系统性保护非遗项目与传承人。" } },
];

/* ─────────────────────────── 边数据 ─────────────────────────── */

/** 所有边数据 */
const allEdges: GraphEdge[] = [
  /* ── located_in：项目 → 地区 ── */
  { source: "p_suxiu", target: "r_jiangsu", relation: "located_in" },
  { source: "p_shuxiu", target: "r_sichuan", relation: "located_in" },
  { source: "p_xiangxiu", target: "r_hunan", relation: "located_in" },
  { source: "p_yuexiu", target: "r_guangdong", relation: "located_in" },
  { source: "p_jingtailan", target: "r_beijing", relation: "located_in" },
  { source: "p_jingdezhenci", target: "r_jiangxi", relation: "located_in" },
  { source: "p_longquanyouci", target: "r_zhejiang", relation: "located_in" },
  { source: "p_yixingzisha", target: "r_jiangsu", relation: "located_in" },
  { source: "p_kunqu", target: "r_jiangsu", relation: "located_in" },
  { source: "p_jingju", target: "r_beijing", relation: "located_in" },
  { source: "p_piyingxi", target: "r_shaanxi", relation: "located_in" },
  { source: "p_guqin", target: "r_jiangsu", relation: "located_in" },
  { source: "p_yueju", target: "r_zhejiang", relation: "located_in" },
  { source: "p_huangmeixi", target: "r_anhui", relation: "located_in" },
  { source: "p_chuanju", target: "r_sichuan", relation: "located_in" },
  { source: "p_yuju", target: "r_henan", relation: "located_in" },
  { source: "p_pingju", target: "r_hebei", relation: "located_in" },
  { source: "p_yueju_gd", target: "r_guangdong", relation: "located_in" },
  { source: "p_zangxi", target: "r_xizang", relation: "located_in" },
  { source: "p_muouxi", target: "r_fujian", relation: "located_in" },
  { source: "p_jianzhi", target: "r_shaanxi", relation: "located_in" },
  { source: "p_yangliuqing", target: "r_tianjin", relation: "located_in" },
  { source: "p_taohuawu", target: "r_jiangsu", relation: "located_in" },
  { source: "p_tangsancai", target: "r_henan", relation: "located_in" },
  { source: "p_xuanzhi", target: "r_anhui", relation: "located_in" },
  { source: "p_duanyan", target: "r_guangdong", relation: "located_in" },
  { source: "p_hubi", target: "r_zhejiang", relation: "located_in" },
  { source: "p_huimo", target: "r_anhui", relation: "located_in" },
  { source: "p_sheyan", target: "r_anhui", relation: "located_in" },
  { source: "p_nanjingyunjin", target: "r_jiangsu", relation: "located_in" },
  { source: "p_songjin", target: "r_jiangsu", relation: "located_in" },
  { source: "p_shujin", target: "r_sichuan", relation: "located_in" },
  { source: "p_yangzhouqiqi", target: "r_jiangsu", relation: "located_in" },
  { source: "p_fuzhouqiqi", target: "r_fujian", relation: "located_in" },
  { source: "p_longquanbaojian", target: "r_zhejiang", relation: "located_in" },
  { source: "p_huasi", target: "r_beijing", relation: "located_in" },
  { source: "p_sushan", target: "r_jiangsu", relation: "located_in" },
  { source: "p_youzhisan", target: "r_sichuan", relation: "located_in" },
  { source: "p_shufa", target: "r_beijing", relation: "located_in" },
  { source: "p_zhuanke", target: "r_beijing", relation: "located_in" },

  /* ── located_in：传承人 → 地区 ── */
  { source: "i_yaojianping", target: "r_jiangsu", relation: "located_in" },
  { source: "i_haoshuping", target: "r_sichuan", relation: "located_in" },
  { source: "i_zhangtonglu", target: "r_beijing", relation: "located_in" },
  { source: "i_baixianyong", target: "r_jiangsu", relation: "located_in" },
  { source: "i_meibaojiu", target: "r_beijing", relation: "located_in" },
  { source: "i_liuaiyun", target: "r_hunan", relation: "located_in" },
  { source: "i_chenshaofang", target: "r_guangdong", relation: "located_in" },
  { source: "i_dengxiping", target: "r_jiangxi", relation: "located_in" },
  { source: "i_xuchaoxing", target: "r_zhejiang", relation: "located_in" },
  { source: "i_wangyinxian", target: "r_jiangsu", relation: "located_in" },

  /* ── created_by：项目 → 传承人 ── */
  { source: "p_suxiu", target: "i_yaojianping", relation: "created_by" },
  { source: "p_shuxiu", target: "i_haoshuping", relation: "created_by" },
  { source: "p_jingtailan", target: "i_zhangtonglu", relation: "created_by" },
  { source: "p_kunqu", target: "i_baixianyong", relation: "created_by" },
  { source: "p_jingju", target: "i_meibaojiu", relation: "created_by" },
  { source: "p_xiangxiu", target: "i_liuaiyun", relation: "created_by" },
  { source: "p_yuexiu", target: "i_chenshaofang", relation: "created_by" },
  { source: "p_jingdezhenci", target: "i_dengxiping", relation: "created_by" },
  { source: "p_longquanyouci", target: "i_xuchaoxing", relation: "created_by" },
  { source: "p_yixingzisha", target: "i_wangyinxian", relation: "created_by" },

  /* ── uses_tool：项目 → 器物 ── */
  { source: "p_suxiu", target: "a_xiuzhen", relation: "uses_tool" },
  { source: "p_suxiu", target: "a_sixian", relation: "uses_tool" },
  { source: "p_shuxiu", target: "a_xiuzhen", relation: "uses_tool" },
  { source: "p_shuxiu", target: "a_sixian", relation: "uses_tool" },
  { source: "p_xiangxiu", target: "a_xiuzhen", relation: "uses_tool" },
  { source: "p_yuexiu", target: "a_xiuzhen", relation: "uses_tool" },
  { source: "p_jingdezhenci", target: "a_ciyao", relation: "uses_tool" },
  { source: "p_longquanyouci", target: "a_ciyao", relation: "uses_tool" },
  { source: "p_tangsancai", target: "a_ciyao", relation: "uses_tool" },
  { source: "p_jingtailan", target: "a_tongtai", relation: "uses_tool" },
  { source: "p_piyingxi", target: "a_piying", relation: "uses_tool" },
  { source: "p_yangliuqing", target: "a_muban", relation: "uses_tool" },
  { source: "p_taohuawu", target: "a_muban", relation: "uses_tool" },
  { source: "p_nanjingyunjin", target: "a_zhiji", relation: "uses_tool" },
  { source: "p_songjin", target: "a_zhiji", relation: "uses_tool" },
  { source: "p_shujin", target: "a_zhiji", relation: "uses_tool" },
  { source: "p_shufa", target: "a_maobi", relation: "uses_tool" },
  { source: "p_shufa", target: "a_xuanzhi", relation: "uses_tool" },
  { source: "p_zhuanke", target: "a_maobi", relation: "uses_tool" },
  { source: "p_xuanzhi", target: "a_xuanzhi", relation: "uses_tool" },
  { source: "p_duanyan", target: "a_yantai", relation: "uses_tool" },
  { source: "p_sheyan", target: "a_yantai", relation: "uses_tool" },
  { source: "p_hubi", target: "a_maobi", relation: "uses_tool" },
  { source: "p_huimo", target: "a_yantai", relation: "uses_tool" },

  /* ── originated_in：项目 → 历史事件 ── */
  { source: "p_suxiu", target: "e_tangsong", relation: "originated_in" },
  { source: "p_shuxiu", target: "e_tangsong", relation: "originated_in" },
  { source: "p_jingtailan", target: "e_mingqing", relation: "originated_in" },
  { source: "p_jingdezhenci", target: "e_tangsong", relation: "originated_in" },
  { source: "p_kunqu", target: "e_mingqing", relation: "originated_in" },
  { source: "p_jingju", target: "e_mingqing", relation: "originated_in" },
  { source: "p_piyingxi", target: "e_tangsong", relation: "originated_in" },
  { source: "p_guqin", target: "e_tangsong", relation: "originated_in" },
  { source: "p_tangsancai", target: "e_tangsong", relation: "originated_in" },
  { source: "p_nanjingyunjin", target: "e_mingqing", relation: "originated_in" },
  { source: "p_songjin", target: "e_tangsong", relation: "originated_in" },
  { source: "p_shujin", target: "e_tangsong", relation: "originated_in" },
  { source: "p_huasi", target: "e_mingqing", relation: "originated_in" },
  { source: "p_jianzhi", target: "e_tangsong", relation: "originated_in" },
  { source: "p_yangliuqing", target: "e_mingqing", relation: "originated_in" },
  { source: "p_taohuawu", target: "e_mingqing", relation: "originated_in" },
  { source: "p_youzhisan", target: "e_grandcanal", relation: "originated_in" },
  { source: "p_yangzhouqiqi", target: "e_grandcanal", relation: "originated_in" },

  /* ── related_to：项目 ↔ 项目（同类关联） ── */
  { source: "p_suxiu", target: "p_shuxiu", relation: "related_to" },
  { source: "p_suxiu", target: "p_xiangxiu", relation: "related_to" },
  { source: "p_suxiu", target: "p_yuexiu", relation: "related_to" },
  { source: "p_shuxiu", target: "p_xiangxiu", relation: "related_to" },
  { source: "p_shuxiu", target: "p_yuexiu", relation: "related_to" },
  { source: "p_xiangxiu", target: "p_yuexiu", relation: "related_to" },
  { source: "p_kunqu", target: "p_jingju", relation: "related_to" },
  { source: "p_kunqu", target: "p_chuanju", relation: "related_to" },
  { source: "p_jingju", target: "p_pingju", relation: "related_to" },
  { source: "p_yueju", target: "p_huangmeixi", relation: "related_to" },
  { source: "p_huangmeixi", target: "p_chuanju", relation: "related_to" },
  { source: "p_chuanju", target: "p_yuju", relation: "related_to" },
  { source: "p_yuju", target: "p_pingju", relation: "related_to" },
  { source: "p_yueju_gd", target: "p_zangxi", relation: "related_to" },
  { source: "p_piyingxi", target: "p_muouxi", relation: "related_to" },
  { source: "p_jianzhi", target: "p_yangliuqing", relation: "related_to" },
  { source: "p_yangliuqing", target: "p_taohuawu", relation: "related_to" },
  { source: "p_jingdezhenci", target: "p_longquanyouci", relation: "related_to" },
  { source: "p_jingdezhenci", target: "p_tangsancai", relation: "related_to" },
  { source: "p_longquanyouci", target: "p_yixingzisha", relation: "related_to" },
  { source: "p_nanjingyunjin", target: "p_songjin", relation: "related_to" },
  { source: "p_songjin", target: "p_shujin", relation: "related_to" },
  { source: "p_nanjingyunjin", target: "p_shujin", relation: "related_to" },
  { source: "p_yangzhouqiqi", target: "p_fuzhouqiqi", relation: "related_to" },
  { source: "p_xuanzhi", target: "p_huimo", relation: "related_to" },
  { source: "p_huimo", target: "p_sheyan", relation: "related_to" },
  { source: "p_duanyan", target: "p_sheyan", relation: "related_to" },
  { source: "p_hubi", target: "p_huimo", relation: "related_to" },
  { source: "p_shufa", target: "p_zhuanke", relation: "related_to" },
  { source: "p_suxiu", target: "p_sushan", relation: "related_to" },
  { source: "p_sushan", target: "p_youzhisan", relation: "related_to" },
  { source: "p_longquanbaojian", target: "p_huasi", relation: "related_to" },

  /* ── related_to：事件 ↔ 项目（历史影响） ── */
  { source: "e_silkroad", target: "p_jingdezhenci", relation: "related_to" },
  { source: "e_silkroad", target: "p_suxiu", relation: "related_to" },
  { source: "e_grandcanal", target: "p_nanjingyunjin", relation: "related_to" },
  { source: "e_grandcanal", target: "p_youzhisan", relation: "related_to" },
  { source: "e_mingqing", target: "p_jingtailan", relation: "related_to" },
  { source: "e_mingqing", target: "p_jingju", relation: "related_to" },
  { source: "e_feiyibaohu", target: "p_kunqu", relation: "related_to" },
  { source: "e_feiyibaohu", target: "p_guqin", relation: "related_to" },
  { source: "e_kaifang", target: "p_jingdezhenci", relation: "related_to" },
];

/* ─────────────────────────── 导出数据 ─────────────────────────── */

/** 完整知识图谱数据 */
export const KNOWLEDGE_GRAPH: GraphData = {
  nodes: [...projectNodes, ...regionNodes, ...inheritorNodes, ...artifactNodes, ...eventNodes],
  edges: allEdges,
};

/** 所有节点类型列表（用于遍历） */
export const ALL_NODE_TYPES: NodeType[] = ["project", "inheritor", "region", "artifact", "event"];

/** 节点类型中文标签 */
export const NODE_TYPE_LABELS: Record<NodeType, string> = {
  project: "非遗项目",
  inheritor: "传承人",
  region: "地区",
  artifact: "器物",
  event: "事件",
};

/** 节点类型颜色 */
export const NODE_TYPE_COLORS: Record<NodeType, string> = {
  project: "#3b82f6",
  inheritor: "#f59e0b",
  region: "#10b981",
  artifact: "#8b5cf6",
  event: "#ef4444",
};

/**
 * 按节点类型筛选节点
 *
 * @param type - 节点类型
 * @returns 该类型的所有节点
 */
export function getNodesByType(type: NodeType): GraphNode[] {
  return KNOWLEDGE_GRAPH.nodes.filter((node) => node.type === type);
}

/**
 * 获取指定节点的关联子图（该节点 + 直接邻居）
 *
 * @param nodeId - 节点 ID
 * @returns 包含该节点及其直接邻居的子图，未找到返回 null
 */
export function getNeighbors(nodeId: string): { nodes: GraphNode[]; edges: GraphEdge[] } | null {
  // 查找目标节点
  const target = KNOWLEDGE_GRAPH.nodes.find((n) => n.id === nodeId);
  if (!target) return null;

  // 收集所有与目标节点直接相连的边
  const connectedEdges = KNOWLEDGE_GRAPH.edges.filter(
    (edge) => edge.source === nodeId || edge.target === nodeId,
  );

  // 收集所有邻居节点 ID（去重）
  const neighborIds = new Set<string>();
  for (const edge of connectedEdges) {
    neighborIds.add(edge.source);
    neighborIds.add(edge.target);
  }

  // 收集节点（目标节点 + 邻居节点）
  const nodes = KNOWLEDGE_GRAPH.nodes.filter((n) => neighborIds.has(n.id));

  return { nodes, edges: connectedEdges };
}

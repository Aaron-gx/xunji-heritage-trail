/**
 * 中国 34 省份数据模块
 *
 * 包含中国大陆 31 个省级行政区、香港、澳门和台湾的数据：
 * - 每个省份包含唯一代码、名称、所属大区、特色印章名称和主题色
 * - 印章名称反映各省的非遗特色（如京剧、皮影、刺绣等）
 * - 主题色用于前端 UI 的视觉区分
 *
 * 设计说明：
 * 1. 使用 ISO 3166-2:CN 格式的省份代码
 * 2. 大区划分采用中国传统的七大地理分区
 * 3. 印章名称具有文化特色，增强用户体验
 */

/**
 * 省份数据类型定义
 */
export type Province = {
  /** 省份代码（ISO 3166-2:CN 格式） */
  code: string;
  /** 省份中文名称 */
  name: string;
  /** 所属大区（华北/东北/华东/华中/华南/西南/西北/港澳台） */
  region: string;
  /** 特色印章名称（反映该省非遗特色） */
  stamp: string;
  /** 主题色（十六进制颜色值） */
  color: string;
};

/**
 * 中国 34 省份完整数据
 * 包含所有省级行政区的详细信息
 */
export const provinces: Province[] = [
  { code: "CN-BJ", name: "北京", region: "华北", stamp: "京韵砖印", color: "#2C5F6F" },
  { code: "CN-TJ", name: "天津", region: "华北", stamp: "津门码头印", color: "#4A7C8C" },
  { code: "CN-HE", name: "河北", region: "华北", stamp: "燕赵皮影印", color: "#D4A574" },
  { code: "CN-SX", name: "山西", region: "华北", stamp: "晋韵古建印", color: "#C89860" },
  { code: "CN-NM", name: "内蒙古", region: "华北", stamp: "草原长调印", color: "#52C41A" },
  { code: "CN-LN", name: "辽宁", region: "东北", stamp: "辽海鼓乐印", color: "#1890FF" },
  { code: "CN-JL", name: "吉林", region: "东北", stamp: "关东渔猎印", color: "#73D13D" },
  { code: "CN-HL", name: "黑龙江", region: "东北", stamp: "冰雪赫哲印", color: "#2C5F6F" },
  { code: "CN-SH", name: "上海", region: "华东", stamp: "海派绒绣印", color: "#4A7C8C" },
  { code: "CN-JS", name: "江苏", region: "华东", stamp: "苏作园林印", color: "#D4A574" },
  { code: "CN-ZJ", name: "浙江", region: "华东", stamp: "越窑青瓷印", color: "#C89860" },
  { code: "CN-AH", name: "安徽", region: "华东", stamp: "徽墨宣纸印", color: "#52C41A" },
  { code: "CN-FJ", name: "福建", region: "华东", stamp: "闽南木偶印", color: "#1890FF" },
  { code: "CN-JX", name: "江西", region: "华东", stamp: "青花瓷火印", color: "#73D13D" },
  { code: "CN-SD", name: "山东", region: "华东", stamp: "齐鲁风筝印", color: "#2C5F6F" },
  { code: "CN-HA", name: "河南", region: "华中", stamp: "中原豫剧印", color: "#4A7C8C" },
  { code: "CN-HB", name: "湖北", region: "华中", stamp: "楚地编钟印", color: "#D4A574" },
  { code: "CN-HN", name: "湖南", region: "华中", stamp: "湘绣花鸟印", color: "#C89860" },
  { code: "CN-GD", name: "广东", region: "华南", stamp: "醒狮金鼓印", color: "#52C41A" },
  { code: "CN-GX", name: "广西", region: "华南", stamp: "壮锦铜鼓印", color: "#1890FF" },
  { code: "CN-HI", name: "海南", region: "华南", stamp: "黎锦海风印", color: "#73D13D" },
  { code: "CN-CQ", name: "重庆", region: "西南", stamp: "山城火锅印", color: "#2C5F6F" },
  { code: "CN-SC", name: "四川", region: "西南", stamp: "蜀锦川剧印", color: "#4A7C8C" },
  { code: "CN-GZ", name: "贵州", region: "西南", stamp: "苗绣银铃印", color: "#D4A574" },
  { code: "CN-YN", name: "云南", region: "西南", stamp: "云岭扎染印", color: "#C89860" },
  { code: "CN-XZ", name: "西藏", region: "西南", stamp: "唐卡雪山印", color: "#52C41A" },
  { code: "CN-SN", name: "陕西", region: "西北", stamp: "秦腔皮影印", color: "#1890FF" },
  { code: "CN-GS", name: "甘肃", region: "西北", stamp: "敦煌飞天印", color: "#73D13D" },
  { code: "CN-QH", name: "青海", region: "西北", stamp: "热贡彩绘印", color: "#2C5F6F" },
  { code: "CN-NX", name: "宁夏", region: "西北", stamp: "贺兰岩画印", color: "#4A7C8C" },
  { code: "CN-XJ", name: "新疆", region: "西北", stamp: "木卡姆花印", color: "#D4A574" },
  { code: "CN-TW", name: "台湾", region: "港澳台", stamp: "宝岛民艺印", color: "#C89860" },
  { code: "CN-HK", name: "香港", region: "港澳台", stamp: "香江粤韵印", color: "#52C41A" },
  { code: "CN-MO", name: "澳门", region: "港澳台", stamp: "濠江庙会印", color: "#1890FF" },
];

/**
 * 所有大区名称列表（去重）
 * 用于前端筛选和分类展示
 */
export const regions = Array.from(new Set(provinces.map((province) => province.region)));

/**
 * 根据省份代码查找省份
 *
 * @param code - 省份代码（如 "CN-JX"）
 * @returns 返回匹配的省份对象，未找到返回 undefined
 */
export function provinceByCode(code: string) {
  return provinces.find((province) => province.code === code);
}

/**
 * 根据省份名称查找省份
 *
 * @param name - 省份名称（如 "江西"）
 * @returns 返回匹配的省份对象，未找到返回 undefined
 */
export function provinceByName(name: string) {
  return provinces.find((province) => province.name === name);
}

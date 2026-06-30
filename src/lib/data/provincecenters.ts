/**
 * 省会城市坐标数据模块
 *
 * 提供中国 34 个省级行政区的省会/首府坐标：
 * - 用于地图中心点定位
 * - 用于行政区划代码到坐标的转换
 * - 坐标采用 WGS-84 坐标系
 *
 * 设计说明：
 * 1. 坐标精度到小数点后 4 位（约 11 米精度）
 * 2. 使用 adminPrefix 匹配行政区划代码前两位
 * 3. 特殊处理新疆生产建设兵团（代码 990122）
 */

import { provinces } from "@/lib/data/provinces";

/**
 * 省会城市数据类型
 */
export type ProvinceCenter = {
  /** 行政区划代码前两位（如 "11" 代表北京） */
  adminPrefix: string;
  /** 省份 ISO 代码 */
  provinceCode: string;
  /** 省会城市名称 */
  name: string;
  /** 纬度（WGS-84） */
  lat: number;
  /** 经度（WGS-84） */
  lng: number;
};

/**
 * 带大区信息的省会城市数据类型
 */
export type ProvinceCenterWithRegion = ProvinceCenter & {
  /** 所属大区 */
  region: string;
};

/**
 * 中国 34 省会城市坐标数据
 */
export const provinceCenters: ProvinceCenter[] = [
  { adminPrefix: "11", provinceCode: "CN-BJ", name: "北京", lat: 39.9042, lng: 116.4074 },
  { adminPrefix: "12", provinceCode: "CN-TJ", name: "天津", lat: 39.3434, lng: 117.3616 },
  { adminPrefix: "13", provinceCode: "CN-HE", name: "河北", lat: 38.0428, lng: 114.5149 },
  { adminPrefix: "14", provinceCode: "CN-SX", name: "山西", lat: 37.8706, lng: 112.5489 },
  { adminPrefix: "15", provinceCode: "CN-NM", name: "内蒙古", lat: 40.8426, lng: 111.7492 },
  { adminPrefix: "21", provinceCode: "CN-LN", name: "辽宁", lat: 41.8057, lng: 123.4315 },
  { adminPrefix: "22", provinceCode: "CN-JL", name: "吉林", lat: 43.8171, lng: 125.3235 },
  { adminPrefix: "23", provinceCode: "CN-HL", name: "黑龙江", lat: 45.8038, lng: 126.5349 },
  { adminPrefix: "31", provinceCode: "CN-SH", name: "上海", lat: 31.2304, lng: 121.4737 },
  { adminPrefix: "32", provinceCode: "CN-JS", name: "江苏", lat: 32.0603, lng: 118.7969 },
  { adminPrefix: "33", provinceCode: "CN-ZJ", name: "浙江", lat: 30.2741, lng: 120.1551 },
  { adminPrefix: "34", provinceCode: "CN-AH", name: "安徽", lat: 31.8206, lng: 117.2272 },
  { adminPrefix: "35", provinceCode: "CN-FJ", name: "福建", lat: 26.0745, lng: 119.2965 },
  { adminPrefix: "36", provinceCode: "CN-JX", name: "江西", lat: 28.6829, lng: 115.8582 },
  { adminPrefix: "37", provinceCode: "CN-SD", name: "山东", lat: 36.6512, lng: 117.1201 },
  { adminPrefix: "41", provinceCode: "CN-HA", name: "河南", lat: 34.7466, lng: 113.6254 },
  { adminPrefix: "42", provinceCode: "CN-HB", name: "湖北", lat: 30.5928, lng: 114.3055 },
  { adminPrefix: "43", provinceCode: "CN-HN", name: "湖南", lat: 28.2282, lng: 112.9388 },
  { adminPrefix: "44", provinceCode: "CN-GD", name: "广东", lat: 23.1291, lng: 113.2644 },
  { adminPrefix: "45", provinceCode: "CN-GX", name: "广西", lat: 22.817, lng: 108.3669 },
  { adminPrefix: "46", provinceCode: "CN-HI", name: "海南", lat: 20.0442, lng: 110.1999 },
  { adminPrefix: "50", provinceCode: "CN-CQ", name: "重庆", lat: 29.563, lng: 106.5516 },
  { adminPrefix: "51", provinceCode: "CN-SC", name: "四川", lat: 30.5728, lng: 104.0668 },
  { adminPrefix: "52", provinceCode: "CN-GZ", name: "贵州", lat: 26.647, lng: 106.6302 },
  { adminPrefix: "53", provinceCode: "CN-YN", name: "云南", lat: 25.0389, lng: 102.7183 },
  { adminPrefix: "54", provinceCode: "CN-XZ", name: "西藏", lat: 29.652, lng: 91.1721 },
  { adminPrefix: "61", provinceCode: "CN-SN", name: "陕西", lat: 34.3416, lng: 108.9398 },
  { adminPrefix: "62", provinceCode: "CN-GS", name: "甘肃", lat: 36.0611, lng: 103.8343 },
  { adminPrefix: "63", provinceCode: "CN-QH", name: "青海", lat: 36.6171, lng: 101.7782 },
  { adminPrefix: "64", provinceCode: "CN-NX", name: "宁夏", lat: 38.4872, lng: 106.2309 },
  { adminPrefix: "65", provinceCode: "CN-XJ", name: "新疆", lat: 43.8256, lng: 87.6168 },
  { adminPrefix: "81", provinceCode: "CN-HK", name: "香港", lat: 22.3193, lng: 114.1694 },
  { adminPrefix: "82", provinceCode: "CN-MO", name: "澳门", lat: 22.1987, lng: 113.5439 },
];

/**
 * 根据行政区划代码查找省会城市坐标
 *
 * @param adminCode - 行政区划代码（如 "360000" 代表江西省）
 * @returns 返回带大区信息的省会城市数据，未找到返回 null
 *
 * 设计说明：
 * - 取代码前两位匹配省份
 * - 特殊处理新疆生产建设兵团（990122）
 * - 返回值包含大区信息，便于前端分类展示
 */
export function provinceCenterByAdminCode(adminCode: string | undefined): ProvinceCenterWithRegion | null {
  if (!adminCode) return null;
  // 取前两位作为省份匹配
  const prefix = adminCode.slice(0, 2);
  // 特殊处理新疆生产建设兵团
  const center = adminCode === "990122"
    ? provinceCenters.find((item) => item.provinceCode === "CN-XJ")
    : provinceCenters.find((item) => item.adminPrefix === prefix);
  if (!center) return null;
  // 关联大区信息
  const province = provinces.find((item) => item.code === center.provinceCode);
  return province ? { ...center, region: province.region } : null;
}

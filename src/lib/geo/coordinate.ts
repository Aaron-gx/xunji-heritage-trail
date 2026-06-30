/**
 * 坐标转换模块
 *
 * 实现 WGS-84 和 GCJ-02 坐标系之间的相互转换：
 * - WGS-84：GPS 原始坐标系，国际通用
 * - GCJ-02：中国国家测绘局制定的坐标偏移系统（火星坐标系）
 *
 * 设计说明：
 * 1. 中国境内使用的地图服务（如高德、腾讯）采用 GCJ-02 坐标系
 * 2. GPS 设备获取的是 WGS-84 坐标，直接显示会有约 500 米偏移
 * 3. 转换算法仅对中国境内坐标有效，境外坐标直接返回原值
 * 4. GCJ-02 到 WGS-84 的转换使用迭代法，精度更高
 */

/** 数学常数 π */
const PI = Math.PI;
/** WGS-84 椭球体长半轴（米） */
const A = 6378245.0;
/** WGS-84 椭球体偏心率平方 */
const EE = 0.00669342162296594323;

/**
 * 地理坐标点类型
 * 用于表示经纬度坐标
 */
export type GeoPoint = {
  /** 纬度（-90 到 90） */
  lat: number;
  /** 经度（-180 到 180） */
  lng: number;
};

/**
 * 判断坐标是否在中国境外
 *
 * @param point - 坐标点
 * @returns 如果坐标在中国境外返回 true
 *
 * 设计说明：
 * 使用比 isLikelyInsideChina 更精确的边界值
 */
function isOutsideChina(point: GeoPoint) {
  return point.lng < 72.004 || point.lng > 137.8347 || point.lat < 0.8293 || point.lat > 55.8271;
}

/**
 * 纬度偏移计算辅助函数
 *
 * @param lng - 经度（相对于 105° 的偏移）
 * @param lat - 纬度（相对于 35° 的偏移）
 * @returns 返回纬度偏移量
 *
 * 设计说明：
 * 这是 GCJ-02 坐标转换算法的核心部分，通过多项式和三角函数组合计算偏移量
 */
function transformLat(lng: number, lat: number) {
  let result = -100.0 + 2.0 * lng + 3.0 * lat + 0.2 * lat * lat + 0.1 * lng * lat + 0.2 * Math.sqrt(Math.abs(lng));
  result += ((20.0 * Math.sin(6.0 * lng * PI) + 20.0 * Math.sin(2.0 * lng * PI)) * 2.0) / 3.0;
  result += ((20.0 * Math.sin(lat * PI) + 40.0 * Math.sin((lat / 3.0) * PI)) * 2.0) / 3.0;
  result += ((160.0 * Math.sin((lat / 12.0) * PI) + 320.0 * Math.sin((lat * PI) / 30.0)) * 2.0) / 3.0;
  return result;
}

/**
 * 经度偏移计算辅助函数
 *
 * @param lng - 经度（相对于 105° 的偏移）
 * @param lat - 纬度（相对于 35° 的偏移）
 * @returns 返回经度偏移量
 */
function transformLng(lng: number, lat: number) {
  let result = 300.0 + lng + 2.0 * lat + 0.1 * lng * lng + 0.1 * lng * lat + 0.1 * Math.sqrt(Math.abs(lng));
  result += ((20.0 * Math.sin(6.0 * lng * PI) + 20.0 * Math.sin(2.0 * lng * PI)) * 2.0) / 3.0;
  result += ((20.0 * Math.sin(lng * PI) + 40.0 * Math.sin((lng / 3.0) * PI)) * 2.0) / 3.0;
  result += ((150.0 * Math.sin((lng / 12.0) * PI) + 300.0 * Math.sin((lng / 30.0) * PI)) * 2.0) / 3.0;
  return result;
}

/**
 * WGS-84 坐标转换为 GCJ-02 坐标
 *
 * @param point - WGS-84 坐标点
 * @returns 返回 GCJ-02 坐标点
 *
 * 算法原理：
 * 1. 中国境内坐标加上非线性偏移量
 * 2. 偏移量由经纬度和椭球体参数共同决定
 * 3. 中国境外坐标直接返回原值
 */
export function wgs84ToGcj02(point: GeoPoint): GeoPoint {
  // 中国境外坐标无需转换
  if (isOutsideChina(point)) return point;

  // 计算经纬度偏移量
  let dLat = transformLat(point.lng - 105.0, point.lat - 35.0);
  let dLng = transformLng(point.lng - 105.0, point.lat - 35.0);
  // 将纬度转换为弧度
  const radLat = (point.lat / 180.0) * PI;
  // 计算椭球体参数
  let magic = Math.sin(radLat);
  magic = 1 - EE * magic * magic;
  const sqrtMagic = Math.sqrt(magic);
  // 应用椭球体修正
  dLat = (dLat * 180.0) / (((A * (1 - EE)) / (magic * sqrtMagic)) * PI);
  dLng = (dLng * 180.0) / ((A / sqrtMagic) * Math.cos(radLat) * PI);

  // 返回偏移后的坐标
  return {
    lat: point.lat + dLat,
    lng: point.lng + dLng,
  };
}

/**
 * GCJ-02 坐标转换为 WGS-84 坐标
 *
 * @param point - GCJ-02 坐标点
 * @returns 返回 WGS-84 坐标点
 *
 * 算法原理：
 * 使用迭代法进行反向转换：
 * 1. 假设当前点为 WGS-84 坐标
 * 2. 将其转换为 GCJ-02
 * 3. 计算与目标 GCJ-02 坐标的差值
 * 4. 用差值修正假设的 WGS-84 坐标
 * 5. 重复 4 次迭代，精度足够高
 */
export function gcj02ToWgs84(point: GeoPoint): GeoPoint {
  // 中国境外坐标无需转换
  if (isOutsideChina(point)) return point;

  // 迭代法反向转换
  let wgs = point;
  for (let i = 0; i < 4; i += 1) {
    // 将当前估计值转换为 GCJ-02
    const gcj = wgs84ToGcj02(wgs);
    // 用差值修正 WGS-84 坐标
    wgs = {
      lat: wgs.lat - (gcj.lat - point.lat),
      lng: wgs.lng - (gcj.lng - point.lng),
    };
  }

  return {
    lat: wgs.lat,
    lng: wgs.lng,
  };
}

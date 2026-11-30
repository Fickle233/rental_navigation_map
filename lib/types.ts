// ============================================================
// 共享类型 - 前后端共用，对齐 REQUIREMENTS.md 第 9 节接口
// ============================================================

/** 经纬度（高德 GCJ-02 坐标系） */
export interface LngLat {
  lng: number;
  lat: number;
}

/** 租房房源 - 数据源原始字段（贝壳/opencli 返回） */
export interface RawRental {
  title: string;
  community: string;
  area: string;
  layout: string;
  price: number;
  url: string;
}

/** 租房房源 - 前端展示用（经后端补全 + 前端 geocode 后填充 lnglat/subway/walkDistance） */
export interface Rental extends RawRental {
  id: string;
  lnglat?: LngLat;          // 小区经纬度（前端 Geocoder 填充）
  straightDistance?: number; // 到中心点直线距离（米，前端填充）
  walkDistance?: number;     // 步行距离（米，导航规划时填充）
  walkDuration?: number;     // 步行时长（秒）
  subway?: {
    name: string;
    line: string;
    walk: number; // 到最近地铁站步行距离（米）
  };
}

/** 搜索请求 - POST /api/search 入参 */
export interface SearchRequest {
  address: string;
  city?: string;       // 默认 北京
  priceMin?: number;
  priceMax?: number;
  radius?: number;     // 搜索半径（米），默认 2000
  limit?: number;      // 最大返回数，默认 30
}

/** 搜索响应 - POST /api/search 返回 */
export interface SearchResponse {
  center: {
    name: string;
    lnglat: LngLat;     // 中心点经纬度（前端 geocode 地址后得到，后端不填）
  };
  rentals: Rental[];
  total: number;
  elapsedMs: number;
  source: 'mock' | 'shell';
  hint?: string;        // 提示信息（如"贝壳未登录，已降级"）
}

/** 错误响应 */
export interface ErrorResponse {
  error: string;
  code: string;         // BEIKE_AUTH_REQUIRED | BEIKE_TIMEOUT | PROVIDER_ERROR | INVALID_PARAMS
  hint?: string;
}

/** 导航模式 */
export type NavMode = 'walk' | 'transit';

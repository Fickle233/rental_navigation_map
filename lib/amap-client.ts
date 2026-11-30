import type { LngLat, Rental } from './types';

/**
 * 高德 JS SDK 客户端工具（仅前端使用）
 *
 * 用户的 Key 是 "Web端(JS API)" 类型，后端调高德 Web 服务会 USERKEY_PLAT_NOMATCH，
 * 故所有高德调用（Geocoder / Walking / Transfer）都在前端用 JS SDK 完成。
 */

declare global {
  interface Window {
    AMap?: any;
    _AMapSecurityConfig?: { securityJsCode: string };
    __amapLoading?: Promise<void>;
  }
}

const AMAP_KEY = process.env.NEXT_PUBLIC_AMAP_JS_KEY || '';
const AMAP_SECURITY = process.env.NEXT_PUBLIC_AMAP_SECURITY_CODE || '';
const AMAP_PLUGINS = ['AMap.Geocoder', 'AMap.Walking', 'AMap.Transfer'];

/** 确保 AMap JS SDK 已加载并就绪 */
export function loadAMap(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('SSR'));
  if (window.AMap) return Promise.resolve();
  if (window.__amapLoading) return window.__amapLoading;

  window.__amapLoading = new Promise<void>((resolve, reject) => {
    // 安全密钥（v2.0 必需，在脚本加载前设置）
    if (AMAP_SECURITY) {
      window._AMapSecurityConfig = { securityJsCode: AMAP_SECURITY };
    }
    const s = document.createElement('script');
    s.src = `https://webapi.amap.com/maps?v=2.0&key=${AMAP_KEY}&plugin=${AMAP_PLUGINS.join(',')}`;
    s.async = true;
    s.onload = () => {
      if (window.AMap) resolve();
      else reject(new Error('AMap 脚本已加载但未定义 window.AMap'));
    };
    s.onerror = () => reject(new Error('无法加载高德 JS SDK，请检查网络或 NEXT_PUBLIC_AMAP_JS_KEY 配置'));
    document.head.appendChild(s);
  });
  return window.__amapLoading;
}

/** 地理编码：地址 → 经纬度 */
export async function geocodeAddress(address: string, city = '北京'): Promise<LngLat | null> {
  await loadAMap();
  return new Promise((resolve) => {
    const geocoder = new window.AMap.Geocoder({ city });
    geocoder.getLocation(address, (status: string, result: any) => {
      if (status === 'complete' && result?.geocodes?.[0]) {
        const loc = result.geocodes[0].location;
        resolve({ lng: loc.lng, lat: loc.lat });
      } else {
        resolve(null);
      }
    });
  });
}

/** haversine 直线距离（米） */
export function haversine(a: LngLat, b: LngLat): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x)));
}

/**
 * 对房源列表做地理编码补全：
 * - geocode 每个房源的 community → lnglat
 * - 算到中心点的直线距离
 * - 按半径过滤 + 距离排序
 *
 * 并行 geocode（受高德 QPS 限制，分批每 10 个一组）
 */
export async function geocodeRentals(
  center: LngLat,
  rentals: Rental[],
  city = '北京',
  radius = 2000
): Promise<Rental[]> {
  await loadAMap();
  const geocoder = new window.AMap.Geocoder({ city });

  const geocodeOne = (addr: string): Promise<LngLat | null> =>
    new Promise((resolve) => {
      geocoder.getLocation(addr, (status: string, result: any) => {
        if (status === 'complete' && result?.geocodes?.[0]) {
          const loc = result.geocodes[0].location;
          resolve({ lng: loc.lng, lat: loc.lat });
        } else {
          resolve(null);
        }
      });
    });

  // 分批：每批 10 个并行，避免触发高德 QPS 限制
  const batches: Rental[][] = [];
  for (let i = 0; i < rentals.length; i += 10) {
    batches.push(rentals.slice(i, i + 10));
  }

  const out: Rental[] = [];
  for (const batch of batches) {
    const coords = await Promise.all(batch.map((r) => geocodeOne(r.community)));
    batch.forEach((r, i) => {
      const lnglat = coords[i];
      if (!lnglat) return; // geocode 失败的丢弃
      const dist = haversine(center, lnglat);
      if (dist > radius) return; // 超出半径丢弃
      out.push({ ...r, lnglat, straightDistance: dist });
    });
  }

  // 距离升序
  out.sort((a, b) => (a.straightDistance || 0) - (b.straightDistance || 0));
  return out;
}

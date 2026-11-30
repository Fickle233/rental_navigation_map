'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import type { LngLat, Rental, NavMode } from '@/lib/types';
import { loadAMap } from '@/lib/amap-client';

export interface MapViewHandle {
  /** 高亮指定房源并飞到标记 + 打开信息窗 */
  selectAndFly: (id: string) => void;
  /** 清除当前路线 */
  clearRoute: () => void;
  /** 为指定房源规划路线（步行/公交取决于当前 navMode） */
  drawRouteFor: (id: string) => void;
}

interface Props {
  center: { name: string; lnglat: LngLat };
  rentals: Rental[];
  navMode: NavMode;
  onSelect: (id: string) => void;
  onNavModeChange: (m: NavMode) => void;
  onRouteInfo: (text: string | null) => void;
  routeText: string | null;
  onReady: () => void;
  onError: (msg: string) => void;
}

const MapView = forwardRef<MapViewHandle, Props>(function MapView(
  { center, rentals, navMode, onSelect, onNavModeChange, onRouteInfo, routeText, onReady, onError },
  ref
) {
  const mapRef = useRef<any>(null);
  const ARef = useRef<any>(null);
  const centerMarkerRef = useRef<any>(null);
  const markersRef = useRef<Record<string, any>>({});
  const infoWindowRef = useRef<any>(null);
  const walkingRef = useRef<any>(null);
  const transferRef = useRef<any>(null);
  const currentRouteRRef = useRef<Rental | null>(null);
  const routeLayerRef = useRef<any>(null); // 手动绘制的路线 Polyline

  // 最新值的 ref（供事件回调和命令式 API 读取，避免闭包陈旧）
  const rentalsRef = useRef(rentals); rentalsRef.current = rentals;
  const centerRef = useRef(center); centerRef.current = center;
  const navModeRef = useRef(navMode); navModeRef.current = navMode;

  // ---- 初始化（仅一次）----
  useEffect(() => {
    let cancelled = false;
    loadAMap()
      .then(() => {
        if (cancelled) return;
        const AMap = window.AMap;
        ARef.current = AMap;
        const map = new AMap.Map('map', {
          zoom: 14,
          center: [center.lnglat.lng, center.lnglat.lat],
          viewMode: '2D',
          resizeEnable: true,
        });
        mapRef.current = map;
        walkingRef.current = new AMap.Walking({ map, hideMarkers: true, autoFitView: false, showTraffic: false });
        transferRef.current = new AMap.Transfer({ city: '北京', cityd: '北京', map, hideMarkers: true, autoFitView: false });
        infoWindowRef.current = new AMap.InfoWindow({ offset: new AMap.Pixel(0, -32), closeWhenClickMap: true });
        onReady();
        renderAll();
      })
      .catch((e: Error) => onError(e.message || '高德地图加载失败'));

    // 事件委托：信息窗「导航到这里」按钮
    const onDocClick = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      const btn = t.closest?.('[data-nav]') as HTMLElement | null;
      if (btn) {
        const id = btn.dataset.nav!;
        const r = rentalsRef.current.find((x) => x.id === id);
        if (r) drawRoute(r);
      }
    };
    document.addEventListener('click', onDocClick);

    return () => {
      cancelled = true;
      document.removeEventListener('click', onDocClick);
      if (mapRef.current) {
        mapRef.current.destroy();
        mapRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- center 变化 ----
  useEffect(() => {
    if (!mapRef.current) return;
    const c = center.lnglat;
    mapRef.current.setCenter([c.lng, c.lat]);
    renderCenterMarker();
  }, [center.name, center.lnglat.lng, center.lnglat.lat]);

  // ---- rentals 变化 ----
  useEffect(() => {
    if (!mapRef.current) return;
    renderAll();
  }, [rentals]);

  // ---- navMode 变化 → 重画当前路线 ----
  useEffect(() => {
    if (currentRouteRRef.current) drawRoute(currentRouteRRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navMode]);

  // ---- routeText 被外部清为 null（✕ 按钮）→ 清除地图路线 ----
  useEffect(() => {
    if (routeText === null && currentRouteRRef.current) {
      clearRouteLayers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeText]);

  // ---- 命令式 API ----
  useImperativeHandle(ref, () => ({
    selectAndFly(id: string) {
      const r = rentalsRef.current.find((x) => x.id === id);
      if (!r || !r.lnglat || !mapRef.current) return;
      const idx = rentalsRef.current.indexOf(r) + 1;
      mapRef.current.setZoomAndCenter(15, [r.lnglat.lng, r.lnglat.lat]);
      setTimeout(() => openInfo(r, idx), 400);
    },
    clearRoute() {
      clearRouteLayers();
      onRouteInfo(null);
    },
    drawRouteFor(id: string) {
      const r = rentalsRef.current.find((x) => x.id === id);
      if (r) drawRoute(r);
    },
  }));

  // ---- 渲染辅助 ----
  function rentalIconHtml(idx: number, sel: boolean, price: number) {
    return `<div class="rental-pin ${sel ? 'sel' : ''}"><div class="num">${idx}</div><div class="tag">¥${price}</div></div>`;
  }
  function centerIconHtml() {
    return `<div class="center-pin"><div class="dot"></div><div class="lbl">${centerRef.current.name}</div></div>`;
  }

  function renderCenterMarker() {
    const map = mapRef.current, AMap = ARef.current;
    if (!map || !AMap) return;
    if (centerMarkerRef.current) map.remove(centerMarkerRef.current);
    const c = centerRef.current.lnglat;
    centerMarkerRef.current = new AMap.Marker({
      position: [c.lng, c.lat],
      content: centerIconHtml(),
      offset: new AMap.Pixel(-45, -7),
      zIndex: 200,
      map,
    });
  }

  function renderMarkers() {
    const map = mapRef.current, AMap = ARef.current;
    if (!map || !AMap) return;
    Object.values(markersRef.current).forEach((m: any) => map.remove(m));
    markersRef.current = {};
    rentalsRef.current.forEach((r: Rental, i: number) => {
      if (!r.lnglat) return;
      const idx = i + 1;
      const m = new AMap.Marker({
        position: [r.lnglat.lng, r.lnglat.lat],
        content: rentalIconHtml(idx, false, r.price),
        offset: new AMap.Pixel(-22, -13),
        zIndex: 110,
        map,
      });
      m.on('click', () => {
        onSelect(r.id);
        openInfo(r, idx);
      });
      markersRef.current[r.id] = m;
    });
  }

  function renderAll() {
    renderCenterMarker();
    renderMarkers();
    fitTo();
  }

  function fitTo() {
    const map = mapRef.current, AMap = ARef.current;
    if (!map || !AMap) return;
    const list = rentalsRef.current.filter((r) => r.lnglat);
    if (list.length === 0) return;
    const c = centerRef.current.lnglat;
    const pts = [[c.lng, c.lat], ...list.map((r) => [r.lnglat!.lng, r.lnglat!.lat])];
    const minLng = Math.min(...pts.map((p) => p[0])), maxLng = Math.max(...pts.map((p) => p[0]));
    const minLat = Math.min(...pts.map((p) => p[1])), maxLat = Math.max(...pts.map((p) => p[1]));
    const bounds = new AMap.Bounds(new AMap.LngLat(minLng, minLat), new AMap.LngLat(maxLng, maxLat));
    map.setBounds(bounds, false, [80, 80, 80, 80], 16);
  }

  function popupHtml(r: Rental, idx: number) {
    const d = r.straightDistance;
    const c = centerRef.current.name;
    const subway = r.subway
      ? `<div class="p-line">🚇 最近 <span class="em">${r.subway.name}</span>(${r.subway.line}) 步行 ${r.subway.walk}m</div>`
      : '';
    return `<div class="pop">
      <div class="p-top">
        <div class="p-title">${idx}. ${r.title}</div>
        <div class="p-price">¥${r.price}<span class="u">/月</span></div>
      </div>
      <div class="p-sub">${r.community} · ${r.layout} · ${r.area}</div>
      <hr/>
      <div class="p-line">📍 距 ${c} 直线 ${d != null ? d : '—'}m</div>
      ${subway}
      <div class="p-acts">
        <button class="btn-nav" data-nav="${r.id}">导航到这里</button>
        <a class="btn-link" href="${r.url}" target="_blank" rel="noopener">贝壳详情 ↗</a>
      </div>
    </div>`;
  }

  function openInfo(r: Rental, idx: number) {
    const map = mapRef.current;
    if (!map || !r.lnglat) return;
    infoWindowRef.current.setContent(popupHtml(r, idx));
    infoWindowRef.current.open(map, [r.lnglat.lng, r.lnglat.lat]);
  }

  function drawRoute(r: Rental) {
    const map = mapRef.current, AMap = ARef.current;
    if (!map || !AMap || !r.lnglat) return;
    clearRouteLayers();
    currentRouteRRef.current = r;
    onRouteInfo('规划中…');
    const origin = [centerRef.current.lnglat.lng, centerRef.current.lnglat.lat];
    const dest = [r.lnglat.lng, r.lnglat.lat];
    if (navModeRef.current === 'walk') {
      walkingRef.current.search(origin, dest, (status: string, result: any) => {
        if (status === 'complete' && result.routes?.[0]) {
          const rt = result.routes[0];
          // 手动提取所有 steps 的 path 坐标，画沿真实路网的折线
          const path: [number, number][] = [];
          if (rt.steps) rt.steps.forEach((s: any) => {
            if (s.path) s.path.forEach((p: any) => {
              if (Array.isArray(p)) path.push([p[0], p[1]]);
              else if (p && p.lng != null) path.push([p.lng, p.lat]);
            });
          });
          if (path.length > 0) {
            routeLayerRef.current = new AMap.Polyline({
              path, strokeColor: '#2b6cb0', strokeWeight: 6,
              strokeStyle: 'dashed', strokeDasharray: [8, 6], strokeOpacity: 0.9,
              lineJoin: 'round', lineCap: 'round', zIndex: 200,
            });
            map.add(routeLayerRef.current);
            map.setFitView([routeLayerRef.current], false, [80, 80, 80, 80], 16);
          }
          const mins = Math.max(1, Math.round(rt.time / 60));
          onRouteInfo(`步行 ${rt.distance}m · 约 ${mins} 分钟`);
        } else {
          onRouteInfo('步行路线规划失败，请稍后重试');
        }
      });
    } else {
      transferRef.current.search(origin, dest, (status: string, result: any) => {
        if (status === 'complete' && result.plans?.[0]) {
          const p = result.plans[0];
          // 提取公交/步行段的 path 坐标（兼容数组/对象两种格式）
          const path: [number, number][] = [];
          if (p.segments) {
            p.segments.forEach((s: any) => {
              const collect = (arr: any[]) => {
                if (!arr) return;
                arr.forEach((p: any) => {
                  if (Array.isArray(p)) path.push([p[0], p[1]]);
                  else if (p && p.lng != null) path.push([p.lng, p.lat]);
                });
              };
              if (s.transit?.path) collect(s.transit.path);
              else if (s.riding?.path) collect(s.riding.path);
              else if (s.walking?.path) collect(s.walking.path);
            });
          }
          if (path.length > 0) {
            routeLayerRef.current = new AMap.Polyline({
              path, strokeColor: '#38a169', strokeWeight: 6,
              strokeOpacity: 0.9, lineJoin: 'round', lineCap: 'round', zIndex: 200,
            });
            map.add(routeLayerRef.current);
            map.setFitView([routeLayerRef.current], false, [80, 80, 80, 80], 15);
          }
          const mins = Math.max(1, Math.round(p.time / 60));
          let segs = 0;
          if (p.segments) p.segments.forEach((s: any) => { if (s.transit_mode && s.transit_mode !== 'WALK') segs++; });
          const tf = segs > 0 ? segs - 1 : 0;
          onRouteInfo(`公交 约 ${mins} 分钟${tf > 0 ? ` · 换乘 ${tf} 次` : ''}`);
        } else {
          onRouteInfo('公交路线规划失败，请稍后重试');
        }
      });
    }
  }

  function clearRouteLayers() {
    if (walkingRef.current) walkingRef.current.clear();
    if (transferRef.current) transferRef.current.clear();
    if (routeLayerRef.current && mapRef.current) {
      mapRef.current.remove(routeLayerRef.current);
      routeLayerRef.current = null;
    }
    currentRouteRRef.current = null;
  }

  return (
    <>
      <div id="map" />
      <div className="legend">
        <div><span className="dot" style={{ background: 'var(--center)' }} />目标地址（起点）</div>
        <div><span className="dot" style={{ background: 'var(--primary)' }} />房源（序号对应列表）</div>
        <div><span className="dot" style={{ background: 'var(--price)' }} />价格标签</div>
        <div><span className="dot" style={{ background: 'var(--primary)', opacity: 0.6 }} />步行路线（沿真实路网）</div>
        <div><span className="dot" style={{ background: 'var(--subway)' }} />公交路线</div>
      </div>
      {routeText !== null ? (
        <div className="route-info">
          <div className="seg mini" id="navMode">
            <button className={navMode === 'walk' ? 'active' : ''} data-mode="walk" onClick={() => onNavModeChange('walk')}>步行</button>
            <button className={navMode === 'transit' ? 'active' : ''} data-mode="transit" onClick={() => onNavModeChange('transit')}>公交</button>
          </div>
          <span>{routeText}</span>
          <span className="x" onClick={() => onRouteInfo(null)}>✕</span>
        </div>
      ) : null}
    </>
  );
});

export default MapView;

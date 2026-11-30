'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import FilterBar from '@/components/FilterBar';
import RentalList from '@/components/RentalList';
import MapView, { type MapViewHandle } from '@/components/MapView';
import { geocodeAddress, geocodeRentals } from '@/lib/amap-client';
import type { LngLat, Rental, NavMode, SearchResponse, ErrorResponse } from '@/lib/types';

type Status = 'idle' | 'loading' | 'success' | 'empty' | 'error';
type ErrorKind = 'beike' | 'quota' | 'error' | undefined;

export default function Page() {
  // 筛选条件
  const [address, setAddress] = useState('中关村地铁站');
  const [priceMin, setPriceMin] = useState(3000);
  const [priceMax, setPriceMax] = useState(6000);
  const [radius, setRadius] = useState(2000);

  // 数据状态
  const [status, setStatus] = useState<Status>('idle');
  const [errorKind, setErrorKind] = useState<ErrorKind>(undefined);
  const [errorMsg, setErrorMsg] = useState('');
  const [errorHint, setErrorHint] = useState('');

  const [center, setCenter] = useState<{ name: string; lnglat: LngLat } | null>(null);
  const [rentals, setRentals] = useState<Rental[]>([]);
  const [allGeocoded, setAllGeocoded] = useState<Rental[]>([]); // radius 变化时本地过滤用
  const [source, setSource] = useState<'mock' | 'shell'>('mock');
  const [sourceHint, setSourceHint] = useState<string | undefined>();

  // 地图交互
  const [activeId, setActiveId] = useState<string | null>(null);
  const [navMode, setNavMode] = useState<NavMode>('walk');
  const [routeText, setRouteText] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState('');

  const mapRef = useRef<MapViewHandle>(null);
  const addressRef = useRef(address);
  const priceRef = useRef({ min: priceMin, max: priceMax });
  const radiusRef = useRef(radius);

  const setAddressBoth = (a: string) => { setAddress(a); addressRef.current = a; };
  const setRadiusBoth = (r: number) => { setRadius(r); radiusRef.current = r; };

  // ---- 查询 ----
  const doSearch = useCallback(async () => {
    const addr = addressRef.current.trim();
    if (!addr) return;
    setStatus('loading');
    setErrorKind(undefined);
    setActiveId(null);
    setRouteText(null);

    try {
      const res = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address: addr,
          city: '北京',
          priceMin: priceRef.current.min,
          priceMax: priceRef.current.max,
          radius: 5000, // 后端不按半径过滤，前端 geocode 后过滤
          limit: 30,
        }),
      });
      const data = (await res.json()) as SearchResponse | ErrorResponse;

      if ('error' in data) {
        const err = data as ErrorResponse;
        setErrorKind(err.code === 'BEIKE_AUTH_REQUIRED' ? 'beike' : 'error');
        setErrorMsg(err.error);
        setErrorHint(err.hint || '');
        setStatus('error');
        return;
      }

      const resp = data as SearchResponse;
      setSource(resp.source);
      setSourceHint(resp.hint);

      if (resp.rentals.length === 0) {
        setStatus('empty');
        return;
      }

      // geocode 中心地址
      const centerLL = await geocodeAddress(addr, '北京');
      if (!centerLL) {
        setErrorKind('error');
        setErrorMsg('地址解析失败：' + addr);
        setErrorHint('请输入更明确的地址，如"中关村地铁站"');
        setStatus('error');
        return;
      }

      // geocode 所有房源小区（按大半径 5000 补全，前端按当前 radius 过滤展示）
      const geocoded = await geocodeRentals(centerLL, resp.rentals, '北京', 5000);
      setAllGeocoded(geocoded);

      // 按当前 radius 过滤展示
      const displayed = geocoded.filter((r) => (r.straightDistance || 0) <= radiusRef.current);
      setRentals(displayed);
      setCenter({ name: addr, lnglat: centerLL });
      setStatus(displayed.length > 0 ? 'success' : 'empty');
    } catch (e: unknown) {
      setErrorKind('error');
      setErrorMsg((e as Error).message || '网络请求失败');
      setErrorHint('请确认开发服务已启动');
      setStatus('error');
    }
  }, []);

  // 初始化自动查询
  useEffect(() => {
    doSearch();
  }, [doSearch]);

  // ---- 价格变化 → 重新查询 ----
  const onPriceChange = (min: number, max: number) => {
    setPriceMin(min); setPriceMax(max);
    priceRef.current = { min, max };
    doSearch();
  };

  // ---- radius 变化 → 本地过滤（不重新查后端）----
  const onRadiusChange = (r: number) => {
    setRadiusBoth(r);
    if (center) {
      const displayed = allGeocoded.filter((x) => (x.straightDistance || 0) <= r);
      setRentals(displayed);
      setActiveId(null);
      setRouteText(null);
      setStatus(displayed.length > 0 ? 'success' : 'empty');
    }
  };

  // ---- 选中房源 ----
  const onSelect = (id: string) => {
    setActiveId(id);
    if (mapReady && mapRef.current) mapRef.current.selectAndFly(id);
  };

  const loading = status === 'loading';
  const empty = status === 'empty';
  const hasResult = status === 'success' && rentals.length > 0;

  return (
    <div className="app">
      <div className="topbar">
        <div className="brand">
          <span className="logo">租</span>
          <span>租房地图导航</span>
        </div>
        <div className="city-pick">北京 ▾</div>
        <div className="spacer" />
        <span className={`source-tag ${source}`}>
          {source === 'shell' ? '贝壳实时' : '演示数据'}
        </span>
      </div>

      <div className="body">
        <aside className="panel">
          <FilterBar
            address={address}
            onAddressChange={setAddressBoth}
            priceMin={priceMin}
            priceMax={priceMax}
            onPriceChange={onPriceChange}
            radius={radius}
            onRadiusChange={onRadiusChange}
            onSearch={doSearch}
            loading={loading}
          />
          <div className="summary">
            {hasResult ? (
              <>
                <span className="count">{rentals.length}</span> 条房源
                {sourceHint ? <span className="hint"> · {sourceHint}</span> : null}
              </>
            ) : loading ? (
              '正在查询…'
            ) : empty ? (
              <span className="err">无结果</span>
            ) : errorKind ? (
              <span className="err">{errorKind === 'beike' ? '贝壳未登录' : '查询出错'}</span>
            ) : null}
          </div>
          <RentalList
            rentals={rentals}
            activeId={activeId}
            loading={loading}
            empty={empty}
            errorKind={errorKind}
            errorMsg={errorMsg}
            errorHint={errorHint}
            onSelect={onSelect}
            onRetry={doSearch}
          />
        </aside>

        <div className="map-wrap">
          {mapError ? (
            <div className="err-banner">
              地图加载失败：{mapError}
              <small>请检查 NEXT_PUBLIC_AMAP_JS_KEY 和 AMAP_SECURITY_CODE 配置，及网络能否访问 webapi.amap.com</small>
            </div>
          ) : (
            <MapView
              ref={mapRef}
              center={center || { name: '中关村地铁站', lnglat: { lng: 116.316467, lat: 39.983991 } }}
              rentals={hasResult ? rentals : []}
              navMode={navMode}
              onSelect={onSelect}
              onNavModeChange={setNavMode}
              onRouteInfo={setRouteText}
              routeText={routeText}
              onReady={() => setMapReady(true)}
              onError={setMapError}
            />
          )}
          {loading ? (
            <div className="map-mask">
              <div className="big" />
              <div>正在查询贝壳房源并地理编码…</div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

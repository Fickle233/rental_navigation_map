'use client';

import { useState } from 'react';

interface Props {
  address: string;
  onAddressChange: (v: string) => void;
  priceMin: number;
  priceMax: number;
  onPriceChange: (min: number, max: number) => void;
  radius: number;
  onRadiusChange: (r: number) => void;
  onSearch: () => void;
  loading: boolean;
}

const PRICE_CHIPS = [
  { label: '≤3000', min: 0, max: 3000 },
  { label: '3000-6000', min: 3000, max: 6000 },
  { label: '6000-10000', min: 6000, max: 10000 },
  { label: '不限', min: 0, max: 99999 },
];

const RADII = [
  { label: '1km', val: 1000 },
  { label: '2km', val: 2000 },
  { label: '3km', val: 3000 },
  { label: '5km', val: 5000 },
];

export default function FilterBar({
  address, onAddressChange, priceMin, priceMax, onPriceChange, radius, onRadiusChange, onSearch, loading,
}: Props) {
  const [localAddr, setLocalAddr] = useState(address);

  // 同步外部 address 变化（如初始化、重置）
  if (address !== localAddr && !loading) {
    // 仅在非编辑态同步，避免输入时光标跳动
  }

  const submit = () => {
    onAddressChange(localAddr);
    onSearch();
  };

  return (
    <div className="filter">
      <div className="row">
        <div className="addr">
          <span className="city">北京</span>
          <input
            value={localAddr}
            onChange={(e) => setLocalAddr(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') submit(); }}
            placeholder="输入地铁站/小区/地址"
            autoComplete="off"
            list="addr-suggest"
          />
        </div>
        <datalist id="addr-suggest">
          <option value="中关村地铁站" />
          <option value="五道口地铁站" />
          <option value="海淀黄庄地铁站" />
          <option value="知春路地铁站" />
          <option value="人民大学地铁站" />
          <option value="魏公村地铁站" />
          <option value="国贸地铁站" />
          <option value="望京地铁站" />
          <option value="西二旗地铁站" />
          <option value="北土城地铁站" />
        </datalist>
      </div>
      <div className="row">
        <div className="price-pick">
          {PRICE_CHIPS.map((c) => (
            <span
              key={c.label}
              className={`chip ${priceMin === c.min && priceMax === c.max ? 'active' : ''}`}
              onClick={() => onPriceChange(c.min, c.max)}
            >
              {c.label}
            </span>
          ))}
        </div>
      </div>
      <div className="row">
        <div className="seg-wrap">
          <div className="seg-label">搜索半径</div>
          <div className="seg">
            {RADII.map((r) => (
              <button
                key={r.val}
                className={radius === r.val ? 'active' : ''}
                onClick={() => onRadiusChange(r.val)}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="row">
        <button className="btn-search" onClick={submit} disabled={loading}>
          {loading && <span className="spinner" />}
          {loading ? '查询中…' : '查询周边租房'}
        </button>
      </div>
    </div>
  );
}

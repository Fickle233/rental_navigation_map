'use client';

import type { Rental } from '@/lib/types';

interface Props {
  rental: Rental;
  idx: number;
  active: boolean;
  onClick: () => void;
}

export default function RentalCard({ rental, idx, active, onClick }: Props) {
  const d = rental.straightDistance;
  const distLabel = d != null ? `${d}m` : '—';
  const distReal = d != null;

  return (
    <div className={`card ${active ? 'active' : ''}`} onClick={onClick}>
      <div className="c-top">
        <span className="idx">{idx}</span>
        <span className="title">{rental.community}·{rental.title.split('·')[0]}</span>
        <span className="price">¥{rental.price}<span className="u">/月</span></span>
      </div>
      <div className="c-mid">
        <span className="meta">{rental.layout} · {rental.area}</span>
        <span className={`badge dist ${distReal ? 'real' : ''}`}>直线 {distLabel}</span>
      </div>
      <div className="c-bot">
        {rental.subway ? (
          <span className="badge subway">🚇 {rental.subway.name} {rental.subway.line}</span>
        ) : null}
        <a className="c-link" href={rental.url} target="_blank" rel="noopener" onClick={(e) => e.stopPropagation()}>
          详情 ↗
        </a>
      </div>
    </div>
  );
}

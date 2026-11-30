'use client';

import type { Rental } from '@/lib/types';
import RentalCard from './RentalCard';
import StateView, { SkeletonList } from './StateView';

interface Props {
  rentals: Rental[];
  activeId: string | null;
  loading: boolean;
  empty: boolean;
  errorKind?: 'beike' | 'quota' | 'error';
  errorMsg?: string;
  errorHint?: string;
  onSelect: (id: string) => void;
  onRetry: () => void;
}

export default function RentalList({
  rentals, activeId, loading, empty, errorKind, errorMsg, errorHint, onSelect, onRetry,
}: Props) {
  if (loading) return <div className="list"><SkeletonList /></div>;
  if (errorKind) {
    return (
      <div className="list">
        <StateView kind={errorKind} message={errorMsg} hint={errorHint} onRetry={onRetry} />
      </div>
    );
  }
  if (empty) {
    return <div className="list"><StateView kind="empty" /></div>;
  }
  return (
    <div className="list">
      {rentals.map((r, i) => (
        <RentalCard
          key={r.id}
          rental={r}
          idx={i + 1}
          active={r.id === activeId}
          onClick={() => onSelect(r.id)}
        />
      ))}
    </div>
  );
}

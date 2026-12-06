/** Lista de cambios de precio (también sirve como tabla de datos del gráfico). */
import type { ReactNode } from 'react';
import type { PriceChange } from '../../db/types';
import { formatMoney, toDecimal } from '../../domain/pricing';
import { formatVariation, variation } from '../../domain/history';
import { formatDateTime } from '../../app/format';

export function Trend({ oldPrice, newPrice }: { oldPrice?: string; newPrice: string }) {
  const v = variation(oldPrice, newPrice);
  if (!v) return <span className="trend">Primer registro</span>;
  const arrow = v.direction === 'up' ? '▲ Subió' : v.direction === 'down' ? '▼ Bajó' : '';
  return (
    <span className="trend">
      {arrow} {formatVariation(v, formatMoney)}
    </span>
  );
}

export function ChangeItem({ change, title, subtitle }: { change: PriceChange; title?: ReactNode; subtitle?: string }) {
  return (
    <>
      {title}
      <div className="history-head">
        <span className="history-prices">
          {change.oldPrice && <span className="old">{formatMoney(toDecimal(change.oldPrice))} → </span>}
          {formatMoney(toDecimal(change.newPrice))}
        </span>
        <Trend oldPrice={change.oldPrice} newPrice={change.newPrice} />
      </div>
      <span className="history-meta">
        {[formatDateTime(change.changedAt), subtitle, change.reason ? `Motivo: ${change.reason}` : undefined]
          .filter(Boolean)
          .join(' · ')}
      </span>
    </>
  );
}

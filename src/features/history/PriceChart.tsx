/**
 * Gráfico de evolución de un precio (línea escalonada: el precio se mantiene hasta el siguiente cambio).
 * SVG propio, sin librerías. Al tocar o pasar el dedo muestra la fecha y el precio del punto más cercano;
 * con el teclado se recorre con las flechas. La misma información está en la lista de cambios debajo.
 */
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { PricePoint } from '../../domain/history';
import { formatMoney } from '../../domain/pricing';
import { formatDate } from '../../app/format';
import { Dec } from '../../domain/decimal';

const HEIGHT = 190;
const M = { top: 16, right: 14, bottom: 28, left: 64 };

function useWidth(ref: React.RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState(340);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => el.clientWidth > 0 && setWidth(el.clientWidth);
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

export function PriceChart({ points, label }: { points: PricePoint[]; label: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const width = useWidth(wrapRef);
  const [active, setActive] = useState<number>();
  useEffect(() => setActive(undefined), [points]);

  if (points.length < 2) return null;

  const times = points.map((p) => new Date(p.date).getTime());
  const t0 = times[0]!;
  const t1 = Math.max(times.at(-1)!, t0 + 1);
  const values = points.map((p) => Number(p.price.toFixed(4)));
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (lo === hi) {
    const pad = lo === 0 ? 1 : lo * 0.1;
    lo -= pad;
    hi += pad;
  } else {
    const pad = (hi - lo) * 0.12;
    hi += pad;
    lo = Math.max(0, lo - pad);
  }
  const plotW = width - M.left - M.right;
  const plotH = HEIGHT - M.top - M.bottom;
  const x = (t: number) => M.left + ((t - t0) / (t1 - t0)) * plotW;
  const y = (v: number) => M.top + (1 - (v - lo) / (hi - lo)) * plotH;

  // Línea escalonada.
  let d = `M${x(times[0]!)},${y(values[0]!)}`;
  for (let i = 1; i < points.length; i++) d += ` H${x(times[i]!)} V${y(values[i]!)}`;

  const ticks = [lo, (lo + hi) / 2, hi];

  const nearest = (clientX: number) => {
    const rect = wrapRef.current!.getBoundingClientRect();
    const px = clientX - rect.left;
    let best = 0;
    for (let i = 1; i < points.length; i++) {
      if (Math.abs(x(times[i]!) - px) < Math.abs(x(times[best]!) - px)) best = i;
    }
    return best;
  };
  const onPointer = (e: PointerEvent) => setActive(nearest(e.clientX));
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') setActive((i) => Math.min(points.length - 1, (i ?? -1) + 1));
    else if (e.key === 'ArrowLeft') setActive((i) => Math.max(0, (i ?? points.length) - 1));
    else if (e.key === 'Escape') setActive(undefined);
    else return;
    e.preventDefault();
  };

  const activePoint = active !== undefined ? points[active] : undefined;
  const ax = active !== undefined ? x(times[active]!) : 0;
  const ay = active !== undefined ? y(values[active]!) : 0;
  const isToday = active === points.length - 1 && !activePoint?.isChange;

  return (
    <div className="price-chart" ref={wrapRef}>
      <svg
        width={width}
        height={HEIGHT}
        role="img"
        aria-label={label}
        tabIndex={0}
        onKeyDown={onKey}
        onBlur={() => setActive(undefined)}
        onPointerDown={onPointer}
        onPointerMove={onPointer}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(undefined)}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line className="chart-grid" x1={M.left} x2={width - M.right} y1={y(v)} y2={y(v)} />
            <text className="chart-tick" x={M.left - 8} y={y(v)} dy="0.35em" textAnchor="end">
              {formatMoney(Dec(v.toFixed(2)))}
            </text>
          </g>
        ))}
        <text className="chart-tick" x={M.left} y={HEIGHT - 8} textAnchor="start">
          {formatDate(points[0]!.date)}
        </text>
        <text className="chart-tick" x={width - M.right} y={HEIGHT - 8} textAnchor="end">
          Hoy
        </text>
        <path className="chart-line" d={d} />
        {points.map((p, i) =>
          p.isChange ? <circle key={i} className="chart-dot" cx={x(times[i]!)} cy={y(values[i]!)} r={4} /> : null,
        )}
        {activePoint && (
          <>
            <line className="chart-crosshair" x1={ax} x2={ax} y1={M.top} y2={M.top + plotH} />
            <circle className="chart-dot active" cx={ax} cy={ay} r={6} />
          </>
        )}
      </svg>
      {activePoint && (
        <div
          className="chart-tooltip"
          role="status"
          style={{ left: Math.min(Math.max(ax, 70), width - 70), top: ay - 60 >= 4 ? ay - 60 : ay + 16 }}
        >
          <strong>{formatMoney(activePoint.price)}</strong>
          <span>{isToday ? 'Hoy' : activePoint.isChange ? formatDate(activePoint.date) : `Desde ${formatDate(activePoint.date)}`}</span>
        </div>
      )}
    </div>
  );
}

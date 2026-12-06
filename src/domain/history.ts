/**
 * Historial de precios: arma la serie de precios en el tiempo y calcula variaciones.
 * No depende de la base de datos, para poder probarlo por separado.
 */
import { Dec, toDecimal, type Decimal } from './decimal';

export interface ChangeLike {
  oldPrice?: string;
  newPrice: string;
  changedAt: string;
}

export interface PricePoint {
  date: string;
  price: Decimal;
  /** true en los puntos donde hubo un cambio (no en el inicio ni en "hoy"). */
  isChange: boolean;
}

/**
 * Serie escalonada de un precio: empieza en la fecha de registro con el primer precio conocido,
 * sigue con cada cambio (en orden) y termina hoy con el precio actual.
 */
export function buildPriceSeries(
  changes: readonly ChangeLike[],
  currentPrice: string | undefined,
  since: string,
  now = new Date().toISOString(),
): PricePoint[] {
  const sorted = [...changes].sort((a, b) => a.changedAt.localeCompare(b.changedAt));
  const first = sorted[0];
  const initial = first ? first.oldPrice : currentPrice;
  const points: PricePoint[] = [];
  if (initial !== undefined) {
    points.push({ date: first && first.changedAt < since ? first.changedAt : since, price: toDecimal(initial), isChange: false });
  }
  for (const c of sorted) points.push({ date: c.changedAt, price: toDecimal(c.newPrice), isChange: true });
  const last = points.at(-1);
  if (last && now > last.date) points.push({ date: now, price: last.price, isChange: false });
  return points;
}

export interface Variation {
  difference: Decimal;
  /** Porcentaje con signo y 1 decimal; undefined si el precio anterior era 0 o no existía. */
  percent?: Decimal;
  direction: 'up' | 'down' | 'same';
}

export function variation(oldPrice: string | Decimal | undefined, newPrice: string | Decimal): Variation | undefined {
  if (oldPrice === undefined) return undefined;
  const from = typeof oldPrice === 'string' ? toDecimal(oldPrice) : oldPrice;
  const to = typeof newPrice === 'string' ? toDecimal(newPrice) : newPrice;
  const difference = to.minus(from);
  const percent = from.gt(0) ? difference.div(from).times(100).round(1) : undefined;
  return { difference, percent, direction: difference.gt(0) ? 'up' : difference.lt(0) ? 'down' : 'same' };
}

/** "+S/ 0.50 (+10.0 %)" o "−S/ 1.00 (−5.0 %)". */
export function formatVariation(v: Variation, money: (d: Decimal) => string): string {
  const sign = (d: Decimal) => (d.gt(0) ? '+' : d.lt(0) ? '−' : '');
  const pct = v.percent ? ` (${sign(v.percent)}${v.percent.abs().toFixed(1)} %)` : '';
  return `${sign(v.difference)}${money(v.difference.abs())}${pct}`;
}

export const PERIODS = [
  { key: '7', label: '7 días', days: 7 },
  { key: '30', label: '30 días', days: 30 },
  { key: '90', label: '90 días', days: 90 },
  { key: 'todo', label: 'Todo', days: undefined },
] as const;
export type PeriodKey = (typeof PERIODS)[number]['key'];

/** Fecha ISO desde la que empieza el periodo (undefined = todo). */
export function periodStart(key: PeriodKey, now = new Date()): string | undefined {
  const days = PERIODS.find((p) => p.key === key)?.days;
  return days === undefined ? undefined : new Date(now.getTime() - days * 86_400_000).toISOString();
}

export const ZERO = Dec(0);

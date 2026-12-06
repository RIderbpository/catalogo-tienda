/** Cálculos para mostrar un cambio de precio antes de confirmarlo. */
import { parseDecimal, toDecimal, type Decimal } from '../../domain/decimal';

/** A partir de este porcentaje (subida o bajada) se muestra un aviso adicional. */
export const LARGE_CHANGE_PERCENT = 30;

export interface PriceChangePreview {
  newPrice: Decimal;
  oldPrice?: Decimal;
  difference?: Decimal;
  /** Porcentaje con signo, redondeado a 1 decimal. Sin precio anterior (o en cero) no hay porcentaje. */
  percent?: Decimal;
  isLarge: boolean;
}

export function previewPriceChange(oldText: string | undefined, newText: string): PriceChangePreview | null {
  const newPrice = parseDecimal(newText);
  if (!newPrice || newPrice.lt(0)) return null;
  if (oldText === undefined) return { newPrice, isLarge: false };
  const oldPrice = toDecimal(oldText);
  const difference = newPrice.minus(oldPrice);
  const percent = oldPrice.gt(0) ? difference.div(oldPrice).times(100).round(1) : undefined;
  return { newPrice, oldPrice, difference, percent, isLarge: !!percent && percent.abs().gte(LARGE_CHANGE_PERCENT) };
}

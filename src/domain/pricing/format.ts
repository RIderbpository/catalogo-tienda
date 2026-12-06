/** Formato de importes en soles para mostrar en pantalla. */
import type { Decimal } from '../decimal';

export const CURRENCY_CODE = 'PEN';
export const CURRENCY_SYMBOL = 'S/';

/** "S/ 12.00". Con `decimals` mayor se muestran precios por gramo: "S/ 0.0120". */
export function formatMoney(value: Decimal, decimals = 2, symbol = CURRENCY_SYMBOL): string {
  const fixed = value.toFixed(decimals);
  const [int = '0', frac] = fixed.replace('-', '').split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${value.lt(0) ? '-' : ''}${symbol} ${grouped}${frac ? `.${frac}` : ''}`;
}

/** Valor exacto sin ceros sobrantes, con al menos 2 decimales: 0.012 → "0.012", 6 → "6.00". */
export function formatExact(value: Decimal, symbol = CURRENCY_SYMBOL): string {
  const plain = value.toFixed();
  const decimals = plain.includes('.') ? plain.split('.')[1]!.length : 0;
  return formatMoney(value, Math.max(2, decimals), symbol);
}

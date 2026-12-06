/**
 * Redondeo del importe a cobrar. Se aplica solo al resultado final, nunca a pasos intermedios.
 */
import { Dec, type Decimal } from '../decimal';

export type RoundingMode = 'centimo' | 'diez_centimos' | 'diez_centimos_arriba';

export const ROUNDING_LABEL: Record<RoundingMode, string> = {
  centimo: 'Al céntimo más cercano (S/ 3.996 → S/ 4.00)',
  diez_centimos: 'A los 10 céntimos más cercanos (S/ 3.94 → S/ 3.90)',
  diez_centimos_arriba: 'Siempre hacia arriba a 10 céntimos (S/ 3.91 → S/ 4.00)',
};

export const DEFAULT_ROUNDING: RoundingMode = 'centimo';

export interface RoundedAmount {
  /** Importe a cobrar. */
  value: Decimal;
  /** true si el importe difiere del valor exacto. La pantalla lo indica con "redondeado". */
  wasRounded: boolean;
}

const ROUND_HALF_UP = 1;
const ROUND_UP = 3;
const TEN = new Dec(10);

export function roundCharge(exact: Decimal, mode: RoundingMode = DEFAULT_ROUNDING): RoundedAmount {
  let value: Decimal;
  switch (mode) {
    case 'centimo':
      value = exact.round(2, ROUND_HALF_UP);
      break;
    case 'diez_centimos':
      value = exact.round(1, ROUND_HALF_UP);
      break;
    case 'diez_centimos_arriba':
      // Redondear hacia arriba en décimos: 3.91 → 4.0
      value = exact.times(TEN).round(0, ROUND_UP).div(TEN);
      break;
  }
  return { value, wasRounded: !value.eq(exact) };
}

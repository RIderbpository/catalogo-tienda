/**
 * Tabla de precios equivalentes que se muestra en la ficha del producto
 * (precio por 1 kg, ½ kg, ¼ kg, 100 g, 50 g, 10 g, 1 g…).
 */
import { calculatePrice, type PriceBase, type PriceResult } from './calculate';
import { getUnit, type Dimension } from './units';
import type { RoundingMode } from './rounding';

const STANDARD_QUANTITIES: Record<Exclude<Dimension, 'commercial'>, { quantity: string; unitCode: string; label: string }[]> = {
  mass: [
    { quantity: '1', unitCode: 'kg', label: '1 kg' },
    { quantity: '1', unitCode: 'half_kg', label: '½ kg' },
    { quantity: '1', unitCode: 'quarter_kg', label: '¼ kg' },
    { quantity: '100', unitCode: 'g', label: '100 g' },
    { quantity: '50', unitCode: 'g', label: '50 g' },
    { quantity: '10', unitCode: 'g', label: '10 g' },
    { quantity: '1', unitCode: 'g', label: '1 g' },
  ],
  volume: [
    { quantity: '1', unitCode: 'l', label: '1 L' },
    { quantity: '1', unitCode: 'half_l', label: '½ L' },
    { quantity: '1', unitCode: 'quarter_l', label: '¼ L' },
    { quantity: '100', unitCode: 'ml', label: '100 ml' },
    { quantity: '1', unitCode: 'ml', label: '1 ml' },
  ],
  count: [
    { quantity: '1', unitCode: 'unit', label: '1 unidad' },
    { quantity: '1', unitCode: 'half_dozen', label: '½ docena' },
    { quantity: '1', unitCode: 'dozen', label: '1 docena' },
  ],
};

export interface EquivalentRow {
  label: string;
  result: PriceResult;
}

/** Devuelve la tabla de equivalencias para un precio base. Vacía para unidades comerciales. */
export function equivalentPrices(base: PriceBase, rounding?: RoundingMode): EquivalentRow[] {
  const unit = getUnit(base.unitCode);
  if (!unit || unit.dimension === 'commercial') return [];
  return STANDARD_QUANTITIES[unit.dimension].flatMap(({ quantity, unitCode, label }) => {
    const result = calculatePrice(base, { quantity, unitCode }, { rounding });
    return result.ok ? [{ label, result }] : [];
  });
}

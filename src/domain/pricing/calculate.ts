/**
 * Cálculo automático de precios.
 *
 *   Precio = (Precio base / Cantidad base) × Cantidad solicitada
 *
 * Ambas cantidades se llevan primero a la unidad mínima de su dimensión (gramos, mililitros
 * o unidades). Todo con decimales exactos; solo el importe final se redondea.
 */
import { Dec, parseDecimal, type Decimal } from '../decimal';
import { BASE_UNIT_CODE, DIMENSION_LABEL, getUnit, type Dimension, type UnitDefinition } from './units';
import { roundCharge, type RoundingMode, DEFAULT_ROUNDING } from './rounding';

/** Precio registrado: "S/ 12.00 por 1 kg". */
export interface PriceBase {
  price: string;
  quantity: string;
  unitCode: string;
  /** Gramos por mililitro, solo si se conoce. Permite cruzar peso y volumen. */
  densityGPerMl?: string;
}

export interface QuantityRequest {
  quantity: string;
  unitCode: string;
}

export interface PriceResult {
  ok: true;
  /** Valor exacto, sin redondear. */
  exact: Decimal;
  /** Importe a cobrar según el criterio de redondeo. */
  charge: Decimal;
  wasRounded: boolean;
  /** Precio por gramo, mililitro o unidad (o por presentación, si es comercial). */
  unitPrice: Decimal;
  unitPriceUnitCode: string;
}

export type PriceErrorCode =
  | 'invalid_price'
  | 'invalid_base_quantity'
  | 'invalid_quantity'
  | 'unknown_unit'
  | 'incompatible_units';

export interface PriceError {
  ok: false;
  code: PriceErrorCode;
  message: string;
}

const fail = (code: PriceErrorCode, message: string): PriceError => ({ ok: false, code, message });

/** Cantidad expresada en la unidad mínima de su dimensión (g, ml o unidades). */
function toBaseAmount(quantity: Decimal, unit: UnitDefinition): Decimal {
  return unit.factor ? quantity.times(new Dec(unit.factor)) : quantity;
}

/** Indica si una cantidad pedida en `to` puede calcularse a partir de un precio en `from`. */
export function areUnitsCompatible(from: UnitDefinition, to: UnitDefinition, hasDensity: boolean): boolean {
  if (from.dimension === 'commercial' || to.dimension === 'commercial') return from.code === to.code;
  if (from.dimension === to.dimension) return true;
  const pair = new Set<Dimension>([from.dimension, to.dimension]);
  return hasDensity && pair.has('mass') && pair.has('volume');
}

export function calculatePrice(
  base: PriceBase,
  request: QuantityRequest,
  options: { rounding?: RoundingMode; customUnits?: readonly UnitDefinition[] } = {},
): PriceResult | PriceError {
  const price = parseDecimal(base.price);
  if (price === null || price.lt(0)) return fail('invalid_price', 'El precio registrado no es válido.');

  const baseQty = parseDecimal(base.quantity);
  if (baseQty === null || baseQty.lte(0)) {
    return fail('invalid_base_quantity', 'La cantidad del precio registrado debe ser mayor que cero.');
  }

  const qty = parseDecimal(request.quantity);
  if (qty === null || qty.lt(0)) return fail('invalid_quantity', 'Escribe una cantidad válida (por ejemplo 350).');

  const fromUnit = getUnit(base.unitCode, options.customUnits);
  const toUnit = getUnit(request.unitCode, options.customUnits);
  if (!fromUnit || !toUnit) return fail('unknown_unit', 'La unidad de medida no existe.');

  const density = base.densityGPerMl ? parseDecimal(base.densityGPerMl) : null;
  const hasDensity = density !== null && density.gt(0);

  if (!areUnitsCompatible(fromUnit, toUnit, hasDensity)) {
    return fail(
      'incompatible_units',
      `No se puede calcular ${toUnit.plural} a partir de un precio por ${fromUnit.name} ` +
        `(${DIMENSION_LABEL[toUnit.dimension]} y ${DIMENSION_LABEL[fromUnit.dimension]} no se convierten` +
        (fromUnit.dimension !== 'commercial' && toUnit.dimension !== 'commercial'
          ? ' sin una densidad registrada).'
          : ').'),
    );
  }

  let baseAmount = toBaseAmount(baseQty, fromUnit);
  let requestAmount = toBaseAmount(qty, toUnit);
  let unitPriceUnitCode = fromUnit.dimension === 'commercial' ? fromUnit.code : BASE_UNIT_CODE[fromUnit.dimension];

  // Cruce peso ↔ volumen con densidad: se expresa todo en gramos.
  if (fromUnit.dimension !== toUnit.dimension && density) {
    if (fromUnit.dimension === 'volume') baseAmount = baseAmount.times(density);
    if (toUnit.dimension === 'volume') requestAmount = requestAmount.times(density);
    unitPriceUnitCode = 'g';
  }

  const unitPrice = price.div(baseAmount);
  // Se multiplica antes de dividir para no perder precisión en divisiones periódicas (1/3…).
  const exact = price.times(requestAmount).div(baseAmount);
  const { value: charge, wasRounded } = roundCharge(exact, options.rounding ?? DEFAULT_ROUNDING);

  return { ok: true, exact, charge, wasRounded, unitPrice, unitPriceUnitCode };
}

/** Orden en que se ofrecen las unidades en la calculadora (las más usadas primero). */
const CALCULATOR_UNIT_ORDER = ['g', 'kg', 'half_kg', 'quarter_kg', 'ml', 'l', 'half_l', 'quarter_l', 'unit', 'half_dozen', 'dozen'];

/**
 * Unidades en las que se puede pedir un producto, según la unidad de su precio base.
 * Peso → g, kg, ½ kg, ¼ kg (y volumen si hay densidad). Conteo → unidad, docena, ½ docena.
 * Presentación comercial → solo la misma (por ejemplo, 3 paquetes).
 */
export function compatibleUnits(
  baseUnitCode: string,
  options: { hasDensity?: boolean; customUnits?: readonly UnitDefinition[] } = {},
): UnitDefinition[] {
  const base = getUnit(baseUnitCode, options.customUnits);
  if (!base) return [];
  if (base.dimension === 'commercial') return [base];
  return CALCULATOR_UNIT_ORDER.map((code) => getUnit(code)!).filter((unit) =>
    areUnitsCompatible(base, unit, options.hasDensity ?? false),
  );
}

/** Textos de precio para mostrar: "S/ 12.00" + "por kg", "por 5 kg", "por docena", "por bolsa". */
import { toDecimal } from '../decimal';
import { formatMoney } from './format';
import { getUnit, type UnitDefinition } from './units';

export interface PriceLabel {
  price: string;
  per: string;
}

export function unitQuantityLabel(quantity: string, unitCode: string, customUnits: readonly UnitDefinition[] = []): string {
  const unit = getUnit(unitCode, customUnits);
  if (!unit) return `${quantity} ${unitCode}`;
  const qty = toDecimal(quantity);
  const isOne = qty.eq(1);
  if (unit.dimension === 'mass' || unit.dimension === 'volume') {
    return isOne ? unit.symbol : `${qty.toFixed()} ${unit.symbol}`;
  }
  return isOne ? unit.name : `${qty.toFixed()} ${unit.plural}`;
}

export function priceLabel(
  p: { salePrice: string; quantity: string; unitCode: string },
  customUnits: readonly UnitDefinition[] = [],
): PriceLabel {
  return {
    price: formatMoney(toDecimal(p.salePrice)),
    per: `por ${unitQuantityLabel(p.quantity, p.unitCode, customUnits)}`,
  };
}

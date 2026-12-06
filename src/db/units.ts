import type { CatalogDB } from './database';
import type { UnitDefinition } from '../domain/pricing/units';

/** Unidades comerciales creadas por la usuaria, en el formato del módulo de precios. */
export async function customUnitDefinitions(db: CatalogDB): Promise<UnitDefinition[]> {
  const units = await db.customUnits.toArray();
  return units.map((u) => ({ code: u.code, name: u.name, plural: u.plural, symbol: u.symbol, dimension: 'commercial' }));
}

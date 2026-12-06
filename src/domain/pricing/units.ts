/**
 * Unidades de medida.
 *
 * Cada unidad pertenece a una dimensión. Solo se convierten unidades de la misma dimensión:
 * masa con masa (todo se lleva a gramos), volumen con volumen (a mililitros) y conteo con
 * conteo (a unidades). Masa y volumen solo se cruzan si el producto tiene densidad registrada.
 * Las unidades comerciales (paquete, caja…) no se convierten: cada presentación tiene su precio.
 */
export type Dimension = 'mass' | 'volume' | 'count' | 'commercial';

export interface UnitDefinition {
  code: string;
  name: string; // singular, para mostrar: "kilogramo"
  plural: string;
  symbol: string; // abreviatura: "kg"
  dimension: Dimension;
  /** Cuántas unidades base (g, ml o unidades) contiene. No aplica a unidades comerciales. */
  factor?: string;
}

const u = (code: string, name: string, plural: string, symbol: string, dimension: Dimension, factor?: string) =>
  ({ code, name, plural, symbol, dimension, factor }) satisfies UnitDefinition;

/** Unidades incluidas en la app. Las comerciales adicionales las crea la usuaria (Etapa 9). */
export const BUILTIN_UNITS = [
  u('kg', 'kilogramo', 'kilogramos', 'kg', 'mass', '1000'),
  u('half_kg', 'medio kilogramo', 'medios kilogramos', '½ kg', 'mass', '500'),
  u('quarter_kg', 'cuarto de kilogramo', 'cuartos de kilogramo', '¼ kg', 'mass', '250'),
  u('g', 'gramo', 'gramos', 'g', 'mass', '1'),
  u('mg', 'miligramo', 'miligramos', 'mg', 'mass', '0.001'),
  u('l', 'litro', 'litros', 'L', 'volume', '1000'),
  u('half_l', 'medio litro', 'medios litros', '½ L', 'volume', '500'),
  u('quarter_l', 'cuarto de litro', 'cuartos de litro', '¼ L', 'volume', '250'),
  u('ml', 'mililitro', 'mililitros', 'ml', 'volume', '1'),
  u('unit', 'unidad', 'unidades', 'u', 'count', '1'),
  u('dozen', 'docena', 'docenas', 'doc.', 'count', '12'),
  u('half_dozen', 'media docena', 'medias docenas', '½ doc.', 'count', '6'),
  u('package', 'paquete', 'paquetes', 'paq.', 'commercial'),
  u('bag', 'bolsa', 'bolsas', 'bolsa', 'commercial'),
  u('sack', 'saco', 'sacos', 'saco', 'commercial'),
  u('box', 'caja', 'cajas', 'caja', 'commercial'),
  u('bottle', 'botella', 'botellas', 'bot.', 'commercial'),
  u('can', 'lata', 'latas', 'lata', 'commercial'),
  u('tray', 'bandeja', 'bandejas', 'band.', 'commercial'),
  u('other', 'otro', 'otros', 'otro', 'commercial'),
] as const satisfies readonly UnitDefinition[];

export type BuiltinUnitCode = (typeof BUILTIN_UNITS)[number]['code'];

const byCode = new Map<string, UnitDefinition>(BUILTIN_UNITS.map((unit) => [unit.code, unit]));

/** Busca una unidad por su código. Acepta unidades personalizadas adicionales. */
export function getUnit(code: string, extra: readonly UnitDefinition[] = []): UnitDefinition | undefined {
  return byCode.get(code) ?? extra.find((unit) => unit.code === code);
}

export const DIMENSION_LABEL: Record<Dimension, string> = {
  mass: 'peso',
  volume: 'volumen',
  count: 'cantidad',
  commercial: 'presentación comercial',
};

/** Unidad base en la que se expresa el precio unitario de cada dimensión. */
export const BASE_UNIT_CODE: Record<Exclude<Dimension, 'commercial'>, BuiltinUnitCode> = {
  mass: 'g',
  volume: 'ml',
  count: 'unit',
};

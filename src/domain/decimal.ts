/**
 * Números decimales exactos para dinero y cantidades.
 *
 * JavaScript calcula 0.1 + 0.2 = 0.30000000000000004. Para precios eso no sirve, así que
 * todos los cálculos usan big.js, que trabaja en base 10 sin errores de redondeo.
 * Los importes se guardan como texto ("12.50") y se convierten con `toDecimal`.
 */
import BigFactory, { type Big } from 'big.js';

/** Constructor propio, para no cambiar la configuración global de big.js. */
export const Dec = BigFactory();
Dec.DP = 20; // decimales en divisiones (más que suficientes: nunca se redondea un paso intermedio)
Dec.RM = 1; // redondeo "mitad hacia arriba" (2.345 → 2.35), el habitual en comercio

export type Decimal = Big;

/**
 * Convierte texto escrito por la usuaria en un número exacto.
 * Acepta coma o punto decimal ("3,50" o "3.50") y espacios. Devuelve null si no es un número.
 */
export function parseDecimal(input: string | number): Decimal | null {
  const text = String(input).trim().replace(/\s+/g, '').replace(',', '.');
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(text)) return null;
  return new Dec(text);
}

/** Convierte un valor guardado (texto) en decimal. Lanza error si el dato está dañado. */
export function toDecimal(stored: string): Decimal {
  const value = parseDecimal(stored);
  if (value === null) throw new Error(`Valor decimal inválido: "${stored}"`);
  return value;
}

/** Forma canónica para guardar: sin ceros sobrantes ni notación científica. */
export function toStorage(value: Decimal): string {
  return value.toFixed();
}

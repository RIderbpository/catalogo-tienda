/**
 * Pruebas del cálculo de precios. Los valores esperados se calcularon a mano
 * (ver documento de análisis) y una prueba adicional los compara con un cálculo
 * independiente en números enteros.
 */
import { describe, expect, it } from 'vitest';
import {
  Dec,
  calculatePrice,
  compatibleUnits,
  equivalentPrices,
  formatExact,
  formatMoney,
  parseDecimal,
  roundCharge,
  type PriceBase,
} from '../../src/domain/pricing';

const ARROZ: PriceBase = { price: '12.00', quantity: '1', unitCode: 'kg' }; // dato ficticio
const AZUCAR: PriceBase = { price: '5.00', quantity: '1', unitCode: 'kg' }; // dato ficticio

function ok(base: PriceBase, quantity: string, unitCode: string, rounding?: Parameters<typeof roundCharge>[1]) {
  const result = calculatePrice(base, { quantity, unitCode }, { rounding });
  if (!result.ok) throw new Error(result.message);
  return result;
}

describe('fórmula general (arroz a S/ 12.00 por kg)', () => {
  it.each([
    ['1', 'g', '0.012', '0.01', true],
    ['10', 'g', '0.12', '0.12', false],
    ['50', 'g', '0.6', '0.60', false],
    ['100', 'g', '1.2', '1.20', false],
    ['250', 'g', '3', '3.00', false],
    ['333', 'g', '3.996', '4.00', true],
    ['350', 'g', '4.2', '4.20', false],
    ['500', 'g', '6', '6.00', false],
    ['750', 'g', '9', '9.00', false],
    ['1000', 'g', '12', '12.00', false],
  ])('%s %s → exacto %s, cobrar %s', (qty, unit, exact, charge, rounded) => {
    const r = ok(ARROZ, qty, unit);
    expect(r.exact.toFixed()).toBe(exact);
    expect(r.charge.toFixed(2)).toBe(charge);
    expect(r.wasRounded).toBe(rounded);
  });

  it('medio y cuarto de kilo', () => {
    expect(ok(ARROZ, '1', 'half_kg').charge.toFixed(2)).toBe('6.00');
    expect(ok(ARROZ, '1', 'quarter_kg').charge.toFixed(2)).toBe('3.00');
    expect(ok(ARROZ, '2.5', 'kg').charge.toFixed(2)).toBe('30.00');
  });

  it('precio por gramo con 4 decimales', () => {
    const r = ok(ARROZ, '1', 'g');
    expect(r.unitPriceUnitCode).toBe('g');
    expect(formatMoney(r.unitPrice, 4)).toBe('S/ 0.0120');
  });

  it('miligramos', () => {
    expect(ok(ARROZ, '500', 'mg').exact.toFixed()).toBe('0.006');
  });
});

describe('ejemplo del azúcar', () => {
  it('350 g a S/ 5.00 por kg = S/ 1.75', () => {
    const r = ok(AZUCAR, '350', 'g');
    expect(r.charge.toFixed(2)).toBe('1.75');
    expect(r.wasRounded).toBe(false);
  });
});

describe('precio base que no es 1 unidad', () => {
  it('bolsa de 5 kg a S/ 22.50: 1 kg = S/ 4.50', () => {
    expect(ok({ price: '22.50', quantity: '5', unitCode: 'kg' }, '1', 'kg').charge.toFixed(2)).toBe('4.50');
  });
  it('división periódica sin perder precisión: S/ 10 por 3 kg, pedir 3 kg da S/ 10.00 exacto', () => {
    const r = ok({ price: '10', quantity: '3', unitCode: 'kg' }, '3000', 'g');
    expect(r.exact.toFixed()).toBe('10');
    expect(r.wasRounded).toBe(false);
  });
});

describe('volumen', () => {
  const ACEITE: PriceBase = { price: '10.00', quantity: '1', unitCode: 'l' };
  it('medio litro, cuarto y mililitros', () => {
    expect(ok(ACEITE, '1', 'half_l').charge.toFixed(2)).toBe('5.00');
    expect(ok(ACEITE, '1', 'quarter_l').charge.toFixed(2)).toBe('2.50');
    expect(ok(ACEITE, '200', 'ml').charge.toFixed(2)).toBe('2.00');
  });
});

describe('unidades y docenas', () => {
  const HUEVO: PriceBase = { price: '0.60', quantity: '1', unitCode: 'unit' };
  it('docena y media docena calculadas desde la unidad', () => {
    expect(ok(HUEVO, '1', 'dozen').charge.toFixed(2)).toBe('7.20');
    expect(ok(HUEVO, '1', 'half_dozen').charge.toFixed(2)).toBe('3.60');
    expect(ok(HUEVO, '15', 'unit').charge.toFixed(2)).toBe('9.00');
  });
  it('unidad calculada desde la docena', () => {
    expect(ok({ price: '7.00', quantity: '1', unitCode: 'dozen' }, '1', 'unit').exact.toFixed()).toBe(
      new Dec(7).div(12).toFixed(),
    );
  });
});

describe('unidades comerciales', () => {
  const GALLETAS: PriceBase = { price: '6.50', quantity: '1', unitCode: 'package' };
  it('varios paquetes', () => {
    expect(ok(GALLETAS, '3', 'package').charge.toFixed(2)).toBe('19.50');
  });
  it('sacos y cajas: precio por empaque completo', () => {
    expect(ok({ price: '150.00', quantity: '1', unitCode: 'sack' }, '3', 'sack').charge.toFixed(2)).toBe('450.00');
    expect(ok({ price: '96.00', quantity: '1', unitCode: 'box' }, '2', 'box').charge.toFixed(2)).toBe('192.00');
  });
  it('docenas y unidades se convierten', () => {
    expect(ok({ price: '7.00', quantity: '1', unitCode: 'dozen' }, '6', 'unit').charge.toFixed(2)).toBe('3.50');
  });
  it('no se convierten a otras unidades', () => {
    const r = calculatePrice(GALLETAS, { quantity: '1', unitCode: 'box' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe('incompatible_units');
  });
});

describe('masa y volumen', () => {
  const ACEITE: PriceBase = { price: '10.00', quantity: '1', unitCode: 'l' };
  it('no se mezclan sin densidad', () => {
    const r = calculatePrice(ACEITE, { quantity: '500', unitCode: 'g' });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.code).toBe('incompatible_units');
      expect(r.message).toContain('densidad');
    }
  });
  it('se convierten con densidad registrada (0.92 g/ml)', () => {
    // 460 g ÷ 0.92 g/ml = 500 ml = medio litro = S/ 5.00
    const r = ok({ ...ACEITE, densityGPerMl: '0.92' }, '460', 'g');
    expect(r.charge.toFixed(2)).toBe('5.00');
  });
  it('peso a conteo nunca es compatible', () => {
    expect(calculatePrice(ARROZ, { quantity: '1', unitCode: 'unit' }).ok).toBe(false);
  });
});

describe('validación de datos', () => {
  it.each([
    [{ ...ARROZ, price: 'abc' }, '1', 'invalid_price'],
    [{ ...ARROZ, price: '-1' }, '1', 'invalid_price'],
    [{ ...ARROZ, quantity: '0' }, '1', 'invalid_base_quantity'],
    [ARROZ, '-5', 'invalid_quantity'],
    [ARROZ, '', 'invalid_quantity'],
    [{ ...ARROZ, unitCode: 'xx' }, '1', 'unknown_unit'],
  ])('rechaza datos inválidos (%#)', (base, qty, code) => {
    const r = calculatePrice(base, { quantity: qty, unitCode: 'g' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe(code);
  });

  it('acepta coma decimal', () => {
    expect(parseDecimal('3,50')?.toFixed(2)).toBe('3.50');
    expect(ok(ARROZ, '0,5', 'kg').charge.toFixed(2)).toBe('6.00');
  });

  it('cantidad cero da S/ 0.00', () => {
    expect(ok(ARROZ, '0', 'g').charge.toFixed(2)).toBe('0.00');
  });
});

describe('sin errores de punto flotante', () => {
  it('0.1 + 0.2 = 0.3 exacto', () => {
    expect(new Dec('0.1').plus('0.2').toFixed()).toBe('0.3');
  });
  it('S/ 0.10 por gramo × 3 g = S/ 0.30 exacto', () => {
    expect(ok({ price: '0.1', quantity: '1', unitCode: 'g' }, '3', 'g').exact.toFixed()).toBe('0.3');
  });
});

describe('criterios de redondeo', () => {
  it.each([
    ['3.996', 'centimo', '4', true],
    ['3.994', 'centimo', '3.99', true],
    ['3.995', 'centimo', '4', true],
    ['3.94', 'diez_centimos', '3.9', true],
    ['3.95', 'diez_centimos', '4', true],
    ['3.91', 'diez_centimos_arriba', '4', true],
    ['3.90', 'diez_centimos_arriba', '3.9', false],
    ['4.20', 'centimo', '4.2', false],
  ] as const)('%s con %s → %s', (value, mode, expected, rounded) => {
    const r = roundCharge(new Dec(value), mode);
    expect(r.value.toFixed()).toBe(expected);
    expect(r.wasRounded).toBe(rounded);
  });
});

describe('tabla de equivalencias de la ficha', () => {
  it('peso: 7 filas desde 1 kg hasta 1 g', () => {
    const rows = equivalentPrices(ARROZ);
    expect(rows.map((r) => [r.label, r.result.charge.toFixed(2)])).toEqual([
      ['1 kg', '12.00'],
      ['½ kg', '6.00'],
      ['¼ kg', '3.00'],
      ['100 g', '1.20'],
      ['50 g', '0.60'],
      ['10 g', '0.12'],
      ['1 g', '0.01'],
    ]);
  });
  it('presentaciones comerciales no tienen tabla', () => {
    expect(equivalentPrices({ price: '6.50', quantity: '1', unitCode: 'package' })).toEqual([]);
  });
});

describe('formato en soles', () => {
  it('formatea con símbolo y separador de miles', () => {
    expect(formatMoney(new Dec('1234.5'))).toBe('S/ 1,234.50');
    expect(formatExact(new Dec('0.012'))).toBe('S/ 0.012');
    expect(formatExact(new Dec('6'))).toBe('S/ 6.00');
  });
});

describe('verificación independiente con números enteros', () => {
  // Cálculo de referencia sin decimales: céntimos × gramos con BigInt, redondeo mitad hacia arriba.
  function reference(priceCents: number, baseGrams: number, grams: number): string {
    const num = BigInt(priceCents) * BigInt(grams);
    const den = BigInt(baseGrams);
    const cents = (num * 2n + den) / (den * 2n); // redondeo al céntimo más cercano
    const s = cents.toString().padStart(3, '0');
    return `${s.slice(0, -2)}.${s.slice(-2)}`;
  }

  it('coincide en 2,000 combinaciones de precio, cantidad base y cantidad pedida', () => {
    let seed = 7;
    const rand = (max: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return (seed % max) + 1;
    };
    for (let i = 0; i < 2000; i++) {
      const priceCents = rand(50000);
      const baseGrams = rand(5000);
      const grams = rand(20000);
      const base: PriceBase = { price: (priceCents / 100).toFixed(2), quantity: String(baseGrams), unitCode: 'g' };
      const r = ok(base, String(grams), 'g');
      expect(r.charge.toFixed(2), `${base.price} por ${baseGrams} g, pedir ${grams} g`).toBe(
        reference(priceCents, baseGrams, grams),
      );
    }
  });
});

describe('unidades que ofrece la calculadora', () => {
  const codes = (base: string, hasDensity = false) =>
    compatibleUnits(base, { hasDensity }).map((u) => u.code);
  it('peso: gramos, kilo, medio y cuarto', () => {
    expect(codes('kg')).toEqual(['g', 'kg', 'half_kg', 'quarter_kg']);
  });
  it('volumen: mililitros, litro, medio y cuarto', () => {
    expect(codes('l')).toEqual(['ml', 'l', 'half_l', 'quarter_l']);
  });
  it('con densidad, peso y volumen juntos', () => {
    expect(codes('l', true)).toEqual(['g', 'kg', 'half_kg', 'quarter_kg', 'ml', 'l', 'half_l', 'quarter_l']);
  });
  it('conteo: unidad, media docena y docena', () => {
    expect(codes('dozen')).toEqual(['unit', 'half_dozen', 'dozen']);
  });
  it('presentación comercial: solo la misma', () => {
    expect(codes('package')).toEqual(['package']);
  });
});

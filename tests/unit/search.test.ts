/** Pruebas del buscador con productos ficticios. */
import { describe, expect, it } from 'vitest';
import { buildSearchIndex, editDistance, search, type SearchableProduct } from '../../src/domain/search';

const PRODUCTS: SearchableProduct[] = [
  { id: 'arroz', name: 'Arroz extra', brand: 'Costeñito', categoryName: 'Arroz', synonyms: ['arros'] },
  { id: 'arroz-int', name: 'Arroz integral', brand: 'Paisana', categoryName: 'Arroz' },
  { id: 'azucar', name: 'Azúcar rubia', brand: 'Cartavio', categoryName: 'Azúcar', code: 'AZ-01' },
  { id: 'lentejas', name: 'Lentejas', categoryName: 'Granos y menestras' },
  { id: 'aceite', name: 'Aceite vegetal', brand: 'Primor', categoryName: 'Aceites' },
  { id: 'leche', name: 'Leche evaporada', brand: 'Gloria', categoryName: 'Lácteos', synonyms: ['leche de tarro'] },
  { id: 'pina', name: 'Piña golden', categoryName: 'Frutas' },
  { id: 'galleta', name: 'Galletas de soda', brand: 'Field', categoryName: 'Galletas', subcategoryName: 'Saladas' },
];

const index = buildSearchIndex(PRODUCTS);
const ids = (q: string) => search(index, q).map((h) => h.item.id);

describe('búsqueda parcial y sin distinguir mayúsculas', () => {
  it('ARRO encuentra los arroces', () => {
    expect(ids('ARRO')).toEqual(['arroz', 'arroz-int']);
  });
  it('resultados mientras se escribe: A, AR, ARR…', () => {
    expect(ids('a').length).toBeGreaterThan(2);
    expect(ids('arr')).toEqual(['arroz', 'arroz-int']);
  });
  it('sin tildes encuentra con tildes y viceversa', () => {
    expect(ids('azucar')).toEqual(['azucar']);
    expect(ids('LÁCTEOS')).toEqual(['leche']);
  });
  it('la ñ se respeta y también se tolera escribirla como n', () => {
    expect(ids('piña')).toEqual(['pina']);
    expect(ids('pina')).toEqual(['pina']);
  });
  it('espacios de más no importan', () => {
    expect(ids('   aceite   ')).toEqual(['aceite']);
  });
});

describe('campos de búsqueda', () => {
  it('por marca', () => expect(ids('gloria')).toEqual(['leche']));
  it('por categoría', () => expect(ids('menestras')).toEqual(['lentejas']));
  it('por subcategoría', () => expect(ids('saladas')).toEqual(['galleta']));
  it('por código interno', () => expect(ids('az-01')).toEqual(['azucar']));
  it('por sinónimo', () => expect(ids('tarro')).toEqual(['leche']));
});

describe('tolerancia a errores de escritura', () => {
  it.each([
    ['lentjas', 'lentejas'],
    ['lenteja', 'lentejas'],
    ['azucr', 'azucar'],
    ['aceyte', 'aceite'],
    ['galetas', 'galleta'],
    ['evaporda', 'leche'],
  ])('"%s" encuentra %s', (query, id) => {
    expect(ids(query)[0]).toBe(id);
  });
  it('palabras cortas no se corrigen (evita resultados absurdos)', () => {
    expect(ids('xyz')).toEqual([]);
  });
});

describe('varias palabras', () => {
  it('cada palabra debe aparecer', () => {
    expect(ids('arroz integral')).toEqual(['arroz-int']);
    expect(ids('aceite veg')).toEqual(['aceite']);
    expect(ids('arroz gloria')).toEqual([]);
  });
});

describe('orden de los resultados', () => {
  it('primero las coincidencias en el nombre que en la categoría o marca', () => {
    const list = [
      { id: 'cat', name: 'Producto X', categoryName: 'Arroz' },
      { id: 'name', name: 'Arroz con leche', categoryName: 'Postres' },
    ];
    expect(search(buildSearchIndex(list), 'arroz').map((h) => h.item.id)).toEqual(['name', 'cat']);
  });
  it('el código exacto va primero', () => {
    const list = [
      { id: 'a', name: 'A100 limpiador' },
      { id: 'b', name: 'Otro', code: 'A100' },
    ];
    expect(search(buildSearchIndex(list), 'a100')[0]?.item.id).toBe('b');
  });
});

describe('sin resultados', () => {
  it('devuelve lista vacía', () => {
    expect(ids('chocolate')).toEqual([]);
    expect(ids('')).toEqual([]);
  });
});

describe('distancia de edición', () => {
  it.each([
    ['casa', 'casa', 0],
    ['casa', 'cosa', 1],
    ['casa', 'csaa', 1],
    ['casa', 'cas', 1],
    ['lentejas', 'lentjas', 1],
  ])('%s ↔ %s = %i', (a, b, d) => expect(editDistance(a, b)).toBe(d));
});

describe('rendimiento', () => {
  it('busca en 5,000 productos con un error de escritura en menos de medio segundo', () => {
    const many = Array.from({ length: 5000 }, (_, i) => ({ id: String(i), name: `Producto ${i} marca${i % 50}`, categoryName: `Categoria ${i % 20}` }));
    const big = buildSearchIndex(many);
    const start = performance.now();
    search(big, 'prodcto 42');
    // Límite holgado: los servidores de pruebas de GitHub son más lentos que un iPhone reciente.
    expect(performance.now() - start).toBeLessThan(500);
  });
});

/**
 * Buscador de productos.
 *
 * Busca en nombre, sinónimos, código interno, marca, categoría y subcategoría.
 * - No distingue mayúsculas, minúsculas ni tildes ("AZUCAR" encuentra "Azúcar").
 * - Acepta partes de palabras ("ARRO" encuentra "Arroz").
 * - Tolera pequeños errores de escritura ("lentjas" encuentra "Lentejas").
 * - Con varias palabras, cada una debe aparecer en algún campo ("aceite veg").
 * Los resultados se ordenan por relevancia: primero coincidencias en el nombre.
 *
 * Se implementa aquí, sin librerías, porque el catálogo de una tienda cabe en memoria
 * y así el comportamiento es predecible y fácil de probar.
 */
import { normalizeText } from './text';

export interface SearchableProduct {
  id: string;
  name: string;
  synonyms?: string[];
  code?: string;
  brand?: string;
  categoryName?: string;
  subcategoryName?: string;
}

export interface SearchHit<T> {
  item: T;
  score: number;
  /** Campo donde se encontró la mejor coincidencia, para explicar el resultado. */
  matchedIn: MatchField;
}

export type MatchField = 'name' | 'synonym' | 'code' | 'brand' | 'category';

const FIELD_WEIGHT: Record<MatchField, number> = {
  name: 10,
  code: 9,
  synonym: 8,
  brand: 6,
  category: 4,
};

/** Distancia de edición (Damerau-Levenshtein simplificada): letras cambiadas, faltantes, sobrantes o invertidas. */
export function editDistance(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const rows = a.length + 1;
  const cols = b.length + 1;
  const d: number[][] = Array.from({ length: rows }, (_, i) => Array.from({ length: cols }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i < rows; i++) {
    let rowMin = Infinity;
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2]![j - 2]! + 1);
      d[i]![j] = v;
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
  }
  return d[a.length]![b.length]!;
}

/** Errores de escritura permitidos según el largo de la palabra buscada. */
function allowedTypos(token: string): number {
  // Palabras de 4 letras o menos no se corrigen: "arro" encontraría "tarro".
  if (token.length < 5) return 0;
  if (token.length < 8) return 1;
  return 2;
}

/** Texto para comparar: normalizado y con ñ = n, porque muchos teclados la omiten ("pina" = "piña"). */
const prepare = (text: string) => normalizeText(text).replace(/ñ/g, 'n');

/**
 * Qué tan bien coincide una palabra buscada con un texto (0 = nada, 1 = exacto).
 * `anywhere`: permite encontrarla en medio de una palabra (solo en nombre y código,
 * para que "arro" no traiga "leche de tarro").
 */
function tokenScore(token: string, text: string, anywhere: boolean): number {
  if (!text) return 0;
  if (text === token) return 1;
  const words = text.split(' ');
  if (words.includes(token)) return 0.95;
  if (text.startsWith(token)) return 0.9;
  if (words.some((w) => w.startsWith(token))) return 0.8;
  if (anywhere && text.includes(token)) return 0.6;
  const typos = allowedTypos(token);
  if (typos > 0) {
    for (const w of words) {
      // Compara con la palabra completa o con su comienzo (para búsquedas parciales con error).
      if (editDistance(token, w, typos) <= typos) return 0.5;
      if (w.length > token.length && editDistance(token, w.slice(0, token.length), typos) <= typos) return 0.4;
    }
  }
  return 0;
}

interface PreparedProduct<T> {
  item: T;
  fields: [MatchField, string][];
}

/** Prepara el índice una vez (texto normalizado), para buscar rápido mientras se escribe. */
export function buildSearchIndex<T extends SearchableProduct>(items: T[]): PreparedProduct<T>[] {
  return items.map((item) => {
    const fields: [MatchField, string][] = [['name', prepare(item.name)]];
    for (const s of item.synonyms ?? []) fields.push(['synonym', prepare(s)]);
    if (item.code) fields.push(['code', prepare(item.code)]);
    if (item.brand) fields.push(['brand', prepare(item.brand)]);
    if (item.categoryName) fields.push(['category', prepare(item.categoryName)]);
    if (item.subcategoryName) fields.push(['category', prepare(item.subcategoryName)]);
    return { item, fields };
  });
}

export function search<T extends SearchableProduct>(index: PreparedProduct<T>[], query: string, limit = 100): SearchHit<T>[] {
  const q = prepare(query);
  if (!q) return [];
  const tokens = q.split(' ');
  const hits: SearchHit<T>[] = [];

  for (const { item, fields } of index) {
    let total = 0;
    let bestField: MatchField = 'name';
    let bestFieldScore = 0;
    let allTokensFound = true;

    for (const token of tokens) {
      let best = 0;
      for (const [field, text] of fields) {
        // Un código interno exacto es la coincidencia más fuerte posible.
        const s = field === 'code' && text === token ? 30 : tokenScore(token, text, field === 'name' || field === 'code') * FIELD_WEIGHT[field];
        if (s > best) best = s;
        if (s > bestFieldScore) {
          bestFieldScore = s;
          bestField = field;
        }
      }
      if (best === 0) {
        allTokensFound = false;
        break;
      }
      total += best;
    }

    if (allTokensFound) {
      // Bonificación si toda la búsqueda coincide con el comienzo del nombre.
      const name = fields[0]![1];
      if (name.startsWith(q)) total += 5;
      hits.push({ item, score: total, matchedIn: bestField });
    }
  }

  return hits
    .sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name, 'es'))
    .slice(0, limit);
}

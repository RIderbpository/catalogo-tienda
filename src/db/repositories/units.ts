/**
 * Unidades comerciales propias (por ejemplo "fardo", "sixpack", "tira"). Las unidades de peso,
 * volumen y conteo vienen incluidas y no se modifican. Una unidad en uso no se puede eliminar.
 */
import type { CatalogDB } from '../database';
import type { CustomUnit } from '../types';
import { DataError } from '../errors';
import { newId, nowISO } from '../util';
import { normalizeText } from '../../domain/text';
import { BUILTIN_UNITS } from '../../domain/pricing/units';

export interface CustomUnitInput {
  name: string;
  plural?: string;
  symbol?: string;
}

const clean = (text: string | undefined) => (text ?? '').trim().replace(/\s+/g, ' ');

/** Plural simple en español: "fardo" → "fardos", "tira" → "tiras", "atado" → "atados", "rollo"… */
export function spanishPlural(name: string): string {
  if (!name) return name;
  if (/[aeiouáéó]$/i.test(name)) return `${name}s`;
  if (/z$/i.test(name)) return `${name.slice(0, -1)}ces`;
  return `${name}es`;
}

export async function listCustomUnits(db: CatalogDB): Promise<CustomUnit[]> {
  return (await db.customUnits.toArray()).sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

export async function createCustomUnit(db: CatalogDB, input: CustomUnitInput): Promise<CustomUnit> {
  const name = clean(input.name).toLowerCase();
  if (!name) throw new DataError('validation', 'Escribe el nombre de la unidad.', { name: 'Obligatorio' });
  if (name.length > 30) throw new DataError('validation', 'El nombre es muy largo (máximo 30 letras).', { name: 'Muy largo' });
  const key = normalizeText(name);
  const builtin = BUILTIN_UNITS.find((u) => normalizeText(u.name) === key || normalizeText(u.plural) === key);
  if (builtin) throw new DataError('duplicate_unit', `La unidad «${builtin.name}» ya viene incluida.`, { name: 'Ya existe' });

  return db.transaction('rw', db.customUnits, async () => {
    const existing = await db.customUnits.where('nameNormalized').equals(key).first();
    if (existing) throw new DataError('duplicate_unit', `Ya existe la unidad «${existing.name}».`, { name: 'Ya existe' });
    let code = `c_${key.replace(/[^a-z0-9ñ]+/g, '_')}`;
    for (let n = 2; await db.customUnits.where('code').equals(code).first(); n++) code = `c_${key}_${n}`;
    const unit: CustomUnit = {
      id: newId(),
      code,
      name,
      nameNormalized: key,
      plural: clean(input.plural).toLowerCase() || spanishPlural(name),
      symbol: clean(input.symbol) || name,
      createdAt: nowISO(),
    };
    await db.customUnits.add(unit);
    return unit;
  });
}

/** Cuántas presentaciones usan la unidad. */
export async function customUnitUsage(db: CatalogDB, code: string): Promise<number> {
  return db.presentations.filter((p) => p.unitCode === code).count();
}

export async function deleteCustomUnit(db: CatalogDB, id: string): Promise<void> {
  await db.transaction('rw', db.customUnits, db.presentations, async () => {
    const unit = await db.customUnits.get(id);
    if (!unit) throw new DataError('not_found', 'La unidad no existe.');
    const used = await customUnitUsage(db, unit.code);
    if (used > 0) {
      throw new DataError('validation', `La unidad «${unit.name}» la usan ${used} presentación(es). Cámbialas antes de eliminarla.`);
    }
    await db.customUnits.delete(id);
  });
}

/** Categorías y subcategorías: crear, renombrar, ordenar y eliminar con seguridad. */
import type { CatalogDB } from '../database';
import type { Category } from '../types';
import { DataError } from '../errors';
import { newId, nowISO, optionalText } from '../util';
import { normalizeText } from '../../domain/text';

export interface CategoryInput {
  name: string;
  parentId?: string;
  icon?: string;
  color?: string;
}

function validateName(name: string): string {
  const clean = name.trim().replace(/\s+/g, ' ');
  if (!clean) throw new DataError('validation', 'Escribe el nombre de la categoría.', { name: 'Obligatorio' });
  if (clean.length > 60) throw new DataError('validation', 'El nombre es muy largo (máximo 60 letras).', { name: 'Muy largo' });
  return clean;
}

async function assertUniqueName(db: CatalogDB, name: string, exceptId?: string) {
  const existing = await db.categories.where('nameNormalized').equals(normalizeText(name)).first();
  if (existing && existing.id !== exceptId) {
    throw new DataError('duplicate_category', `Ya existe la categoría «${existing.name}».`, { name: 'Ya existe' });
  }
}

/** Categorías principales y subcategorías, en el orden elegido. */
export async function listCategories(db: CatalogDB): Promise<Category[]> {
  return db.categories.orderBy('sortOrder').toArray();
}

export async function createCategory(db: CatalogDB, input: CategoryInput, options: { isSeed?: boolean } = {}): Promise<Category> {
  const name = validateName(input.name);
  return db.transaction('rw', db.categories, async () => {
    await assertUniqueName(db, name);
    if (input.parentId && !(await db.categories.get(input.parentId))) {
      throw new DataError('not_found', 'La categoría principal no existe.');
    }
    const last = await db.categories.orderBy('sortOrder').last();
    const now = nowISO();
    const category: Category = {
      id: newId(),
      name,
      nameNormalized: normalizeText(name),
      parentId: input.parentId,
      icon: optionalText(input.icon),
      color: optionalText(input.color),
      sortOrder: (last?.sortOrder ?? 0) + 1,
      isSeed: options.isSeed ?? false,
      createdAt: now,
      updatedAt: now,
    };
    await db.categories.add(category);
    return category;
  });
}

export async function updateCategory(db: CatalogDB, id: string, input: Partial<CategoryInput>): Promise<Category> {
  return db.transaction('rw', db.categories, async () => {
    const current = await db.categories.get(id);
    if (!current) throw new DataError('not_found', 'La categoría no existe.');
    const name = input.name !== undefined ? validateName(input.name) : current.name;
    await assertUniqueName(db, name, id);
    if (input.parentId === id) throw new DataError('validation', 'Una categoría no puede estar dentro de sí misma.');
    const next: Category = {
      ...current,
      ...input,
      name,
      nameNormalized: normalizeText(name),
      updatedAt: nowISO(),
    };
    await db.categories.put(next);
    return next;
  });
}

/** Guarda el orden en que se muestran las categorías. */
export async function reorderCategories(db: CatalogDB, orderedIds: string[]): Promise<void> {
  await db.transaction('rw', db.categories, async () => {
    for (const [index, id] of orderedIds.entries()) {
      await db.categories.update(id, { sortOrder: index + 1 });
    }
  });
}

/**
 * Elimina una categoría solo si no tiene productos ni subcategorías.
 * Antes hay que mover sus productos a otra categoría.
 */
export async function deleteCategory(db: CatalogDB, id: string): Promise<void> {
  await db.transaction('rw', db.categories, db.products, async () => {
    const products = await db.products.where('categoryId').equals(id).count();
    const subProducts = await db.products.where('subcategoryId').equals(id).count();
    if (products + subProducts > 0) {
      throw new DataError('category_in_use', `La categoría tiene ${products + subProducts} producto(s). Muévelos a otra categoría antes de eliminarla.`);
    }
    if ((await db.categories.where('parentId').equals(id).count()) > 0) {
      throw new DataError('category_in_use', 'La categoría tiene subcategorías. Elimínalas o muévelas primero.');
    }
    await db.categories.delete(id);
  });
}

/** Mueve todos los productos de una categoría a otra (paso previo a eliminarla). */
export async function moveProducts(db: CatalogDB, fromCategoryId: string, toCategoryId: string): Promise<number> {
  return db.transaction('rw', db.categories, db.products, async () => {
    if (!(await db.categories.get(toCategoryId))) throw new DataError('not_found', 'La categoría de destino no existe.');
    const now = nowISO();
    // La subcategoría anterior no pertenece a la nueva categoría: se quita.
    return db.products.where('categoryId').equals(fromCategoryId).modify((p) => {
      p.categoryId = toCategoryId;
      delete p.subcategoryId;
      p.updatedAt = now;
    });
  });
}

/** Saca los productos de una subcategoría (siguen en su categoría principal). Paso previo a eliminarla. */
export async function clearSubcategory(db: CatalogDB, subcategoryId: string): Promise<number> {
  const now = nowISO();
  return db.products.where('subcategoryId').equals(subcategoryId).modify((p) => {
    delete p.subcategoryId;
    p.updatedAt = now;
  });
}

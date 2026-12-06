import type { CatalogDB } from '../database';
import { createCategory } from '../repositories/categories';
import { createProduct, deleteProductPermanently } from '../repositories/products';
import { getSettings, updateSettings } from '../repositories/settings';
import { SEED_CATEGORIES } from './categories';
import { EXAMPLE_PRODUCTS } from './examples';
import { normalizeText } from '../../domain/text';

/**
 * Carga las categorías de ejemplo la primera vez que se abre la app.
 * No se repite aunque la usuaria luego borre o renombre categorías.
 */
export async function seedCategoriesOnce(db: CatalogDB): Promise<boolean> {
  return db.transaction('rw', db.categories, db.settings, async () => {
    if ((await getSettings(db)).categoriesSeeded) return false;
    for (const seed of SEED_CATEGORIES) {
      const exists = await db.categories.where('nameNormalized').equals(normalizeText(seed.name)).first();
      if (!exists) await createCategory(db, seed, { isSeed: true });
    }
    await updateSettings(db, { categoriesSeeded: true });
    return true;
  });
}

/** Carga los 10 productos ficticios de prueba. Crea su categoría si fue eliminada. */
export async function loadExampleProducts(db: CatalogDB): Promise<number> {
  return db.transaction('rw', [db.products, db.presentations, db.categories, db.customUnits], async () => {
    let created = 0;
    for (const { category, ...example } of EXAMPLE_PRODUCTS) {
      const already = await db.products.where('nameNormalized').equals(normalizeText(example.name)).first();
      if (already) continue;
      const cat =
        (await db.categories.where('nameNormalized').equals(normalizeText(category)).first()) ??
        (await createCategory(db, { name: category }));
      await createProduct(db, { ...example, categoryId: cat.id }, { isExample: true });
      created++;
    }
    return created;
  });
}

/** Borra todos los productos de ejemplo, sin tocar los productos reales. */
export async function removeExampleProducts(db: CatalogDB): Promise<number> {
  const examples = await db.products.filter((p) => p.isExample).primaryKeys();
  for (const id of examples) await deleteProductPermanently(db, id);
  return examples.length;
}

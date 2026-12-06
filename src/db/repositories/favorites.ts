/** Favoritos: productos marcados con la estrella para encontrarlos rápido. */
import type { CatalogDB } from '../database';
import { nowISO } from '../util';

export async function isFavorite(db: CatalogDB, productId: string): Promise<boolean> {
  return !!(await db.favorites.get(productId));
}

/** Marca o desmarca. Devuelve true si quedó como favorito. */
export async function toggleFavorite(db: CatalogDB, productId: string): Promise<boolean> {
  return db.transaction('rw', db.favorites, db.products, async () => {
    if (await db.favorites.get(productId)) {
      await db.favorites.delete(productId);
      return false;
    }
    if (!(await db.products.get(productId))) throw new Error('El producto no existe.');
    await db.favorites.put({ productId, addedAt: nowISO() });
    return true;
  });
}

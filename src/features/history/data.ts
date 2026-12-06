/** Consultas del historial de precios. El historial nunca se modifica: solo se lee. */
import { useLiveQuery } from 'dexie-react-hooks';
import { getDB } from '../../db/database';
import { customUnitDefinitions } from '../../db/units';
import type { PriceChange, Presentation, Product } from '../../db/types';

/** Producto con sus presentaciones y todos sus cambios (del más reciente al más antiguo). */
export function useProductHistory(productId: string | undefined) {
  return useLiveQuery(async () => {
    if (!productId) return null;
    const db = getDB();
    const product = await db.products.get(productId);
    if (!product) return null;
    const presentations = (await db.presentations.where('productId').equals(productId).toArray()).sort(
      (a, b) => a.sortOrder - b.sortOrder,
    );
    const changes = (await db.priceChanges.where('productId').equals(productId).toArray()).sort((a, b) =>
      b.changedAt.localeCompare(a.changedAt),
    );
    const category = await db.categories.get(product.categoryId);
    return { product, presentations, changes, category, customUnits: await customUnitDefinitions(db) };
  }, [productId]);
}

export interface HistoryRow {
  change: PriceChange;
  product: Product;
  presentation?: Presentation;
}

/** Todos los cambios de la tienda desde una fecha (o todos), del más reciente al más antiguo. */
export function useAllPriceChanges(since: string | undefined) {
  return useLiveQuery(async () => {
    const db = getDB();
    const changes = (
      since ? await db.priceChanges.where('changedAt').aboveOrEqual(since).toArray() : await db.priceChanges.toArray()
    ).sort((a, b) => b.changedAt.localeCompare(a.changedAt));
    const products = new Map((await db.products.bulkGet([...new Set(changes.map((c) => c.productId))])).filter((p): p is Product => !!p).map((p) => [p.id, p]));
    const presentations = new Map(
      (await db.presentations.bulkGet([...new Set(changes.map((c) => c.presentationId))]))
        .filter((p): p is Presentation => !!p)
        .map((p) => [p.id, p]),
    );
    return changes.flatMap((change): HistoryRow[] => {
      const product = products.get(change.productId);
      return product ? [{ change, product, presentation: presentations.get(change.presentationId) }] : [];
    });
  }, [since]);
}

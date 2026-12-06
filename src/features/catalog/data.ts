/**
 * Consultas del catálogo para las pantallas. Usan useLiveQuery: si un dato cambia en la base,
 * la pantalla se actualiza sola, sin recargar.
 */
import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { getDB } from '../../db/database';
import { customUnitDefinitions } from '../../db/units';
import type { Category, PriceChange, Presentation, Product } from '../../db/types';
import { getSettings } from '../../db/repositories/settings';

export interface ProductSummary {
  product: Product;
  /** Presentación base (la que se usa para calcular), o la primera. */
  base?: Presentation;
  category?: Category;
}

export interface CategoryWithCount {
  category: Category;
  productCount: number;
}

async function summarize(products: Product[]): Promise<ProductSummary[]> {
  const db = getDB();
  const ids = products.map((p) => p.id);
  const presentations = await db.presentations.where('productId').anyOf(ids).toArray();
  const categories = new Map((await db.categories.toArray()).map((c) => [c.id, c]));
  return products.map((product) => {
    const own = presentations.filter((p) => p.productId === product.id).sort((a, b) => a.sortOrder - b.sortOrder);
    return {
      product,
      base: own.find((p) => p.isPricingBase) ?? own[0],
      category: categories.get(product.categoryId),
    };
  });
}

const byName = (a: ProductSummary, b: ProductSummary) => a.product.name.localeCompare(b.product.name, 'es');

/** Categorías principales con su número de productos activos (incluye los de sus subcategorías). */
export function useCategoriesWithCounts(): CategoryWithCount[] | undefined {
  return useLiveQuery(async () => {
    const db = getDB();
    const [categories, products] = await Promise.all([
      db.categories.orderBy('sortOrder').toArray(),
      db.products.where('status').equals('active').toArray(),
    ]);
    return categories
      .filter((c) => !c.parentId)
      .map((category) => ({ category, productCount: products.filter((p) => p.categoryId === category.id).length }));
  });
}

export function useCategory(id: string | undefined) {
  return useLiveQuery(async () => {
    if (!id) return null;
    const db = getDB();
    const category = await db.categories.get(id);
    if (!category) return null;
    const subcategories = await db.categories.where('parentId').equals(id).sortBy('sortOrder');
    return { category, subcategories };
  }, [id]);
}

/** Productos activos, opcionalmente de una categoría o subcategoría, en orden alfabético. */
export function useActiveProducts(filter: { categoryId?: string; subcategoryId?: string } = {}) {
  const { categoryId, subcategoryId } = filter;
  return useLiveQuery(async () => {
    const db = getDB();
    let products = categoryId
      ? await db.products.where('categoryId').equals(categoryId).toArray()
      : await db.products.toArray();
    products = products.filter((p) => p.status === 'active' && (!subcategoryId || p.subcategoryId === subcategoryId));
    return (await summarize(products)).sort(byName);
  }, [categoryId, subcategoryId]);
}

export function useProductDetail(id: string | undefined) {
  return useLiveQuery(async () => {
    if (!id) return null;
    const db = getDB();
    const product = await db.products.get(id);
    if (!product) return null;
    const presentations = (await db.presentations.where('productId').equals(id).toArray()).sort(
      (a, b) => a.sortOrder - b.sortOrder,
    );
    const category = await db.categories.get(product.categoryId);
    const subcategory = product.subcategoryId ? await db.categories.get(product.subcategoryId) : undefined;
    const customUnits = await customUnitDefinitions(db);
    return { product, presentations, category, subcategory, customUnits };
  }, [id]);
}

/** Registra que se consultó un producto (para "Consultados recientemente" y "Más consultados"). */
export async function recordProductView(productId: string): Promise<void> {
  const db = getDB();
  await db.transaction('rw', db.productViews, async () => {
    const current = await db.productViews.get(productId);
    await db.productViews.put({
      productId,
      count: (current?.count ?? 0) + 1,
      lastViewedAt: new Date().toISOString(),
    });
  });
}

export function useRecentlyViewed(limit = 5) {
  return useLiveQuery(async () => {
    const db = getDB();
    const views = await db.productViews.orderBy('lastViewedAt').reverse().toArray();
    const products = (await db.products.bulkGet(views.map((v) => v.productId))).filter(
      (p): p is Product => !!p && p.status === 'active',
    );
    return summarize(products.slice(0, limit));
  });
}

export function useRecentlyAdded(limit = 5) {
  return useLiveQuery(async () => {
    const db = getDB();
    const products = await db.products.orderBy('createdAt').reverse().filter((p) => p.status === 'active').limit(limit).toArray();
    return summarize(products);
  });
}

export interface PriceChangeRow {
  change: PriceChange;
  product: Product;
  presentation?: Presentation;
}

export function useRecentPriceChanges(limit = 5) {
  return useLiveQuery(async () => {
    const db = getDB();
    const changes = await db.priceChanges.orderBy('changedAt').reverse().filter((c) => c.kind === 'sale').limit(limit).toArray();
    const rows: PriceChangeRow[] = [];
    for (const change of changes) {
      const product = await db.products.get(change.productId);
      if (product) rows.push({ change, product, presentation: await db.presentations.get(change.presentationId) });
    }
    return rows;
  });
}

/** URL temporal para mostrar una foto guardada. Se libera al salir de la pantalla. */
export function usePhotoUrl(photoId: string | undefined): string | undefined {
  const photo = useLiveQuery(async () => (photoId ? getDB().photos.get(photoId) : undefined), [photoId]);
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!photo) {
      setUrl(undefined);
      return;
    }
    const objectUrl = URL.createObjectURL(new Blob([photo.data], { type: photo.mimeType }));
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [photo]);
  return url;
}

/** Todos los productos activos con su categoría, para el buscador. Se actualiza solo. */
export function useSearchableProducts() {
  return useLiveQuery(async () => {
    const db = getDB();
    const products = (await db.products.toArray()).filter((p) => p.status === 'active');
    const categories = new Map((await db.categories.toArray()).map((c) => [c.id, c]));
    const summaries = await summarize(products);
    return summaries.map((summary) => ({
      id: summary.product.id,
      name: summary.product.name,
      synonyms: summary.product.synonyms,
      code: summary.product.code,
      brand: summary.product.brand,
      categoryName: summary.category?.name,
      subcategoryName: summary.product.subcategoryId ? categories.get(summary.product.subcategoryId)?.name : undefined,
      summary,
    }));
  });
}

/** Configuración de la app (redondeo, decimales…). */
export function useSettings() {
  return useLiveQuery(() => getSettings(getDB()));
}

/** Productos de administración (activos o desactivados), en orden alfabético. */
export function useProductsByStatus(status: Product['status']) {
  return useLiveQuery(async () => {
    const products = await getDB().products.where('status').equals(status).toArray();
    return (await summarize(products)).sort(byName);
  }, [status]);
}

export interface CategoryNode {
  category: Category;
  subcategories: Category[];
}

/** Categorías principales con sus subcategorías, en el orden elegido. */
export function useCategoryTree() {
  return useLiveQuery(async () => {
    const all = await getDB().categories.orderBy('sortOrder').toArray();
    return all
      .filter((c) => !c.parentId)
      .map((category): CategoryNode => ({ category, subcategories: all.filter((c) => c.parentId === category.id) }));
  });
}

export function useIsFavorite(productId: string | undefined) {
  return useLiveQuery(async () => (productId ? !!(await getDB().favorites.get(productId)) : false), [productId]);
}

/** Favoritos activos, del último agregado al primero. */
export function useFavorites() {
  return useLiveQuery(async () => {
    const db = getDB();
    const favorites = await db.favorites.orderBy('addedAt').reverse().toArray();
    const products = (await db.products.bulkGet(favorites.map((f) => f.productId))).filter(
      (p): p is Product => !!p && p.status === 'active',
    );
    return summarize(products);
  });
}

/** Productos más consultados, con el número de consultas. */
export function useMostViewed(limit = 10) {
  return useLiveQuery(async () => {
    const db = getDB();
    const views = await db.productViews.orderBy('count').reverse().toArray();
    const products = await db.products.bulkGet(views.map((v) => v.productId));
    const active = views
      .map((v, i) => ({ view: v, product: products[i] }))
      .filter((x): x is { view: typeof x.view; product: Product } => !!x.product && x.product.status === 'active')
      .slice(0, limit);
    const summaries = await summarize(active.map((x) => x.product));
    return summaries.map((summary, i) => ({ summary, count: active[i]!.view.count }));
  }, [limit]);
}

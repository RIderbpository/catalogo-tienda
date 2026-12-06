/**
 * Productos y sus presentaciones. Valida los datos antes de guardar y mantiene la integridad:
 * código único, categoría existente, una sola presentación base, unidades compatibles.
 */
import type { CatalogDB } from '../database';
import type { Presentation, Product, ProductStatus, SaleType } from '../types';
import { DataError } from '../errors';
import { newId, nowISO, optionalText } from '../util';
import { normalizeText } from '../../domain/text';
import { parseDecimal, toStorage } from '../../domain/decimal';
import { getUnit, type Dimension, type UnitDefinition } from '../../domain/pricing/units';

export interface PresentationInput {
  id?: string;
  name: string;
  unitCode: string;
  quantity: string;
  salePrice: string;
  purchasePrice?: string;
  isPricingBase?: boolean;
  allowsFractions?: boolean;
}

export interface ProductInput {
  code?: string;
  name: string;
  synonyms?: string[];
  brand?: string;
  categoryId: string;
  subcategoryId?: string;
  description?: string;
  photoId?: string;
  saleType: SaleType;
  densityGPerMl?: string;
  presentations: PresentationInput[];
}

export interface ProductWithPresentations extends Product {
  presentations: Presentation[];
}

/** Dimensiones de unidad permitidas según el tipo de venta. */
const ALLOWED_DIMENSIONS: Record<SaleType, Dimension[]> = {
  weight: ['mass', 'commercial'],
  volume: ['volume', 'commercial'],
  unit: ['count', 'commercial'],
};

const SALE_TYPE_LABEL: Record<SaleType, string> = { weight: 'por peso', volume: 'por volumen', unit: 'por unidad' };

async function customUnitDefinitions(db: CatalogDB): Promise<UnitDefinition[]> {
  const units = await db.customUnits.toArray();
  return units.map((u) => ({ code: u.code, name: u.name, plural: u.plural, symbol: u.symbol, dimension: 'commercial' }));
}

/** Revisa todos los campos y devuelve los errores juntos, para mostrarlos en el formulario. */
async function validate(db: CatalogDB, input: ProductInput, exceptId?: string) {
  const fields: Record<string, string> = {};
  const name = input.name.trim().replace(/\s+/g, ' ');
  if (!name) fields.name = 'Escribe el nombre del producto.';
  else if (name.length > 120) fields.name = 'El nombre es muy largo (máximo 120 letras).';

  if (!(await db.categories.get(input.categoryId))) fields.categoryId = 'Elige una categoría.';
  if (input.subcategoryId) {
    const sub = await db.categories.get(input.subcategoryId);
    if (!sub || sub.parentId !== input.categoryId) fields.subcategoryId = 'La subcategoría no pertenece a la categoría.';
  }
  if (!(input.saleType in ALLOWED_DIMENSIONS)) fields.saleType = 'Elige cómo se vende el producto.';

  const code = optionalText(input.code);
  if (code) {
    const other = await db.products.where('code').equals(code).first();
    if (other && other.id !== exceptId) fields.code = `El código ya lo usa «${other.name}».`;
  }

  let density: string | undefined;
  if (optionalText(input.densityGPerMl)) {
    const d = parseDecimal(input.densityGPerMl!);
    if (!d || d.lte(0)) fields.densityGPerMl = 'La densidad debe ser un número mayor que cero.';
    else density = toStorage(d);
  }

  const customUnits = await customUnitDefinitions(db);
  if (input.presentations.length === 0) fields.presentations = 'Agrega al menos un precio.';
  const bases = input.presentations.filter((p) => p.isPricingBase).length;
  if (bases > 1) fields.presentations = 'Solo una presentación puede ser la base de cálculo.';

  const presentations = input.presentations.map((p, i) => {
    const key = `presentations.${i}`;
    const unit = getUnit(p.unitCode, customUnits);
    const qty = parseDecimal(p.quantity);
    const sale = parseDecimal(p.salePrice);
    const purchase = optionalText(p.purchasePrice) ? parseDecimal(p.purchasePrice!) : undefined;
    if (!p.name.trim()) fields[`${key}.name`] = 'Escribe el nombre de la presentación (por ejemplo "Kilo").';
    if (!unit) fields[`${key}.unitCode`] = 'Elige una unidad.';
    else if (input.saleType in ALLOWED_DIMENSIONS && !ALLOWED_DIMENSIONS[input.saleType].includes(unit.dimension)) {
      fields[`${key}.unitCode`] = `Un producto que se vende ${SALE_TYPE_LABEL[input.saleType]} no puede usar ${unit.plural}.`;
    }
    if (!qty || qty.lte(0)) fields[`${key}.quantity`] = 'La cantidad debe ser mayor que cero.';
    if (!sale || sale.lt(0)) fields[`${key}.salePrice`] = 'Escribe un precio válido (por ejemplo 12.50).';
    if (purchase === null || purchase?.lt(0)) fields[`${key}.purchasePrice`] = 'El precio de compra no es válido.';
    const fractional = unit?.dimension === 'mass' || unit?.dimension === 'volume';
    return {
      id: p.id ?? newId(),
      name: p.name.trim(),
      unitCode: p.unitCode,
      quantity: qty ? toStorage(qty) : '',
      salePrice: sale ? toStorage(sale) : '',
      purchasePrice: purchase ? toStorage(purchase) : undefined,
      isPricingBase: bases === 0 ? i === 0 : !!p.isPricingBase,
      allowsFractions: fractional && (p.allowsFractions ?? true),
      sortOrder: i + 1,
    };
  });

  if (Object.keys(fields).length > 0) {
    throw new DataError('validation', 'Revisa los datos marcados antes de guardar.', fields);
  }
  return { name, code, density, presentations };
}

/** Productos con el mismo nombre y marca (para avisar antes de registrar un duplicado). */
export async function findSimilarProducts(db: CatalogDB, name: string, brand?: string, exceptId?: string): Promise<Product[]> {
  const matches = await db.products.where('nameNormalized').equals(normalizeText(name)).toArray();
  const brandKey = normalizeText(brand ?? '');
  return matches.filter((p) => p.id !== exceptId && normalizeText(p.brand ?? '') === brandKey);
}

export async function createProduct(db: CatalogDB, input: ProductInput, options: { isExample?: boolean } = {}): Promise<ProductWithPresentations> {
  return db.transaction('rw', [db.products, db.presentations, db.categories, db.customUnits], async () => {
    const v = await validate(db, input);
    const now = nowISO();
    const product: Product = {
      id: newId(),
      code: v.code,
      name: v.name,
      nameNormalized: normalizeText(v.name),
      synonyms: (input.synonyms ?? []).map((s) => s.trim()).filter(Boolean),
      brand: optionalText(input.brand),
      categoryId: input.categoryId,
      subcategoryId: optionalText(input.subcategoryId),
      description: optionalText(input.description),
      photoId: input.photoId,
      saleType: input.saleType,
      densityGPerMl: v.density,
      status: 'active',
      isExample: options.isExample ?? false,
      createdAt: now,
      updatedAt: now,
    };
    const presentations: Presentation[] = v.presentations.map((p) => ({ ...p, productId: product.id, updatedAt: now }));
    await db.products.add(product);
    await db.presentations.bulkAdd(presentations);
    return { ...product, presentations };
  });
}

/**
 * Actualiza los datos del producto. Los precios de presentaciones existentes NO se cambian aquí:
 * eso se hace con `changePrice`, que además guarda el historial.
 */
export async function updateProduct(db: CatalogDB, id: string, input: ProductInput): Promise<ProductWithPresentations> {
  return db.transaction('rw', [db.products, db.presentations, db.categories, db.customUnits, db.priceChanges], async () => {
    const current = await db.products.get(id);
    if (!current) throw new DataError('not_found', 'El producto no existe.');
    const v = await validate(db, input, id);
    const existing = new Map((await db.presentations.where('productId').equals(id).toArray()).map((p) => [p.id, p]));
    const now = nowISO();

    const presentations: Presentation[] = v.presentations.map((p) => {
      const before = existing.get(p.id);
      // Se conserva el precio guardado; cambiarlo requiere changePrice.
      return before
        ? { ...p, productId: id, salePrice: before.salePrice, purchasePrice: before.purchasePrice, updatedAt: before.updatedAt }
        : { ...p, productId: id, updatedAt: now };
    });
    const keep = new Set(presentations.map((p) => p.id));
    const removed = [...existing.keys()].filter((pid) => !keep.has(pid));

    const product: Product = {
      ...current,
      code: v.code,
      name: v.name,
      nameNormalized: normalizeText(v.name),
      synonyms: (input.synonyms ?? []).map((s) => s.trim()).filter(Boolean),
      brand: optionalText(input.brand),
      categoryId: input.categoryId,
      subcategoryId: optionalText(input.subcategoryId),
      description: optionalText(input.description),
      photoId: input.photoId,
      saleType: input.saleType,
      densityGPerMl: v.density,
      updatedAt: now,
    };
    await db.products.put(product);
    await db.presentations.bulkDelete(removed);
    await db.presentations.bulkPut(presentations);
    return { ...product, presentations };
  });
}

export async function getProduct(db: CatalogDB, id: string): Promise<ProductWithPresentations | undefined> {
  const product = await db.products.get(id);
  if (!product) return undefined;
  const presentations = await db.presentations.where('[productId+sortOrder]').between([id, -Infinity], [id, Infinity]).toArray();
  return { ...product, presentations };
}

export async function listProducts(db: CatalogDB, filter: { status?: ProductStatus; categoryId?: string } = {}): Promise<Product[]> {
  let items = filter.categoryId
    ? await db.products.where('categoryId').equals(filter.categoryId).toArray()
    : await db.products.toArray();
  if (filter.status) items = items.filter((p) => p.status === filter.status);
  return items.sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

/** Desactivar o reactivar. Un producto desactivado conserva todo su historial. */
export async function setProductStatus(db: CatalogDB, id: string, status: ProductStatus): Promise<void> {
  const changed = await db.products.update(id, { status, updatedAt: nowISO() });
  if (!changed) throw new DataError('not_found', 'El producto no existe.');
}

/**
 * Borrado definitivo: elimina el producto, sus presentaciones, historial, favorito, consultas y foto.
 * La pantalla debe pedir PIN y confirmación antes de llamar a esta función.
 */
export async function deleteProductPermanently(db: CatalogDB, id: string): Promise<void> {
  await db.transaction('rw', [db.products, db.presentations, db.priceChanges, db.favorites, db.productViews, db.photos], async () => {
    const product = await db.products.get(id);
    if (!product) throw new DataError('not_found', 'El producto no existe.');
    await db.presentations.where('productId').equals(id).delete();
    await db.priceChanges.where('productId').equals(id).delete();
    await db.favorites.delete(id);
    await db.productViews.delete(id);
    if (product.photoId) await db.photos.delete(product.photoId);
    await db.products.delete(id);
  });
}

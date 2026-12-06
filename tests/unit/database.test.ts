/**
 * Pruebas de la base de datos: integridad, historial de precios, persistencia y datos de ejemplo.
 * Usan una base IndexedDB simulada (fake-indexeddb) que se comporta como la del iPhone.
 */
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CatalogDB } from '../../src/db/database';
import { DataError } from '../../src/db/errors';
import { createCategory, deleteCategory, listCategories, moveProducts, updateCategory } from '../../src/db/repositories/categories';
import {
  createProduct,
  deleteProductPermanently,
  findSimilarProducts,
  getProduct,
  listProducts,
  setProductStatus,
  updateProduct,
  type ProductInput,
} from '../../src/db/repositories/products';
import { changePrice, priceHistory } from '../../src/db/repositories/prices';
import { getSettings } from '../../src/db/repositories/settings';
import { loadExampleProducts, removeExampleProducts, seedCategoriesOnce } from '../../src/db/seed';
import { calculatePrice } from '../../src/domain/pricing';

let db: CatalogDB;
let dbName: string;
let categoryId: string;

beforeEach(async () => {
  dbName = `test-${crypto.randomUUID()}`;
  db = new CatalogDB(dbName);
  categoryId = (await createCategory(db, { name: 'Arroz' })).id;
});

afterEach(async () => {
  db.close();
  await CatalogDB.delete(dbName);
});

const arroz = (overrides: Partial<ProductInput> = {}): ProductInput => ({
  name: 'Arroz extra',
  brand: 'Marca ficticia',
  categoryId,
  saleType: 'weight',
  presentations: [
    { name: 'Kilo', unitCode: 'kg', quantity: '1', salePrice: '12.00' },
    { name: 'Saco 50 kg', unitCode: 'bag', quantity: '1', salePrice: '520' },
  ],
  ...overrides,
});

async function expectDataError(promise: Promise<unknown>, code: DataError['code']) {
  await expect(promise).rejects.toBeInstanceOf(DataError);
  await promise.catch((e: DataError) => expect(e.code).toBe(code));
}

describe('categorías', () => {
  it('carga las 20 categorías de ejemplo una sola vez', async () => {
    await db.categories.clear();
    expect(await seedCategoriesOnce(db)).toBe(true);
    expect(await db.categories.count()).toBe(20);
    expect(await seedCategoriesOnce(db)).toBe(false);
    expect(await db.categories.count()).toBe(20);
    expect((await getSettings(db)).categoriesSeeded).toBe(true);
    expect((await listCategories(db))[0]?.name).toBe('Abarrotes');
  });

  it('no permite nombres repetidos, sin importar mayúsculas ni tildes', async () => {
    await createCategory(db, { name: 'Azúcar' });
    await expectDataError(createCategory(db, { name: '  AZUCAR ' }), 'duplicate_category');
  });

  it('permite subcategorías y renombrar', async () => {
    const sub = await createCategory(db, { name: 'Arroz integral', parentId: categoryId });
    expect(sub.parentId).toBe(categoryId);
    const renamed = await updateCategory(db, sub.id, { name: 'Integral' });
    expect(renamed.nameNormalized).toBe('integral');
  });

  it('no elimina una categoría con productos; sí después de moverlos', async () => {
    const p = await createProduct(db, arroz());
    await expectDataError(deleteCategory(db, categoryId), 'category_in_use');
    const otra = await createCategory(db, { name: 'Abarrotes' });
    expect(await moveProducts(db, categoryId, otra.id)).toBe(1);
    await deleteCategory(db, categoryId);
    expect((await getProduct(db, p.id))?.categoryId).toBe(otra.id);
  });
});

describe('productos', () => {
  it('registra un producto con varias presentaciones; la primera queda como base', async () => {
    const p = await createProduct(db, arroz());
    const saved = await getProduct(db, p.id);
    expect(saved?.presentations.map((x) => [x.name, x.salePrice, x.isPricingBase, x.allowsFractions])).toEqual([
      ['Kilo', '12', true, true],
      ['Saco 50 kg', '520', false, false],
    ]);
    expect(saved?.status).toBe('active');
    expect(saved?.createdAt).toBeTruthy();
  });

  it('los campos opcionales no impiden registrar', async () => {
    const p = await createProduct(db, {
      name: 'Pan', categoryId, saleType: 'unit',
      presentations: [{ name: 'Unidad', unitCode: 'unit', quantity: '1', salePrice: '0.20' }],
    });
    expect(p.brand).toBeUndefined();
    expect(p.code).toBeUndefined();
  });

  it('valida los campos y devuelve los errores por casilla', async () => {
    const promise = createProduct(db, arroz({
      name: '  ',
      categoryId: 'no-existe',
      presentations: [{ name: 'Litro', unitCode: 'l', quantity: '0', salePrice: 'abc' }],
    }));
    await expectDataError(promise, 'validation');
    const error = await promise.catch((e: DataError) => e);
    expect(Object.keys((error as DataError).fields).sort()).toEqual([
      'categoryId', 'name', 'presentations.0.quantity', 'presentations.0.salePrice', 'presentations.0.unitCode',
    ]);
    expect(await db.products.count()).toBe(0);
  });

  it('no permite repetir el código interno', async () => {
    await createProduct(db, arroz({ code: 'A-001' }));
    await expectDataError(createProduct(db, arroz({ name: 'Otro', code: 'A-001' })), 'validation');
  });

  it('avisa si ya existe un producto con el mismo nombre y marca', async () => {
    await createProduct(db, arroz());
    expect(await findSimilarProducts(db, 'ARROZ  extra', 'marca ficticia')).toHaveLength(1);
    expect(await findSimilarProducts(db, 'Arroz extra', 'Otra marca')).toHaveLength(0);
  });

  it('desactiva y reactiva sin perder datos', async () => {
    const p = await createProduct(db, arroz());
    await setProductStatus(db, p.id, 'inactive');
    expect(await listProducts(db, { status: 'active' })).toHaveLength(0);
    await setProductStatus(db, p.id, 'active');
    expect((await getProduct(db, p.id))?.presentations).toHaveLength(2);
  });

  it('editar el producto no cambia precios (eso lo hace el cambio de precio)', async () => {
    const p = await createProduct(db, arroz());
    const kilo = p.presentations[0]!;
    const edited = await updateProduct(db, p.id, arroz({
      name: 'Arroz superior',
      presentations: [{ id: kilo.id, name: 'Kilo', unitCode: 'kg', quantity: '1', salePrice: '99' }],
    }));
    expect(edited.name).toBe('Arroz superior');
    expect(edited.presentations).toHaveLength(1);
    expect(edited.presentations[0]?.salePrice).toBe('12');
    expect(await db.presentations.count()).toBe(1);
  });

  it('el borrado definitivo elimina también historial y favoritos', async () => {
    const p = await createProduct(db, arroz());
    await changePrice(db, { presentationId: p.presentations[0]!.id, newPrice: '13' });
    await db.favorites.add({ productId: p.id, addedAt: new Date().toISOString() });
    await deleteProductPermanently(db, p.id);
    expect(await db.products.count()).toBe(0);
    expect(await db.presentations.count()).toBe(0);
    expect(await db.priceChanges.count()).toBe(0);
    expect(await db.favorites.count()).toBe(0);
  });
});

describe('cambio de precio e historial', () => {
  it('guarda precio anterior, nuevo, fecha y motivo, y los cálculos usan el precio nuevo', async () => {
    const p = await createProduct(db, arroz());
    const kilo = p.presentations[0]!;
    const change = await changePrice(db, { presentationId: kilo.id, newPrice: '12,80', reason: 'Subió el proveedor' });
    expect(change).toMatchObject({ oldPrice: '12', newPrice: '12.8', kind: 'sale', reason: 'Subió el proveedor' });
    expect(Date.parse(change.changedAt)).not.toBeNaN();

    const updated = (await getProduct(db, p.id))!.presentations[0]!;
    expect(updated.salePrice).toBe('12.8');
    const r = calculatePrice({ price: updated.salePrice, quantity: updated.quantity, unitCode: updated.unitCode }, { quantity: '500', unitCode: 'g' });
    expect(r.ok && r.charge.toFixed(2)).toBe('6.40');
  });

  it('el historial queda ordenado del más reciente al más antiguo', async () => {
    const p = await createProduct(db, arroz());
    const id = p.presentations[0]!.id;
    await changePrice(db, { presentationId: id, newPrice: '13' });
    await new Promise((r) => setTimeout(r, 5));
    await changePrice(db, { presentationId: id, newPrice: '14' });
    expect((await priceHistory(db, p.id)).map((c) => [c.oldPrice, c.newPrice])).toEqual([
      ['13', '14'],
      ['12', '13'],
    ]);
  });

  it('rechaza un precio igual al actual o inválido, sin guardar nada', async () => {
    const p = await createProduct(db, arroz());
    const id = p.presentations[0]!.id;
    await expectDataError(changePrice(db, { presentationId: id, newPrice: '12.00' }), 'same_price');
    await expectDataError(changePrice(db, { presentationId: id, newPrice: '-1' }), 'validation');
    await expectDataError(changePrice(db, { presentationId: 'no-existe', newPrice: '5' }), 'not_found');
    expect(await db.priceChanges.count()).toBe(0);
  });

  it('registra también cambios del precio de compra', async () => {
    const p = await createProduct(db, arroz());
    const c = await changePrice(db, { presentationId: p.presentations[0]!.id, newPrice: '9.50', kind: 'purchase' });
    expect(c.oldPrice).toBeUndefined();
    expect((await getProduct(db, p.id))!.presentations[0]!.purchasePrice).toBe('9.5');
  });
});

describe('persistencia', () => {
  it('los datos siguen ahí después de cerrar y volver a abrir la base', async () => {
    const p = await createProduct(db, arroz());
    db.close();
    db = new CatalogDB(dbName);
    expect((await getProduct(db, p.id))?.name).toBe('Arroz extra');
    expect(await db.categories.count()).toBe(1);
  });

  it('los importes se guardan como texto exacto, nunca como número de coma flotante', async () => {
    const p = await createProduct(db, arroz({
      presentations: [{ name: 'Gramo', unitCode: 'g', quantity: '1', salePrice: '0.0123456789' }],
    }));
    const raw = await db.presentations.get(p.presentations[0]!.id);
    expect(typeof raw?.salePrice).toBe('string');
    expect(raw?.salePrice).toBe('0.0123456789');
  });
});

describe('datos de ejemplo', () => {
  it('carga 10 productos ficticios marcados y los borra sin tocar los reales', async () => {
    await seedCategoriesOnce(db);
    const real = await createProduct(db, arroz({ name: 'Producto real' }));
    expect(await loadExampleProducts(db)).toBe(10);
    expect(await loadExampleProducts(db)).toBe(0);
    const examples = await db.products.filter((p) => p.isExample).toArray();
    expect(examples).toHaveLength(10);
    expect(examples.every((p) => p.name.endsWith('(EJEMPLO)'))).toBe(true);

    expect(await removeExampleProducts(db)).toBe(10);
    expect((await db.products.toArray()).map((p) => p.id)).toEqual([real.id]);
  });
});

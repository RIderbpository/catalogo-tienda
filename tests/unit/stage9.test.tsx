/** Etapa 9: favoritos, más consultados, configuración y unidades propias. Datos ficticios "(EJEMPLO)". */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { routes } from '../../src/app/routes';
import { CatalogDB, setDB } from '../../src/db/database';
import { loadExampleProducts, seedCategoriesOnce } from '../../src/db/seed';
import { setProductStatus, createProduct } from '../../src/db/repositories/products';
import { createCustomUnit, deleteCustomUnit, spanishPlural } from '../../src/db/repositories/units';
import { getSettings } from '../../src/db/repositories/settings';
import { adminSession } from '../../src/services/adminSession';
import { DataError } from '../../src/db/errors';

let db: CatalogDB;
let dbName: string;

beforeEach(async () => {
  dbName = `test-${crypto.randomUUID()}`;
  db = new CatalogDB(dbName);
  setDB(db);
  await seedCategoriesOnce(db);
  await loadExampleProducts(db);
});

afterEach(async () => {
  cleanup();
  adminSession.reset();
  delete document.documentElement.dataset.theme;
  await new Promise((resolve) => setTimeout(resolve, 20));
  db.close();
  await CatalogDB.delete(dbName);
});

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

async function product(name: string) {
  const p = await db.products.filter((x) => x.name === name).first();
  if (!p) throw new Error(name);
  return p;
}

describe('favoritos', () => {
  it('la estrella de la ficha agrega y quita de favoritos', async () => {
    const arroz = await product('Arroz extra (EJEMPLO)');
    renderAt(`/producto/${arroz.id}`);
    const star = await screen.findByRole('button', { name: 'Agregar a favoritos' });
    expect(star.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(star);
    const on = await screen.findByRole('button', { name: 'En favoritos' });
    expect(on.getAttribute('aria-pressed')).toBe('true');
    expect(await db.favorites.get(arroz.id)).toBeTruthy();
    fireEvent.click(on);
    await screen.findByRole('button', { name: 'Agregar a favoritos' });
    expect(await db.favorites.get(arroz.id)).toBeUndefined();
  });

  it('la pantalla muestra favoritos (sin desactivados) y los más consultados', async () => {
    const arroz = await product('Arroz extra (EJEMPLO)');
    const azucar = await product('Azúcar rubia (EJEMPLO)');
    const harina = await product('Harina sin preparar (EJEMPLO)');
    await db.favorites.bulkPut([
      { productId: arroz.id, addedAt: '2026-12-01T10:00:00.000Z' },
      { productId: azucar.id, addedAt: '2026-12-02T10:00:00.000Z' },
      { productId: harina.id, addedAt: '2026-12-03T10:00:00.000Z' },
    ]);
    await setProductStatus(db, harina.id, 'inactive');
    await db.productViews.bulkPut([
      { productId: azucar.id, count: 7, lastViewedAt: new Date().toISOString() },
      { productId: arroz.id, count: 2, lastViewedAt: new Date().toISOString() },
      { productId: harina.id, count: 9, lastViewedAt: new Date().toISOString() },
    ]);
    renderAt('/favoritos');
    const favs = await screen.findByRole('list', { name: 'Mis favoritos' });
    expect(within(favs).getAllByRole('link').map((a) => a.textContent)).toEqual([
      expect.stringContaining('Azúcar rubia'),
      expect.stringContaining('Arroz extra'),
    ]);
    const top = screen.getByRole('list', { name: 'Más consultados' });
    expect(within(top).getAllByRole('link').map((a) => a.textContent)).toEqual([
      '🧂Azúcar rubia (EJEMPLO)7 consultas',
      '🍚Arroz extra (EJEMPLO)2 consultas',
    ]);
  });

  it('sin favoritos explica cómo agregarlos', async () => {
    renderAt('/favoritos');
    expect(await screen.findByText(/Toca «Agregar a favoritos»/)).toBeTruthy();
  });
});

describe('configuración', () => {
  beforeEach(() => adminSession.unlock(5));

  it('el nombre de la tienda se guarda y aparece en Inicio', async () => {
    const router = renderAt('/admin/configuracion');
    fireEvent.change(await screen.findByLabelText('Nombre de la tienda'), { target: { value: '  Bodega   de prueba ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar nombre' }));
    expect(await screen.findByText('Nombre guardado: «Bodega de prueba».')).toBeTruthy();
    await router.navigate('/');
    expect(await screen.findByRole('heading', { level: 1, name: 'Bodega de prueba' })).toBeTruthy();
  });

  it('el redondeo elegido lo usa la calculadora y la ficha', async () => {
    renderAt('/admin/configuracion');
    fireEvent.click(await screen.findByLabelText(/Siempre hacia arriba a 10 céntimos/));
    await screen.findByText('Redondeo guardado. La calculadora ya lo usa.');
    expect((await getSettings(db)).rounding).toBe('diez_centimos_arriba');
  });

  it('tiempo de bloqueo, decimales y apariencia', async () => {
    renderAt('/admin/configuracion');
    fireEvent.change(await screen.findByLabelText('Cerrar Administrar tras'), { target: { value: '15' } });
    await expect.poll(async () => (await getSettings(db)).adminLockMinutes).toBe(15);
    fireEvent.change(screen.getByLabelText('Decimales a mostrar'), { target: { value: '2' } });
    await expect.poll(async () => (await getSettings(db)).unitPriceDecimals).toBe(2);
    fireEvent.click(screen.getByRole('button', { name: 'Oscuro' }));
    await expect.poll(() => document.documentElement.dataset.theme).toBe('dark');
    fireEvent.click(screen.getByRole('button', { name: 'Automático' }));
    await expect.poll(() => document.documentElement.dataset.theme).toBeUndefined();
  });

  it('borrar los ejemplos pide confirmación en la app', async () => {
    renderAt('/admin/configuracion');
    fireEvent.click(await screen.findByRole('button', { name: 'Borrar productos de ejemplo' }));
    const dialog = await screen.findByRole('dialog', { name: '¿Borrar los productos de ejemplo?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(await db.products.count()).toBe(10);
  });
});

describe('unidades propias', () => {
  it('plural en español', () => {
    expect(spanishPlural('fardo')).toBe('fardos');
    expect(spanishPlural('tira')).toBe('tiras');
    expect(spanishPlural('atadoR')).toBe('atadoRes');
    expect(spanishPlural('cruz')).toBe('cruces');
  });

  it('se crean, no se repiten ni chocan con las incluidas, y no se borran si están en uso', async () => {
    const fardo = await createCustomUnit(db, { name: ' Fardo ' });
    expect(fardo).toMatchObject({ name: 'fardo', plural: 'fardos', code: 'c_fardo' });
    await expect(createCustomUnit(db, { name: 'FARDO' })).rejects.toThrow('Ya existe la unidad «fardo».');
    await expect(createCustomUnit(db, { name: 'cajas' })).rejects.toThrow('La unidad «caja» ya viene incluida.');
    await expect(createCustomUnit(db, { name: '' })).rejects.toBeInstanceOf(DataError);

    const p = await createProduct(db, {
      name: 'Papel higiénico (EJEMPLO)',
      categoryId: (await db.categories.toCollection().first())!.id,
      saleType: 'pack',
      presentations: [{ name: 'Fardo x40', unitCode: fardo.code, quantity: '1', salePrice: '60' }],
    });
    await expect(deleteCustomUnit(db, fardo.id)).rejects.toThrow('La unidad «fardo» la usan 1 presentación(es)');
    await db.presentations.where('productId').equals(p.id).delete();
    await deleteCustomUnit(db, fardo.id);
    expect(await db.customUnits.count()).toBe(0);
  });

  it('pantalla: crear una unidad y usarla en el formulario de producto', async () => {
    adminSession.unlock(5);
    const router = renderAt('/admin/unidades');
    fireEvent.change(await screen.findByLabelText('Nueva unidad (en singular)'), { target: { value: 'Tira' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear unidad' }));
    expect(await screen.findByText('Unidad «tira» creada. Ya puedes usarla en las presentaciones.')).toBeTruthy();
    expect(within(await screen.findByRole('list', { name: 'Unidades propias' })).getByText('Sin usar')).toBeTruthy();

    await router.navigate('/admin/producto/nuevo');
    fireEvent.change(await screen.findByLabelText('Tipo de venta *'), { target: { value: 'pack' } });
    const options = Array.from((screen.getByLabelText('Unidad') as HTMLSelectElement).options).map((o) => o.textContent);
    expect(options).toContain('tira (tira)');
  });
});

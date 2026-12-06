/**
 * Pruebas del catálogo con datos de ejemplo ficticios: categorías, listas, ficha del producto
 * e Inicio (consultados, agregados, precios cambiados).
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { routes } from '../../src/app/routes';
import { CatalogDB, setDB } from '../../src/db/database';
import { loadExampleProducts, seedCategoriesOnce } from '../../src/db/seed';
import { changePrice } from '../../src/db/repositories/prices';
import { adminSession } from '../../src/services/adminSession';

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
  // Deja terminar las consultas pendientes antes de cerrar la base.
  await new Promise((resolve) => setTimeout(resolve, 20));
  db.close();
  await CatalogDB.delete(dbName);
});

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

async function productIdByName(name: string) {
  const p = await db.products.filter((x) => x.name === name).first();
  if (!p) throw new Error(`No existe ${name}`);
  return p.id;
}

describe('categorías', () => {
  it('muestra las 20 categorías con su número de productos', async () => {
    renderAt('/catalogo/categorias');
    const arroz = await screen.findByRole('link', { name: /Arroz\s*1 producto/ });
    expect(arroz).toBeTruthy();
    expect(screen.getAllByRole('link', { name: /productos?$/ })).toHaveLength(20);
    expect(screen.getByRole('link', { name: /Carnes\s*0 productos/ })).toBeTruthy();
  });

  it('al tocar una categoría muestra sus productos', async () => {
    renderAt('/catalogo/categorias');
    fireEvent.click(await screen.findByRole('link', { name: /Abarrotes/ }));
    expect(await screen.findByText('Huevos (EJEMPLO)')).toBeTruthy();
  });
});

describe('catálogo', () => {
  it('lista los 10 productos activos con su precio base', async () => {
    renderAt('/catalogo');
    const list = await screen.findByRole('list', { name: 'Todos los productos' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(10);
    const arroz = within(list).getByRole('link', { name: /Arroz extra/ });
    expect(arroz.textContent).toContain('S/ 12.00');
    expect(arroz.textContent).toContain('por kg');
  });

  it('no muestra productos desactivados', async () => {
    await db.products.update(await productIdByName('Lentejas (EJEMPLO)'), { status: 'inactive' });
    renderAt('/catalogo');
    const list = await screen.findByRole('list', { name: 'Todos los productos' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(9);
    expect(within(list).queryByText('Lentejas (EJEMPLO)')).toBeNull();
  });
});

describe('ficha del producto', () => {
  it('muestra precio, presentaciones y la tabla de equivalencias del arroz', async () => {
    renderAt(`/producto/${await productIdByName('Arroz extra (EJEMPLO)')}`);
    const price = await screen.findByLabelText('Precio registrado');
    expect(price.textContent).toContain('S/ 12.00');
    expect(price.textContent).toContain('por kg');

    const presentations = screen.getByRole('region', { name: 'Presentaciones' });
    expect(presentations.textContent).toContain('Bolsa 5 kg');
    expect(presentations.textContent).toContain('S/ 55.00');

    const rows = within(screen.getByRole('region', { name: 'Precios equivalentes' })).getAllByRole('row').slice(1);
    expect(rows.map((r) => r.textContent)).toEqual([
      '1 kgS/ 12.00',
      '½ kgS/ 6.00',
      '¼ kgS/ 3.00',
      '100 gS/ 1.20',
      '50 gS/ 0.60',
      '10 gS/ 0.12',
      '1 gS/ 0.01redondeado · exacto S/ 0.012',
    ]);
    expect(screen.getByText(/Precio por gramo: S\/ 0.0120/)).toBeTruthy();
  });

  it('huevos: docena y media docena desde el precio por unidad', async () => {
    renderAt(`/producto/${await productIdByName('Huevos (EJEMPLO)')}`);
    const table = await screen.findByRole('region', { name: 'Precios equivalentes' });
    expect(within(table).getAllByRole('row').slice(1).map((r) => r.textContent)).toEqual([
      '1 unidadS/ 0.60',
      '½ docenaS/ 3.60',
      '1 docenaS/ 7.20',
    ]);
  });

  it('presentaciones comerciales no muestran tabla de equivalencias', async () => {
    renderAt(`/producto/${await productIdByName('Gaseosa 500 ml (EJEMPLO)')}`);
    await screen.findByLabelText('Precio registrado');
    expect(screen.queryByRole('region', { name: 'Precios equivalentes' })).toBeNull();
  });

  it('registra la consulta y aparece en Inicio', async () => {
    const id = await productIdByName('Azúcar rubia (EJEMPLO)');
    renderAt(`/producto/${id}`);
    await screen.findByLabelText('Precio registrado');
    await expect.poll(async () => (await db.productViews.get(id))?.count).toBe(1);
    cleanup();
    renderAt('/');
    const recent = await screen.findByRole('list', { name: 'Consultados recientemente' });
    expect(recent.textContent).toContain('Azúcar rubia (EJEMPLO)');
  });
});

describe('inicio', () => {
  it('muestra los últimos agregados y los últimos cambios de precio', async () => {
    const id = await productIdByName('Arroz extra (EJEMPLO)');
    const kilo = (await db.presentations.where('productId').equals(id).toArray()).find((p) => p.isPricingBase)!;
    await changePrice(db, { presentationId: kilo.id, newPrice: '12.80' });
    renderAt('/');
    expect((await screen.findByRole('list', { name: 'Últimos agregados' })).children).toHaveLength(5);
    const changes = await screen.findByRole('list', { name: 'Últimos precios actualizados' });
    expect(changes.textContent).toContain('S/ 12.00 → S/ 12.80');
  });
});

describe('datos de ejemplo desde Configuración', () => {
  it('borra y vuelve a cargar los productos de ejemplo', async () => {
    window.confirm = () => true;
    adminSession.unlock(5);
    renderAt('/admin/configuracion');
    fireEvent.click(await screen.findByRole('button', { name: 'Borrar productos de ejemplo' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Borrar' }));
    expect((await screen.findByRole('status')).textContent).toBe('Se borraron 10 productos de ejemplo.');
    fireEvent.click(screen.getByRole('button', { name: 'Cargar productos de ejemplo' }));
    await expect.poll(() => screen.getByRole('status').textContent).toBe('Se cargaron 10 productos de ejemplo.');
    expect(await db.products.count()).toBe(10);
  });
});

/** Pruebas de la pantalla de búsqueda con los productos de ejemplo ficticios. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { routes } from '../../src/app/routes';
import { CatalogDB, setDB } from '../../src/db/database';
import { loadExampleProducts, seedCategoriesOnce } from '../../src/db/seed';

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
  // Deja terminar las consultas pendientes antes de cerrar la base.
  await new Promise((resolve) => setTimeout(resolve, 20));
  db.close();
  await CatalogDB.delete(dbName);
});

function renderSearch(path = '/buscar') {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

const type = (text: string) => fireEvent.change(screen.getByRole('searchbox'), { target: { value: text } });

describe('pantalla de búsqueda', () => {
  it('muestra resultados mientras se escribe', async () => {
    renderSearch();
    type('ARRO');
    expect(await screen.findByText('1 producto encontrado')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Arroz extra/ }).textContent).toContain('S/ 12.00');
  });

  it('agrupa los resultados por categoría', async () => {
    renderSearch();
    type('ejemplo');
    await screen.findByText('10 productos encontrados');
    expect(screen.getByRole('region', { name: 'Arroz' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Lácteos' })).toBeTruthy();
  });

  it('tolera errores de escritura', async () => {
    renderSearch();
    type('lentjas');
    expect(await screen.findByRole('link', { name: /Lentejas/ })).toBeTruthy();
  });

  it('avisa cuando el producto no está registrado', async () => {
    renderSearch();
    type('chocolate');
    expect(await screen.findByText('«chocolate» no está registrado')).toBeTruthy();
  });

  it('toca un resultado, abre la ficha y al volver conserva la búsqueda', async () => {
    const router = renderSearch();
    type('azucar');
    fireEvent.click(await screen.findByRole('link', { name: /Azúcar rubia/ }));
    expect(await screen.findByLabelText('Precio registrado')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Atrás' }));
    expect(await screen.findByRole('link', { name: /Azúcar rubia/ })).toBeTruthy();
    expect(router.state.location.search).toBe('?q=azucar');
  });

  it('no muestra productos desactivados', async () => {
    const huevos = await db.products.filter((p) => p.name.startsWith('Huevos')).first();
    await db.products.update(huevos!.id, { status: 'inactive' });
    renderSearch('/buscar?q=huevos');
    expect(await screen.findByText('«huevos» no está registrado')).toBeTruthy();
  });
});

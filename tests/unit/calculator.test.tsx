/** Pruebas de la calculadora con productos de ejemplo ficticios. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { routes } from '../../src/app/routes';
import { CatalogDB, setDB } from '../../src/db/database';
import { loadExampleProducts, seedCategoriesOnce } from '../../src/db/seed';
import { updateSettings } from '../../src/db/repositories/settings';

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
  await new Promise((resolve) => setTimeout(resolve, 20));
  db.close();
  await CatalogDB.delete(dbName);
});

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

const idOf = async (prefix: string) => (await db.products.filter((p) => p.name.startsWith(prefix)).first())!.id;
const result = () => screen.getByLabelText('Resultado');
const setQty = async (value: string) =>
  fireEvent.change(await screen.findByRole('textbox', { name: 'Cantidad' }), { target: { value } });
const unit = (name: string) => within(screen.getByRole('group', { name: 'Unidad' })).getByRole('button', { name });

describe('calculadora', () => {
  it('busca, elige el producto y calcula 350 g de azúcar = S/ 1.75 sin pulsar botones', async () => {
    renderAt('/calculadora');
    fireEvent.change(await screen.findByRole('searchbox'), { target: { value: 'azucar' } });
    fireEvent.click(await screen.findByRole('button', { name: /Azúcar rubia/ }));
    await setQty('350');
    expect(result().textContent).toContain('S/ 1.75');
    expect(result().textContent).toContain('350 g de Azúcar rubia');
  });

  it('cambia de unidad y recalcula al instante', async () => {
    renderAt(`/calculadora?producto=${await idOf('Arroz')}`);
    await setQty('2');
    fireEvent.click(unit('kg'));
    expect(result().textContent).toContain('S/ 24.00');
    fireEvent.click(unit('½ kg'));
    expect(result().textContent).toContain('S/ 12.00');
    fireEvent.click(unit('g'));
    expect(result().textContent).toContain('S/ 0.02');
  });

  it('acepta coma decimal: 1,5 kg de arroz = S/ 18.00', async () => {
    renderAt(`/calculadora?producto=${await idOf('Arroz')}`);
    await setQty('1,5');
    fireEvent.click(unit('kg'));
    expect(result().textContent).toContain('S/ 18.00');
  });

  it('marca cuando el importe está redondeado y muestra el exacto', async () => {
    renderAt(`/calculadora?producto=${await idOf('Arroz')}`);
    await setQty('333');
    expect(result().textContent).toContain('S/ 4.00');
    expect(result().textContent).toContain('Redondeado · exacto S/ 3.996');
  });

  it('usa el criterio de redondeo de la configuración', async () => {
    await updateSettings(db, { rounding: 'diez_centimos_arriba' });
    renderAt(`/calculadora?producto=${await idOf('Arroz')}`);
    await setQty('333');
    expect(result().textContent).toContain('S/ 4.00');
    await setQty('310');
    expect(result().textContent).toContain('S/ 3.80'); // exacto 3.72 → arriba a 3.80
  });

  it('solo ofrece unidades compatibles: el arroz no se pide en litros ni unidades', async () => {
    renderAt(`/calculadora?producto=${await idOf('Arroz')}`);
    await screen.findByRole('textbox', { name: 'Cantidad' });
    const names = within(screen.getByRole('group', { name: 'Unidad' })).getAllByRole('button').map((b) => b.textContent);
    expect(names).toEqual(['g', 'kg', '½ kg', '¼ kg']);
  });

  it('aceite con densidad registrada: también se puede pedir en gramos', async () => {
    renderAt(`/calculadora?producto=${await idOf('Aceite')}`);
    await setQty('460');
    fireEvent.click(unit('g'));
    expect(result().textContent).toContain('S/ 5.00');
  });

  it('huevos por unidad y docena', async () => {
    renderAt(`/calculadora?producto=${await idOf('Huevos')}`);
    await setQty('2');
    fireEvent.click(unit('docenas'));
    expect(result().textContent).toContain('S/ 14.40');
  });

  it('otra presentación: 3 bolsas de 5 kg de arroz = S/ 165.00', async () => {
    renderAt(`/calculadora?producto=${await idOf('Arroz')}`);
    fireEvent.click(within(await screen.findByRole('group', { name: 'Presentación' })).getByRole('button', { name: 'Bolsa 5 kg' }));
    await setQty('3');
    expect(result().textContent).toContain('S/ 165.00');
  });

  it('cantidades rápidas', async () => {
    renderAt(`/calculadora?producto=${await idOf('Arroz')}`);
    fireEvent.click(within(await screen.findByRole('group', { name: 'Cantidades rápidas' })).getByRole('button', { name: '250 g' }));
    expect(result().textContent).toContain('S/ 3.00');
  });

  it('desde la ficha: "Calcular otra cantidad" abre la calculadora con el producto elegido', async () => {
    renderAt(`/producto/${await idOf('Lentejas')}`);
    fireEvent.click(await screen.findByRole('link', { name: /Calcular otra cantidad/ }));
    await setQty('500');
    expect(result().textContent).toContain('S/ 4.20');
    expect(screen.getByRole('button', { name: 'Atrás' })).toBeTruthy();
  });

  it('cantidad no válida: no muestra precio', async () => {
    renderAt(`/calculadora?producto=${await idOf('Arroz')}`);
    await setQty('1.2.3');
    expect(screen.getByRole('alert').textContent).toContain('cantidad válida');
  });
});

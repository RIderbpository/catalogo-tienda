/** Etapa 8: historial de precios (serie, variaciones, pantallas). Datos ficticios "(EJEMPLO)". */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { routes } from '../../src/app/routes';
import { CatalogDB, setDB } from '../../src/db/database';
import { loadExampleProducts, seedCategoriesOnce } from '../../src/db/seed';
import { changePrice } from '../../src/db/repositories/prices';
import { adminSession } from '../../src/services/adminSession';
import { buildPriceSeries, formatVariation, periodStart, variation } from '../../src/domain/history';
import { formatMoney } from '../../src/domain/pricing';

describe('serie de precios', () => {
  const since = '2026-01-01T00:00:00.000Z';
  const now = '2026-12-01T00:00:00.000Z';

  it('sin cambios: el precio actual desde el registro hasta hoy', () => {
    const s = buildPriceSeries([], '5', since, now);
    expect(s.map((p) => [p.date, p.price.toFixed(2), p.isChange])).toEqual([
      [since, '5.00', false],
      [now, '5.00', false],
    ]);
  });

  it('con cambios desordenados: empieza en el precio anterior al primer cambio', () => {
    const s = buildPriceSeries(
      [
        { oldPrice: '5.5', newPrice: '6', changedAt: '2026-06-01T00:00:00.000Z' },
        { oldPrice: '5', newPrice: '5.5', changedAt: '2026-03-01T00:00:00.000Z' },
      ],
      '6',
      since,
      now,
    );
    expect(s.map((p) => [p.date.slice(0, 7), p.price.toFixed(2), p.isChange])).toEqual([
      ['2026-01', '5.00', false],
      ['2026-03', '5.50', true],
      ['2026-06', '6.00', true],
      ['2026-12', '6.00', false],
    ]);
  });

  it('precio de compra registrado por primera vez: no hay punto inicial', () => {
    const s = buildPriceSeries([{ newPrice: '4', changedAt: '2026-05-01T00:00:00.000Z' }], '4', since, now);
    expect(s.map((p) => p.price.toFixed(2))).toEqual(['4.00', '4.00']);
    expect(s[0]!.isChange).toBe(true);
  });

  it('variación con signo y porcentaje', () => {
    expect(formatVariation(variation('5', '5.5')!, formatMoney)).toBe('+S/ 0.50 (+10.0 %)');
    expect(formatVariation(variation('10', '9')!, formatMoney)).toBe('−S/ 1.00 (−10.0 %)');
    expect(variation('0', '1')!.percent).toBeUndefined();
    expect(variation(undefined, '1')).toBeUndefined();
    expect(variation('3', '3')!.direction).toBe('same');
  });

  it('inicio de periodo', () => {
    const now = new Date('2026-12-31T00:00:00.000Z');
    expect(periodStart('7', now)).toBe('2026-12-24T00:00:00.000Z');
    expect(periodStart('todo', now)).toBeUndefined();
  });
});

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
  const presentations = await db.presentations.where('productId').equals(p.id).sortBy('sortOrder');
  return { ...p, presentations };
}

describe('historial de un producto', () => {
  it('sin cambios lo indica', async () => {
    const azucar = await product('Azúcar rubia (EJEMPLO)');
    renderAt(`/producto/${azucar.id}/historial`);
    expect(await screen.findByText('Este precio no ha cambiado')).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('muestra gráfico, resumen y cada cambio del más reciente al más antiguo', async () => {
    const azucar = await product('Azúcar rubia (EJEMPLO)');
    const presentationId = azucar.presentations[0]!.id;
    await changePrice(db, { presentationId, newPrice: '5.50', reason: 'Subió el proveedor' });
    await changePrice(db, { presentationId, newPrice: '5.20' });
    await changePrice(db, { presentationId, newPrice: '3.00', kind: 'purchase' });
    renderAt(`/producto/${azucar.id}/historial`);

    const list = await screen.findByRole('list', { name: 'Lista de cambios' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(2); // el de compra no se muestra sin el panel abierto
    expect(items[0]!.textContent).toContain('S/ 5.50 → S/ 5.20');
    expect(items[0]!.textContent).toContain('▼ Bajó −S/ 0.30 (−5.5 %)');
    expect(items[1]!.textContent).toContain('▲ Subió +S/ 0.50 (+10.0 %)');
    expect(items[1]!.textContent).toContain('Motivo: Subió el proveedor');

    const summary = screen.getByLabelText('Resumen');
    expect(summary.textContent).toContain('S/ 5.20');
    expect(summary.textContent).toContain('▲ 4.0 %');
    expect(summary.textContent).toContain('+S/ 0.20');
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain('2 cambios');
    expect(screen.queryByRole('button', { name: 'Precio de compra' })).toBeNull();
  });

  it('con el panel abierto también muestra el precio de compra', async () => {
    const azucar = await product('Azúcar rubia (EJEMPLO)');
    await changePrice(db, { presentationId: azucar.presentations[0]!.id, newPrice: '3.00', kind: 'purchase' });
    adminSession.unlock(5);
    renderAt(`/producto/${azucar.id}/historial`);
    fireEvent.click(await screen.findByRole('button', { name: 'Precio de compra' }));
    const list = await screen.findByRole('list', { name: 'Lista de cambios' });
    expect(list.textContent).toContain('Primer registro');
    expect(list.textContent).toContain('S/ 3.00');
  });

  it('se elige la presentación', async () => {
    const huevos = await product('Huevos (EJEMPLO)');
    const docena = huevos.presentations.find((p) => p.name === 'Docena')!;
    await changePrice(db, { presentationId: docena.id, newPrice: '7.50' });
    renderAt(`/producto/${huevos.id}/historial`);
    expect(await screen.findByText('Este precio no ha cambiado')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Docena' }));
    expect((await screen.findByRole('list', { name: 'Lista de cambios' })).textContent).toContain('S/ 7.00 → S/ 7.50');
  });

  it('el gráfico muestra el precio del punto tocado', async () => {
    const azucar = await product('Azúcar rubia (EJEMPLO)');
    await changePrice(db, { presentationId: azucar.presentations[0]!.id, newPrice: '5.50' });
    renderAt(`/producto/${azucar.id}/historial`);
    const chart = await screen.findByRole('img');
    chart.focus();
    const tooltip = () => document.querySelector('.chart-tooltip')?.textContent;
    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    await waitFor(() => expect(tooltip()).toContain('S/ 5.00'));
    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    await waitFor(() => expect(tooltip()).toContain('S/ 5.50'));
  });

  it('la ficha del producto enlaza al historial con el último cambio', async () => {
    const azucar = await product('Azúcar rubia (EJEMPLO)');
    renderAt(`/producto/${azucar.id}`);
    const link = await screen.findByRole('link', { name: /Historial de precios/ });
    expect(link.textContent).toContain('Sin cambios desde que se registró');
    await changePrice(db, { presentationId: azucar.presentations[0]!.id, newPrice: '6' });
    await expect.poll(() => link.textContent).toContain('▲ Subió +S/ 1.00 (+20.0 %)');
    expect(link.getAttribute('href')).toBe(`/producto/${azucar.id}/historial`);
  });
});

describe('historial general (administración)', () => {
  beforeEach(() => adminSession.unlock(5));

  it('lista los cambios con filtros de tipo y producto', async () => {
    const azucar = await product('Azúcar rubia (EJEMPLO)');
    const arroz = await product('Arroz extra (EJEMPLO)');
    await changePrice(db, { presentationId: azucar.presentations[0]!.id, newPrice: '5.50' });
    await changePrice(db, { presentationId: arroz.presentations[0]!.id, newPrice: '11.00' });
    await changePrice(db, { presentationId: arroz.presentations[0]!.id, newPrice: '9.00', kind: 'purchase' });
    renderAt('/admin/historial');

    const list = await screen.findByRole('list', { name: 'Cambios de precio' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByLabelText('Resumen').textContent).toBe('Cambios2▲ Subidas1▼ Bajadas1');

    fireEvent.click(screen.getByRole('button', { name: 'Todos' }));
    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: 'Compra' }));
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    expect(list.textContent).toContain('Kilo · compra');

    fireEvent.click(screen.getByRole('button', { name: 'Venta' }));
    fireEvent.change(screen.getByLabelText('Filtrar por producto'), { target: { value: 'AZUCAR' } });
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    expect(within(list).getByRole('link', { name: 'Azúcar rubia (EJEMPLO)' }).getAttribute('href')).toBe(`/producto/${azucar.id}/historial`);
  });

  it('filtra por periodo', async () => {
    const azucar = await product('Azúcar rubia (EJEMPLO)');
    await changePrice(db, { presentationId: azucar.presentations[0]!.id, newPrice: '5.50' });
    // Un cambio antiguo (hace 60 días), escrito directamente para la prueba.
    const old = new Date(Date.now() - 60 * 86_400_000).toISOString();
    await db.priceChanges.add({ id: 'antiguo', productId: azucar.id, presentationId: azucar.presentations[0]!.id, kind: 'sale', oldPrice: '4.80', newPrice: '5', changedAt: old });
    renderAt('/admin/historial');
    const list = await screen.findByRole('list', { name: 'Cambios de precio' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: '90 días' }));
    await expect.poll(() => within(list).queryAllByRole('listitem').length).toBe(2);
    fireEvent.click(screen.getByRole('button', { name: '7 días' }));
    await expect.poll(() => within(list).queryAllByRole('listitem').length).toBe(1);
  });

  it('sin cambios lo indica', async () => {
    renderAt('/admin/historial');
    expect(await screen.findByText('No hay cambios de precio en este periodo')).toBeTruthy();
  });
});

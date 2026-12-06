/**
 * Pruebas de la administración (Etapa 7): acceso con PIN, formulario de producto,
 * cambio de precio con confirmación, categorías y productos inactivos.
 * Todos los datos son los productos ficticios "(EJEMPLO)".
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { routes } from '../../src/app/routes';
import { CatalogDB, setDB } from '../../src/db/database';
import { loadExampleProducts, seedCategoriesOnce } from '../../src/db/seed';
import { setPin } from '../../src/db/repositories/pin';
import { createProduct, setProductStatus } from '../../src/db/repositories/products';
import { adminSession } from '../../src/services/adminSession';
import { previewPriceChange } from '../../src/features/admin/priceChange';
import { toDecimal } from '../../src/domain/decimal';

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

const mainLabel = () => screen.getByRole('main').getAttribute('aria-label');

function typePin(pin: string, submit: string) {
  for (const digit of pin) fireEvent.click(screen.getByRole('button', { name: digit }));
  fireEvent.click(screen.getByRole('button', { name: submit }));
}

async function product(name: string) {
  const p = await db.products.filter((x) => x.name === name).first();
  if (!p) throw new Error(`No existe ${name}`);
  return p;
}

async function categoryId(name: string) {
  const c = await db.categories.filter((x) => x.name === name).first();
  if (!c) throw new Error(`No existe ${name}`);
  return c.id;
}

describe('acceso con PIN', () => {
  it('la primera vez pide crear el PIN dos veces y abre el panel', async () => {
    renderAt('/admin');
    expect(await screen.findByRole('heading', { name: 'Crea un PIN de administración' })).toBeTruthy();
    expect(screen.getByText(/si lo olvidas no se puede recuperar/)).toBeTruthy();
    typePin('2580', 'Seguir');
    expect(screen.getByRole('heading', { name: 'Repite el PIN' })).toBeTruthy();
    typePin('2580', 'Guardar');
    await waitFor(() => expect(mainLabel()).toBe('Administrar'));
    const settings = await db.settings.get('app');
    expect(settings?.pin?.hash).toBeTruthy();
    expect(JSON.stringify(settings)).not.toContain('2580');
  });

  it('si los dos PIN no coinciden, vuelve a empezar', async () => {
    renderAt('/admin');
    await screen.findByRole('heading', { name: 'Crea un PIN de administración' });
    typePin('2580', 'Seguir');
    typePin('2581', 'Guardar');
    expect((await screen.findByRole('alert')).textContent).toContain('no coinciden');
    expect(screen.getByRole('heading', { name: 'Crea un PIN de administración' })).toBeTruthy();
    expect((await db.settings.get('app'))?.pin).toBeUndefined();
  });

  it('el botón Entrar se activa con 4 números como mínimo', async () => {
    await setPin(db, '2468');
    renderAt('/admin');
    await screen.findByRole('heading', { name: 'Escribe tu PIN' });
    for (const d of '246') fireEvent.click(screen.getByRole('button', { name: d }));
    expect((screen.getByRole('button', { name: 'Entrar' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: '8' }));
    expect((screen.getByRole('button', { name: 'Entrar' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('con PIN incorrecto avisa los intentos que quedan; con el correcto abre', async () => {
    await setPin(db, '2468');
    renderAt('/admin/productos');
    await screen.findByRole('heading', { name: 'Escribe tu PIN' });
    typePin('1111', 'Entrar');
    expect((await screen.findByRole('alert')).textContent).toContain('Te quedan 4 intentos');
    typePin('2468', 'Entrar');
    await waitFor(() => expect(mainLabel()).toBe('Productos'));
  });

  it('tras 5 intentos fallidos bloquea el teclado 30 segundos', async () => {
    await setPin(db, '2468');
    renderAt('/admin');
    await screen.findByRole('heading', { name: 'Escribe tu PIN' });
    for (let i = 0; i < 5; i++) {
      typePin('1111', 'Entrar');
      if (i < 4) await screen.findByText(`PIN incorrecto. Te quedan ${4 - i} ${i === 3 ? 'intento' : 'intentos'} antes de una espera de 30 segundos.`);
    }
    expect(await screen.findByText(/Demasiados intentos\. Espera (29|30) segundos/)).toBeTruthy();
    expect((screen.getByRole('button', { name: '1' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('«Cerrar panel» vuelve a pedir el PIN', async () => {
    await setPin(db, '2468');
    adminSession.unlock(5);
    renderAt('/admin');
    fireEvent.click(await screen.findByRole('button', { name: /Cerrar panel/ }));
    expect(await screen.findByRole('heading', { name: 'Escribe tu PIN' })).toBeTruthy();
  });

  it('cambiar el PIN exige el actual', async () => {
    await setPin(db, '2468');
    adminSession.unlock(5);
    renderAt('/admin/pin');
    await screen.findByRole('heading', { name: 'Escribe tu PIN actual' });
    typePin('1111', 'Seguir');
    expect((await screen.findByRole('alert')).textContent).toContain('no es correcto');
    typePin('2468', 'Seguir');
    await screen.findByRole('heading', { name: /PIN nuevo/ });
    typePin('1357', 'Seguir');
    typePin('1357', 'Guardar');
    expect(await screen.findByRole('heading', { name: 'PIN cambiado' })).toBeTruthy();
  });
});

describe('formulario de producto', () => {
  beforeEach(() => adminSession.unlock(5));

  it('muestra los errores junto a cada casilla', async () => {
    renderAt('/admin/producto/nuevo');
    const form = await screen.findByRole('form', { name: 'Nuevo producto' });
    fireEvent.click(within(form).getByRole('button', { name: 'Guardar producto' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Revisa los datos marcados antes de guardar.');
    expect(screen.getByText('Escribe el nombre del producto.')).toBeTruthy();
    expect(screen.getByText('Elige una categoría.')).toBeTruthy();
    expect(screen.getByText('Escribe un precio válido (por ejemplo 12.50).')).toBeTruthy();
    expect(screen.getByLabelText('Nombre *').getAttribute('aria-invalid')).toBe('true');
  });

  it('registra un producto nuevo y abre su ficha', async () => {
    renderAt('/admin/producto/nuevo');
    await screen.findByRole('form', { name: 'Nuevo producto' });
    fireEvent.change(screen.getByLabelText('Nombre *'), { target: { value: 'Quinua (EJEMPLO)' } });
    fireEvent.change(screen.getByLabelText('Categoría *'), { target: { value: await categoryId('Granos y menestras') } });
    fireEvent.change(screen.getByLabelText('Otros nombres'), { target: { value: 'quinoa, kinua' } });
    fireEvent.change(screen.getByLabelText('Precio de venta (S/)'), { target: { value: '14,50' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar producto' }));
    expect(await screen.findAllByRole('heading', { level: 1, name: 'Quinua (EJEMPLO)' })).toHaveLength(2);
    expect(screen.getByLabelText('Precio registrado').textContent).toContain('S/ 14.50');
    const saved = await product('Quinua (EJEMPLO)');
    expect(saved.synonyms).toEqual(['quinoa', 'kinua']);
  });

  it('avisa si ya existe un producto con el mismo nombre y marca', async () => {
    renderAt('/admin/producto/nuevo');
    await screen.findByRole('form', { name: 'Nuevo producto' });
    fireEvent.change(screen.getByLabelText('Nombre *'), { target: { value: 'azúcar RUBIA (ejemplo)' } });
    fireEvent.change(screen.getByLabelText('Categoría *'), { target: { value: await categoryId('Azúcar') } });
    fireEvent.change(screen.getByLabelText('Precio de venta (S/)'), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar producto' }));
    const dialog = await screen.findByRole('dialog', { name: '¿Producto repetido?' });
    expect(dialog.textContent).toContain('Azúcar rubia (EJEMPLO)');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Revisar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(await db.products.count()).toBe(10);
    fireEvent.click(screen.getByRole('button', { name: 'Guardar producto' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Guardar igual' }));
    await waitFor(() => expect(mainLabel()).toBe('Ficha del producto'));
    expect(await db.products.count()).toBe(11);
  });

  it('al editar, los precios guardados no se pueden cambiar desde el formulario', async () => {
    const leche = await product('Leche evaporada (EJEMPLO)');
    renderAt(`/admin/producto/${leche.id}`);
    await screen.findByRole('form', { name: 'Editar producto' });
    const prices = screen.getAllByLabelText('Precio de venta (S/)') as HTMLInputElement[];
    expect(prices.map((p) => p.value)).toEqual(['4.2', '96']);
    expect(prices.every((p) => p.readOnly)).toBe(true);
    expect(screen.getAllByRole('link', { name: /Cambiar precio/ })).toHaveLength(2);

    fireEvent.change(screen.getByLabelText('Marca'), { target: { value: 'Marca ficticia' } });
    fireEvent.click(screen.getByRole('button', { name: 'Agregar otra presentación' }));
    const card = screen.getByRole('group', { name: 'Presentación 3' });
    fireEvent.change(within(card).getByLabelText('Nombre'), { target: { value: 'Six pack' } });
    fireEvent.change(within(card).getByLabelText('Unidad'), { target: { value: 'package' } });
    fireEvent.change(within(card).getByLabelText('Precio de venta (S/)'), { target: { value: '24.90' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(mainLabel()).toBe('Ficha del producto'));
    const presentations = await db.presentations.where('productId').equals(leche.id).sortBy('sortOrder');
    expect(presentations.map((p) => [p.name, p.salePrice])).toEqual([
      ['Lata', '4.2'],
      ['Caja x24', '96'],
      ['Six pack', '24.9'],
    ]);
    expect((await db.products.get(leche.id))?.brand).toBe('Marca ficticia');
  });

  it('registra un producto que se vende solo por caja o saco', async () => {
    renderAt('/admin/producto/nuevo');
    await screen.findByRole('form', { name: 'Nuevo producto' });
    fireEvent.change(screen.getByLabelText('Nombre *'), { target: { value: 'Arroz en saco (EJEMPLO)' } });
    fireEvent.change(screen.getByLabelText('Categoría *'), { target: { value: await categoryId('Arroz') } });
    fireEvent.change(screen.getByLabelText('Tipo de venta *'), { target: { value: 'pack' } });
    const options = Array.from((screen.getByLabelText('Unidad') as HTMLSelectElement).options).map((o) => o.value);
    expect(options).toEqual(expect.arrayContaining(['box', 'sack', 'bag']));
    expect(options).not.toContain('kg');
    fireEvent.change(screen.getByLabelText('Unidad'), { target: { value: 'sack' } });
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Saco 50 kg' } });
    fireEvent.change(screen.getByLabelText('Precio de venta (S/)'), { target: { value: '150' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar producto' }));
    expect(await screen.findByText('Por caja o saco')).toBeTruthy();
    expect(screen.getByLabelText('Precio registrado').textContent).toContain('S/ 150.00por saco');
  });

  it('botones rápidos: por caja, por saco y por docena', async () => {
    renderAt('/admin/producto/nuevo');
    await screen.findByRole('form', { name: 'Nuevo producto' });
    const quick = screen.getByRole('group', { name: 'Agregar rápido' });
    fireEvent.click(within(quick).getByRole('button', { name: 'Por caja' }));
    fireEvent.click(within(quick).getByRole('button', { name: 'Por saco' }));
    const unitOf = (n: number) => (within(screen.getByRole('group', { name: `Presentación ${n}` })).getByLabelText('Unidad') as HTMLSelectElement).value;
    const nameOf = (n: number) => (within(screen.getByRole('group', { name: `Presentación ${n}` })).getByLabelText('Nombre') as HTMLInputElement).value;
    expect([unitOf(2), nameOf(2), unitOf(3), nameOf(3)]).toEqual(['box', 'Caja', 'sack', 'Saco']);
    // La docena pasa el producto a «por unidad» (el kilo se cambia por unidad).
    fireEvent.click(within(quick).getByRole('button', { name: 'Por docena' }));
    expect((screen.getByLabelText('Tipo de venta *') as HTMLSelectElement).value).toBe('unit');
    expect([unitOf(1), unitOf(4), nameOf(4)]).toEqual(['unit', 'dozen', 'Docena']);
  });

  it('cajas chica, mediana y grande, cada una con su precio', async () => {
    renderAt('/admin/producto/nuevo');
    await screen.findByRole('form', { name: 'Nuevo producto' });
    fireEvent.change(screen.getByLabelText('Nombre *'), { target: { value: 'Galletas surtidas (EJEMPLO)' } });
    fireEvent.change(screen.getByLabelText('Categoría *'), { target: { value: await categoryId('Galletas') } });
    fireEvent.change(screen.getByLabelText('Tipo de venta *'), { target: { value: 'pack' } });
    const quick = screen.getByRole('group', { name: 'Agregar rápido' });
    fireEvent.click(within(quick).getByRole('button', { name: 'Por caja' }));
    fireEvent.click(within(quick).getByRole('button', { name: 'Por caja' }));
    const sizes: [number, string, string][] = [[1, 'Chica', '10'], [2, 'Mediana', '18'], [3, 'Grande', '30']];
    for (const [n, size, price] of sizes) {
      const card = screen.getByRole('group', { name: `Presentación ${n}` });
      fireEvent.click(within(card).getByRole('button', { name: size }));
      fireEvent.change(within(card).getByLabelText('Precio de venta (S/)'), { target: { value: price } });
    }
    const card1 = screen.getByRole('group', { name: 'Presentación 1' });
    fireEvent.change(within(card1).getByLabelText('Nombre'), { target: { value: 'Caja chica x12' } });
    fireEvent.click(within(card1).getByRole('button', { name: 'Grande' }));
    expect((within(card1).getByLabelText('Nombre') as HTMLInputElement).value).toBe('Caja grande x12');
    fireEvent.click(within(card1).getByRole('button', { name: 'Chica' }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar producto' }));
    await screen.findByText('Por caja o saco');
    const saved = await product('Galletas surtidas (EJEMPLO)');
    const pres = await db.presentations.where('productId').equals(saved.id).sortBy('sortOrder');
    expect(pres.map((p) => [p.name, p.unitCode, p.salePrice])).toEqual([
      ['Caja chica x12', 'box', '10'],
      ['Caja mediana', 'box', '18'],
      ['Caja grande', 'box', '30'],
    ]);
  });

  it('al cambiar el tipo de venta, ajusta las unidades que ya no corresponden', async () => {
    renderAt('/admin/producto/nuevo');
    await screen.findByRole('form', { name: 'Nuevo producto' });
    expect((screen.getByLabelText('Unidad') as HTMLSelectElement).value).toBe('kg');
    fireEvent.change(screen.getByLabelText('Tipo de venta *'), { target: { value: 'volume' } });
    expect((screen.getByLabelText('Unidad') as HTMLSelectElement).value).toBe('l');
    expect((screen.getByLabelText('Nombre') as HTMLInputElement).value).toBe('Litro');
    const options = Array.from((screen.getByLabelText('Unidad') as HTMLSelectElement).options).map((o) => o.value);
    expect(options).toContain('ml');
    expect(options).not.toContain('kg');
  });

  it('desactivar un producto lo saca del catálogo y lo lleva a inactivos', async () => {
    const harina = await product('Harina sin preparar (EJEMPLO)');
    renderAt(`/admin/producto/${harina.id}`);
    fireEvent.click(await screen.findByRole('button', { name: 'Desactivar producto' }));
    const dialog = await screen.findByRole('dialog', { name: '¿Desactivar este producto?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Desactivar' }));
    await waitFor(() => expect(mainLabel()).toBe('Productos inactivos'));
    expect(await screen.findByText('Harina sin preparar (EJEMPLO)')).toBeTruthy();
    expect((await db.products.get(harina.id))?.status).toBe('inactive');
  });

  it('la ficha del producto tiene accesos para editar y cambiar precio', async () => {
    const huevos = await product('Huevos (EJEMPLO)');
    renderAt(`/producto/${huevos.id}`);
    expect((await screen.findByRole('link', { name: 'Editar' })).getAttribute('href')).toBe(`/admin/producto/${huevos.id}`);
    expect(screen.getByRole('link', { name: 'Cambiar precio' }).getAttribute('href')).toBe(`/admin/precio/${huevos.id}`);
  });
});

describe('cambio de precio', () => {
  beforeEach(() => adminSession.unlock(5));

  it('muestra anterior, nuevo, diferencia y porcentaje, y guarda al confirmar', async () => {
    const azucar = await product('Azúcar rubia (EJEMPLO)');
    renderAt(`/admin/precio/${azucar.id}`);
    expect((await screen.findByLabelText('Precio actual')).textContent).toContain('S/ 5.00');
    fireEvent.change(screen.getByLabelText('Precio nuevo (S/)'), { target: { value: '5.50' } });
    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'Subió el proveedor' } });
    fireEvent.click(screen.getByRole('button', { name: 'Revisar cambio' }));

    const dialog = await screen.findByRole('dialog', { name: '¿Confirmas el cambio de precio?' });
    expect(within(dialog).getByLabelText('Precio anterior y nuevo').textContent).toBe('S/ 5.00→S/ 5.50');
    expect(dialog.textContent).toContain('Diferencia: +S/ 0.50 (+10.0 %)');
    expect(dialog.textContent).toContain('Motivo: Subió el proveedor');
    expect(within(dialog).queryByRole('alert')).toBeNull();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Sí, cambiar precio' }));
    expect((await screen.findByRole('status')).textContent).toContain('cambiado a S/ 5.50');
    const [presentation] = await db.presentations.where('productId').equals(azucar.id).toArray();
    expect(toDecimal(presentation!.salePrice).eq('5.5')).toBe(true);
    const history = await db.priceChanges.where('productId').equals(azucar.id).toArray();
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({ oldPrice: '5', newPrice: '5.5', kind: 'sale', reason: 'Subió el proveedor' });
  });

  it('cancelar no cambia nada', async () => {
    const azucar = await product('Azúcar rubia (EJEMPLO)');
    renderAt(`/admin/precio/${azucar.id}`);
    fireEvent.change(await screen.findByLabelText('Precio nuevo (S/)'), { target: { value: '6' } });
    fireEvent.click(screen.getByRole('button', { name: 'Revisar cambio' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(await db.priceChanges.count()).toBe(0);
  });

  it('advierte de un cambio grande (posible error de tipeo)', async () => {
    const azucar = await product('Azúcar rubia (EJEMPLO)');
    renderAt(`/admin/precio/${azucar.id}`);
    fireEvent.change(await screen.findByLabelText('Precio nuevo (S/)'), { target: { value: '50' } });
    fireEvent.click(screen.getByRole('button', { name: 'Revisar cambio' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('alert').textContent).toContain('Es un cambio grande');
    expect(dialog.textContent).toContain('(+900.0 %)');
  });

  it('rechaza precios inválidos o iguales al actual', async () => {
    const azucar = await product('Azúcar rubia (EJEMPLO)');
    renderAt(`/admin/precio/${azucar.id}`);
    const input = await screen.findByLabelText('Precio nuevo (S/)');
    fireEvent.change(input, { target: { value: 'abc' } });
    fireEvent.click(screen.getByRole('button', { name: 'Revisar cambio' }));
    expect(await screen.findByText('Escribe un precio válido (por ejemplo 12.50).')).toBeTruthy();
    fireEvent.change(input, { target: { value: '5.00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Revisar cambio' }));
    expect(await screen.findByText('El precio nuevo es igual al actual.')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('elige la presentación y el precio de compra', async () => {
    const huevos = await product('Huevos (EJEMPLO)');
    renderAt(`/admin/precio/${huevos.id}`);
    fireEvent.click(await screen.findByRole('button', { name: 'Docena' }));
    expect(screen.getByLabelText('Precio actual').textContent).toContain('S/ 7.00');
    fireEvent.click(screen.getByRole('button', { name: 'Precio de compra' }));
    expect(screen.getByText('Sin precio de compra registrado.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Precio nuevo (S/)'), { target: { value: '6.20' } });
    fireEvent.click(screen.getByRole('button', { name: 'Revisar cambio' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toContain('No tenía precio de compra registrado.');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Sí, cambiar precio' }));
    await screen.findByRole('status');
    const docena = await db.presentations.filter((p) => p.productId === huevos.id && p.name === 'Docena').first();
    expect(docena?.purchasePrice).toBe('6.2');
    expect(docena?.salePrice).toBe('7');
  });
});

describe('previsualización del cambio de precio', () => {
  it.each([
    ['4.20', '4.50', '0.3', '7.1', false],
    ['10', '7', '-3', '-30', true],
    ['10', '12.99', '2.99', '29.9', false],
    ['0', '1', '1', undefined, false],
  ])('%s → %s', (oldPrice, newPrice, diff, percent, large) => {
    const p = previewPriceChange(oldPrice, newPrice)!;
    expect(p.difference?.toFixed()).toBe(diff);
    expect(p.percent?.toFixed()).toBe(percent);
    expect(p.isLarge).toBe(large);
  });

  it('sin precio anterior no hay diferencia; con texto inválido no hay vista previa', () => {
    expect(previewPriceChange(undefined, '3')?.difference).toBeUndefined();
    expect(previewPriceChange('3', 'x')).toBeNull();
    expect(previewPriceChange('3', '-1')).toBeNull();
  });
});

describe('categorías', () => {
  beforeEach(() => adminSession.unlock(5));

  it('crea una categoría con icono y una subcategoría', async () => {
    renderAt('/admin/categorias');
    fireEvent.click(await screen.findByRole('button', { name: 'Nueva categoría' }));
    const dialog = await screen.findByRole('dialog', { name: 'Nueva categoría' });
    fireEvent.change(within(dialog).getByLabelText('Nombre'), { target: { value: 'Golosinas de prueba' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '🍬' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    expect((await screen.findByRole('status')).textContent).toBe('Categoría «Golosinas de prueba» creada.');
    const created = await db.categories.filter((c) => c.name === 'Golosinas de prueba').first();
    expect(created?.icon).toBe('🍬');

    fireEvent.click(screen.getByRole('button', { name: 'Agregar subcategoría a Golosinas de prueba' }));
    const sub = await screen.findByRole('dialog', { name: 'Nueva subcategoría de Golosinas de prueba' });
    fireEvent.change(within(sub).getByLabelText('Nombre'), { target: { value: 'Chupetes' } });
    fireEvent.click(within(sub).getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByRole('list', { name: 'Subcategorías de Golosinas de prueba' })).toBeTruthy();
    expect((await db.categories.filter((c) => c.name === 'Chupetes').first())?.parentId).toBe(created?.id);
  });

  it('al escribir en la ventana el cursor se queda en la casilla', async () => {
    renderAt('/admin/categorias');
    fireEvent.click(await screen.findByRole('button', { name: 'Nueva categoría' }));
    const input = within(await screen.findByRole('dialog')).getByLabelText('Nombre');
    input.focus();
    for (const text of ['M', 'Ma', 'Mas']) {
      fireEvent.change(input, { target: { value: text } });
      expect(document.activeElement).toBe(input);
    }
    expect(document.body.style.position).toBe('fixed');
  });

  it('no permite nombres repetidos', async () => {
    renderAt('/admin/categorias');
    fireEvent.click(await screen.findByRole('button', { name: 'Nueva categoría' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Nombre'), { target: { value: 'arroz' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    expect(await within(dialog).findByText('Ya existe la categoría «Arroz».')).toBeTruthy();
  });

  it('cambia el orden con las flechas', async () => {
    renderAt('/admin/categorias');
    const list = await screen.findByRole('list', { name: 'Lista de categorías' });
    const first = (list.children[0] as HTMLElement).getAttribute('aria-label')!;
    const second = (list.children[1] as HTMLElement).getAttribute('aria-label')!;
    fireEvent.click(screen.getByRole('button', { name: `Bajar ${first}` }));
    await waitFor(() => expect((list.children[0] as HTMLElement).getAttribute('aria-label')).toBe(second));
    expect((list.children[1] as HTMLElement).getAttribute('aria-label')).toBe(first);
  });

  it('para eliminar una categoría con productos, primero los mueve', async () => {
    const arroz = await categoryId('Arroz');
    const abarrotes = await categoryId('Abarrotes');
    renderAt('/admin/categorias');
    fireEvent.click(await screen.findByRole('button', { name: 'Eliminar Arroz' }));
    const dialog = await screen.findByRole('dialog', { name: '¿Eliminar «Arroz»?' });
    const confirm = within(dialog).getByRole('button', { name: 'Eliminar' }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.change(within(dialog).getByLabelText('Mover sus 1 producto(s) a'), { target: { value: abarrotes } });
    fireEvent.click(confirm);
    expect((await screen.findByRole('status')).textContent).toBe('Categoría «Arroz» eliminada.');
    expect(await db.categories.get(arroz)).toBeUndefined();
    expect((await product('Arroz extra (EJEMPLO)')).categoryId).toBe(abarrotes);
  });
});

describe('productos inactivos', () => {
  beforeEach(() => adminSession.unlock(5));

  it('se reactivan', async () => {
    const gaseosa = await product('Gaseosa 500 ml (EJEMPLO)');
    await setProductStatus(db, gaseosa.id, 'inactive');
    renderAt('/admin/inactivos');
    await screen.findByText('Gaseosa 500 ml (EJEMPLO)');
    fireEvent.click(screen.getByRole('button', { name: 'Reactivar' }));
    expect(await screen.findByText('«Gaseosa 500 ml (EJEMPLO)» volvió al catálogo.')).toBeTruthy();
    expect((await db.products.get(gaseosa.id))?.status).toBe('active');
  });

  it('el borrado definitivo exige escribir ELIMINAR', async () => {
    const created = await createProduct(db, {
      name: 'Producto para borrar (EJEMPLO)',
      categoryId: await categoryId('Abarrotes'),
      saleType: 'unit',
      presentations: [{ name: 'Unidad', unitCode: 'unit', quantity: '1', salePrice: '1' }],
    });
    await setProductStatus(db, created.id, 'inactive');
    renderAt('/admin/inactivos');
    await screen.findByText('Producto para borrar (EJEMPLO)');
    fireEvent.click(screen.getByRole('button', { name: 'Borrar para siempre' }));
    const dialog = await screen.findByRole('dialog', { name: '¿Borrar para siempre?' });
    const confirm = within(dialog).getByRole('button', { name: 'Borrar' }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.change(within(dialog).getByLabelText('Escribe ELIMINAR para confirmar'), { target: { value: 'eliminar' } });
    expect(confirm.disabled).toBe(false);
    fireEvent.click(confirm);
    expect(await screen.findByText('«Producto para borrar (EJEMPLO)» se borró para siempre.')).toBeTruthy();
    expect(await db.products.get(created.id)).toBeUndefined();
    expect(await db.presentations.where('productId').equals(created.id).count()).toBe(0);
  });
});

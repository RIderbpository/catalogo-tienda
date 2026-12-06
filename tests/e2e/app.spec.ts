/**
 * Pruebas de la app compilada, como la verá el iPhone: navegación, instalación (manifest)
 * y funcionamiento sin internet.
 */
import { expect, test, type Page } from '@playwright/test';
import { deflateSync } from 'node:zlib';

const mainLabel = (page: Page) => page.getByRole('main').getAttribute('aria-label');

/** Escribe un PIN con el teclado numérico de la app y pulsa el botón indicado. */
async function typePin(page: Page, pin: string, submit: string) {
  for (const digit of pin) await page.getByRole('button', { name: digit, exact: true }).click();
  await page.getByRole('button', { name: submit }).click();
}

/** Primer ingreso a Administrar: crea el PIN 1234 (solo existe en esta prueba). */
async function createPin(page: Page) {
  await expect(page.getByRole('heading', { name: 'Crea un PIN de administración' })).toBeVisible();
  await typePin(page, '1234', 'Seguir');
  await expect(page.getByRole('heading', { name: 'Repite el PIN' })).toBeVisible();
  await typePin(page, '1234', 'Guardar');
}

/** Carga los 10 productos ficticios desde Configuración (pide crear el PIN primero). */
async function loadExamples(page: Page) {
  await page.goto('./#/admin/configuracion');
  await createPin(page);
  await page.getByRole('button', { name: 'Cargar productos de ejemplo' }).click();
  await expect(page.getByRole('status')).toHaveText(/Se cargaron 10 productos de ejemplo/);
}

/** Imagen PNG de prueba (un degradado), del tamaño indicado. */
function testPng(width: number, height: number): Buffer {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf: Buffer) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, sum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bits
  header[9] = 2; // RGB
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    const row = y * (width * 3 + 1);
    for (let x = 0; x < width; x++) {
      raw[row + 1 + x * 3] = Math.round((x / width) * 255);
      raw[row + 2 + x * 3] = 140;
      raw[row + 3 + x * 3] = Math.round((y / height) * 255);
    }
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

test('abre en Inicio con el nombre de la tienda', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1, name: 'Mi Catálogo' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Secciones principales' })).toBeVisible();
  await page.screenshot({ path: 'test-results/pantallas/01-inicio.png', fullPage: true });
});

test('las 5 pestañas y las pantallas internas se recorren', async ({ page }) => {
  await page.goto('./');
  const tabs = page.getByRole('navigation', { name: 'Secciones principales' });
  const shots: [string, string][] = [
    ['Catálogo', '02-catalogo'],
    ['Calculadora', '03-calculadora'],
    ['Favoritos', '04-favoritos'],
  ];
  for (const [tab, file] of shots) {
    await tabs.getByRole('link', { name: tab }).click();
    await expect.poll(() => mainLabel(page)).toBe(tab);
    await page.screenshot({ path: `test-results/pantallas/${file}.png`, fullPage: true });
  }

  await tabs.getByRole('link', { name: 'Administrar' }).click();
  await expect.poll(() => mainLabel(page)).toBe('Acceso de administración');
  await page.screenshot({ path: 'test-results/pantallas/05-crear-pin.png', fullPage: true });
  await createPin(page);
  await expect.poll(() => mainLabel(page)).toBe('Administrar');
  await page.screenshot({ path: 'test-results/pantallas/05-administrar.png', fullPage: true });

  await page.getByRole('link', { name: 'Copias de seguridad' }).click();
  await expect.poll(() => mainLabel(page)).toBe('Copias de seguridad');
  await page.getByRole('button', { name: 'Atrás' }).click();
  await expect.poll(() => mainLabel(page)).toBe('Administrar');

  await tabs.getByRole('link', { name: 'Inicio' }).click();
  await page.getByRole('button', { name: /Buscar producto/ }).click();
  await expect.poll(() => mainLabel(page)).toBe('Buscar');
  await page.getByRole('searchbox').fill('arro');
  await page.screenshot({ path: 'test-results/pantallas/06-buscar.png', fullPage: true });
});

test('el manifest permite instalarla en la pantalla de inicio', async ({ page, request }) => {
  await page.goto('./');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBeTruthy();
  const manifest = await (await request.get(new URL(href!, page.url()).toString())).json();
  expect(manifest).toMatchObject({ name: 'Mi Catálogo', display: 'standalone', lang: 'es-PE' });
  for (const icon of manifest.icons as { src: string }[]) {
    const res = await request.get(new URL(icon.src, page.url()).toString());
    expect(res.status(), icon.src).toBe(200);
  }
  const touchIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
  expect((await request.get(new URL(touchIcon!, page.url()).toString())).status()).toBe(200);
});

test('funciona sin internet después de la primera visita', async ({ page, context }) => {
  await page.goto('./');
  // Espera a que el service worker termine de guardar la app.
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, { timeout: 15_000 });
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Mi Catálogo' })).toBeVisible();
  await page.getByRole('link', { name: 'Calculadora' }).click();
  await expect.poll(() => mainLabel(page)).toBe('Calculadora');
  await context.setOffline(false);
});

test('al abrir por primera vez crea la base de datos con las 20 categorías', async ({ page }) => {
  await page.goto('./');
  const count = await page.waitForFunction(
    () =>
      new Promise<number>((resolve) => {
        const req = indexedDB.open('mi-catalogo');
        req.onsuccess = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('categories')) return resolve(0);
          const countReq = db.transaction('categories').objectStore('categories').count();
          countReq.onsuccess = () => resolve(countReq.result);
        };
        req.onerror = () => resolve(0);
      }).then((n) => (n === 20 ? n : false)),
    undefined,
    { timeout: 10_000 },
  );
  expect(await count.jsonValue()).toBe(20);
});

test('con productos de ejemplo: categorías, catálogo y ficha', async ({ page }) => {
  await loadExamples(page);

  await page.goto('./#/catalogo/categorias');
  await expect(page.getByRole('link', { name: /Arroz\s*1 producto/ })).toBeVisible();
  await page.screenshot({ path: 'test-results/pantallas/07-categorias.png', fullPage: true });

  await page.goto('./#/catalogo');
  await expect(page.getByRole('list', { name: 'Todos los productos' }).getByRole('listitem')).toHaveCount(10);
  await page.screenshot({ path: 'test-results/pantallas/08-catalogo.png', fullPage: true });

  await page.getByRole('link', { name: /Arroz extra/ }).click();
  await expect(page.getByLabel('Precio registrado')).toContainText('S/ 12.00');
  await expect(page.getByRole('region', { name: 'Precios equivalentes' })).toContainText('S/ 0.60');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/pantallas/09-ficha.png' });

  await page.getByRole('navigation', { name: 'Secciones principales' }).getByRole('link', { name: 'Inicio' }).click();
  await expect(page.getByRole('list', { name: 'Consultados recientemente' })).toContainText('Arroz extra');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/pantallas/10-inicio-con-datos.png', fullPage: true });
});

test('buscador: resultados mientras se escribe, con errores de escritura', async ({ page }) => {
  await loadExamples(page);

  await page.goto('./#/');
  await page.getByRole('button', { name: /Buscar producto/ }).click();
  const box = page.getByRole('searchbox');
  await box.pressSequentially('ARRO');
  await expect(page.getByText('1 producto encontrado')).toBeVisible();
  await box.fill('lentjas');
  await expect(page.getByRole('link', { name: /Lentejas/ })).toBeVisible();
  await box.fill('e');
  await expect(page.getByText(/productos encontrados/)).toBeVisible();
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/pantallas/11-buscar.png' });
  await box.fill('chocolate');
  await expect(page.getByText('«chocolate» no está registrado')).toBeVisible();
});

test('calculadora: 350 g de azúcar = S/ 1.75 escribiendo en el teclado', async ({ page }) => {
  await loadExamples(page);

  await page.goto('./#/calculadora');
  await page.getByRole('searchbox').pressSequentially('azucar');
  await page.getByRole('button', { name: /Azúcar rubia/ }).click();
  await page.getByRole('textbox', { name: 'Cantidad' }).pressSequentially('350');
  await expect(page.getByLabel('Resultado')).toContainText('S/ 1.75');
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/pantallas/12-calculadora.png' });
});

test('administración: PIN, producto nuevo con foto y cambio de precio', async ({ page }) => {
  await loadExamples(page);

  // Producto nuevo con foto grande: se reduce a 1024 px y se guarda como JPEG.
  await page.goto('./#/admin/producto/nuevo');
  await page.getByLabel('Nombre *').fill('Quinua (EJEMPLO)');
  await page.getByLabel('Categoría *').selectOption({ label: '🫘 Granos y menestras' });
  await page.getByLabel('Elegir foto').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: testPng(2000, 1500) });
  await expect(page.getByRole('img', { name: 'Foto nueva del producto' })).toBeVisible();
  await page.getByLabel('Precio de venta (S/)').fill('14.50');
  await page.screenshot({ path: 'test-results/pantallas/13-nuevo-producto.png', fullPage: true });
  await page.getByRole('button', { name: 'Guardar producto' }).click();

  await expect(page.getByLabel('Precio registrado')).toContainText('S/ 14.50');
  const photo = page.locator('.product-thumb.lg img');
  await expect(photo).toBeVisible();
  expect(await photo.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])).toEqual([1024, 768]);
  const stored = await page.evaluate(
    () =>
      new Promise<{ type: string; size: number }>((resolve, reject) => {
        const open = indexedDB.open('mi-catalogo');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const req = open.result.transaction('photos').objectStore('photos').getAll();
          req.onsuccess = () => {
            const [p] = req.result as { data: ArrayBuffer; mimeType: string }[];
            resolve({ type: p!.mimeType, size: p!.data.byteLength });
            open.result.close();
          };
        };
      }),
  );
  expect(stored.type).toBe('image/jpeg');
  expect(stored.size).toBeLessThan(300_000);
  await page.screenshot({ path: 'test-results/pantallas/14-ficha-con-foto.png' });

  // Cambio de precio con confirmación.
  await page.getByRole('link', { name: 'Cambiar precio' }).click();
  await page.getByLabel('Precio nuevo (S/)').fill('15.20');
  await page.getByRole('button', { name: 'Revisar cambio' }).click();
  const dialog = page.getByRole('dialog', { name: '¿Confirmas el cambio de precio?' });
  await expect(dialog).toContainText('Diferencia: +S/ 0.70 (+4.8 %)');
  await page.screenshot({ path: 'test-results/pantallas/15-confirmar-precio.png' });
  await dialog.getByRole('button', { name: 'Sí, cambiar precio' }).click();
  await expect(page.getByRole('status')).toContainText('cambiado a S/ 15.20');

  // Se ve en el catálogo y en Inicio («Precios cambiados»).
  await page.goto('./#/catalogo');
  await expect(page.getByRole('link', { name: /Quinua \(EJEMPLO\)/ })).toContainText('S/ 15.20');
  await page.goto('./#/');
  await expect(page.getByText('S/ 14.50 → S/ 15.20')).toBeVisible();
});

test('administración: el PIN incorrecto no abre el panel', async ({ page }) => {
  await page.goto('./#/admin');
  await createPin(page);
  await page.getByRole('button', { name: /Cerrar panel/ }).click();
  await expect(page.getByRole('heading', { name: 'Escribe tu PIN' })).toBeVisible();
  await typePin(page, '9999', 'Entrar');
  await expect(page.getByRole('alert')).toContainText('PIN incorrecto. Te quedan 4 intentos');
  await page.screenshot({ path: 'test-results/pantallas/16-pin-incorrecto.png' });
  // También con el teclado físico.
  await page.keyboard.type('1234');
  await page.keyboard.press('Enter');
  await expect.poll(() => mainLabel(page)).toBe('Administrar');
});

test('ventana de categoría: la casilla queda arriba, visible, y el fondo no se desplaza', async ({ page }) => {
  await page.goto('./#/admin/categorias');
  await createPin(page);
  // Abre la ventana desde una categoría de más abajo, con la pantalla desplazada.
  const addSub = page.getByRole('button', { name: /^Agregar subcategoría a / }).last();
  await addSub.scrollIntoViewIfNeeded();
  const scrollAtOpen = await page.evaluate(() => window.scrollY);
  expect(scrollAtOpen).toBeGreaterThan(0);
  await addSub.click();
  const input = page.getByRole('dialog').getByLabel('Nombre');
  await input.click();
  await input.pressSequentially('Mascotas');
  await expect(input).toHaveValue('Mascotas');
  const box = (await input.boundingBox())!;
  const viewport = page.viewportSize()!;
  // La casilla está en la mitad superior: el teclado del iPhone no la tapa.
  expect(box.y + box.height).toBeLessThan(viewport.height / 2);
  expect(await page.evaluate(() => document.body.style.position)).toBe('fixed');
  // El texto está dentro de la casilla (con 16 px o más Safari no hace zoom).
  expect(await input.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
  await page.screenshot({ path: 'test-results/pantallas/17-nueva-categoria.png' });
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click();
  expect(await page.evaluate(() => document.body.style.position)).toBe('');
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollAtOpen);
});

test('formulario: venta por caja (chica, mediana, grande), saco y docena', async ({ page }) => {
  await page.goto('./#/admin/producto/nuevo');
  await createPin(page);
  await page.getByLabel('Nombre *').fill('Galletas surtidas (EJEMPLO)');
  await page.getByLabel('Tipo de venta *').selectOption('pack');
  const quick = page.getByRole('group', { name: 'Agregar rápido' });
  await quick.getByRole('button', { name: 'Por caja' }).click();
  await quick.getByRole('button', { name: 'Por saco' }).click();
  await page.getByRole('group', { name: 'Tamaño de la presentación 1' }).getByRole('button', { name: 'Chica' }).click();
  await page.getByRole('group', { name: 'Tamaño de la presentación 2' }).getByRole('button', { name: 'Grande' }).click();
  await expect(page.getByRole('group', { name: 'Presentación 2' }).getByLabel('Nombre')).toHaveValue('Caja grande');
  await page.getByRole('region', { name: 'Precios y presentaciones' }).screenshot({ path: 'test-results/pantallas/18-caja-saco-docena.png' });
});

test('historial de precios: gráfico, lista y vista general', async ({ page }) => {
  test.setTimeout(60_000);
  await loadExamples(page);
  await page.goto('./#/catalogo');
  await page.getByRole('link', { name: /Azúcar rubia/ }).click();
  await page.waitForURL(/#\/producto\/[^/]+$/);
  const productId = page.url().split('/producto/')[1]!;
  // Se navega tocando los botones (como en el iPhone) y los 3 cambios se hacen en la misma pantalla.
  await page.getByRole('link', { name: 'Cambiar precio' }).click();
  await expect(page.getByLabel('Precio actual')).toContainText('S/ 5.00');
  for (const [price, reason] of [['5.40', 'Subió el proveedor'], ['5.20', ''], ['5.80', 'Temporada']]) {
    await page.getByLabel('Precio nuevo (S/)').fill(price!);
    await page.getByLabel('Motivo').fill(reason!);
    await page.getByRole('button', { name: 'Revisar cambio' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Sí, cambiar precio' }).click();
    await expect(page.getByRole('status')).toContainText(`cambiado a S/ ${price}`);
    await expect(page.getByLabel('Precio actual')).toContainText(`S/ ${price}`);
  }

  await page.goto(`./#/producto/${productId}`);
  await expect(page.getByRole('link', { name: /Historial de precios/ })).toContainText('▲ Subió +S/ 0.60');
  await page.getByRole('link', { name: /Historial de precios/ }).click();
  const chart = page.getByRole('img', { name: /Evolución del precio de venta/ });
  await expect(chart).toBeVisible();
  await expect(page.getByRole('list', { name: 'Lista de cambios' }).getByRole('listitem')).toHaveCount(3);
  await chart.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  const box = (await chart.boundingBox())!;
  await chart.click({ position: { x: box.width - 30, y: box.height / 2 } });
  await expect(page.locator('.chart-tooltip')).toContainText('S/ 5.80');
  await page.screenshot({ path: 'test-results/pantallas/19-historial-producto.png' });

  await page.getByRole('navigation', { name: 'Secciones principales' }).getByRole('link', { name: 'Administrar' }).click();
  await page.getByRole('link', { name: 'Historial de precios' }).click();
  await expect(page.getByLabel('Resumen')).toContainText('Cambios3');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/pantallas/20-historial-general.png' });
});

test('favoritos, configuración (nombre, logotipo, tema) y unidades propias', async ({ page }) => {
  test.setTimeout(60_000);
  await loadExamples(page);

  // Favorito desde la ficha.
  await page.goto('./#/catalogo');
  await page.getByRole('link', { name: /Huevos/ }).click();
  await page.getByRole('button', { name: 'Agregar a favoritos' }).click();
  await expect(page.getByRole('button', { name: 'En favoritos' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Secciones principales' }).getByRole('link', { name: 'Favoritos' }).click();
  await expect(page.getByRole('list', { name: 'Mis favoritos' })).toContainText('Huevos (EJEMPLO)');
  await expect(page.getByRole('list', { name: 'Más consultados' })).toContainText('1 consulta');
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/pantallas/21-favoritos.png' });

  // Configuración: se navega tocando (el panel sigue abierto).
  await page.getByRole('navigation', { name: 'Secciones principales' }).getByRole('link', { name: 'Administrar' }).click();
  await page.getByRole('link', { name: 'Configuración' }).click();
  await page.getByLabel('Nombre de la tienda').fill('Bodega de Prueba');
  await page.getByRole('button', { name: 'Guardar nombre' }).click();
  await expect(page.getByRole('status')).toHaveText('Nombre guardado: «Bodega de Prueba».');
  await page.getByLabel('Elegir logotipo').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: testPng(600, 600) });
  await expect(page.getByRole('img', { name: 'Logotipo de la tienda' })).toBeVisible();
  await page.getByRole('button', { name: 'Oscuro' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/pantallas/22-configuracion.png' });

  // Unidad propia.
  await page.getByRole('button', { name: 'Atrás' }).click();
  await page.getByRole('link', { name: 'Unidades de medida' }).click();
  await page.getByLabel('Nueva unidad (en singular)').fill('fardo');
  await page.getByRole('button', { name: 'Crear unidad' }).click();
  await expect(page.getByRole('list', { name: 'Unidades propias' })).toContainText('fardo');

  // Inicio con el nombre y el logotipo nuevos, en modo oscuro.
  await page.getByRole('navigation', { name: 'Secciones principales' }).getByRole('link', { name: 'Inicio' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Bodega de Prueba' })).toBeVisible();
  expect(await page.locator('.store-hero img').getAttribute('src')).toMatch(/^blob:/);
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/pantallas/23-inicio-oscuro.png' });
});

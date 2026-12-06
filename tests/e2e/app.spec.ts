/**
 * Pruebas de la app compilada, como la verá el iPhone: navegación, instalación (manifest)
 * y funcionamiento sin internet.
 */
import { expect, test } from '@playwright/test';

const mainLabel = (page: import('@playwright/test').Page) => page.getByRole('main').getAttribute('aria-label');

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
    ['Administrar', '05-administrar'],
  ];
  for (const [tab, file] of shots) {
    await tabs.getByRole('link', { name: tab }).click();
    await expect.poll(() => mainLabel(page)).toBe(tab);
    await page.screenshot({ path: `test-results/pantallas/${file}.png`, fullPage: true });
  }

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

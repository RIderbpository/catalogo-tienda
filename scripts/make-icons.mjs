// Genera los iconos PNG de la app a partir de public/icons/favicon.svg.
// Usa Chromium de Playwright para dibujar el SVG. Solo hace falta al cambiar el icono.
// Si Chromium no está en la ruta por defecto, indica otra con CHROMIUM_PATH.
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = 'public/icons';
const svg = readFileSync(join(dir, 'favicon.svg'), 'utf8');

// Versión a sangre (sin esquinas redondeadas): iOS y Android aplican su propia máscara.
const fullBleed = svg.replace('rx="112"', 'rx="0"');
// Versión "maskable": el dibujo se reduce al 80 % para quedar dentro de la zona segura.
const maskable = fullBleed.replace(
  '<g transform="',
  '<g transform="translate(256 256) scale(0.8) translate(-256 -256) ',
);

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const page = await browser.newPage();

async function render(source, size, out) {
  await page.setViewportSize({ width: size, height: size });
  const sized = source.replace('<svg ', `<svg width="${size}" height="${size}" `);
  await page.setContent(`<html><body style="margin:0">${sized}</body></html>`);
  await page.locator('svg').screenshot({ path: join(dir, out), omitBackground: true });
}

await render(fullBleed, 180, 'apple-touch-icon.png');
await render(fullBleed, 192, 'icon-192.png');
await render(fullBleed, 512, 'icon-512.png');
await render(maskable, 512, 'icon-maskable-512.png');
await browser.close();
console.log('Iconos generados en', dir);

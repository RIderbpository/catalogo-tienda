# Mi Catálogo

Enciclopedia de productos y calculadora de precios para una tienda. Es una **app web instalable (PWA)**:
se abre en Safari, se añade a la pantalla de inicio del iPhone y funciona sin internet.

Estado: **Etapa 9 de 13 (favoritos y configuración)**. Ver [CHANGELOG.md](CHANGELOG.md).

## Instalar en el iPhone

1. Abre el enlace de la app en **Safari**.
2. Toca **Compartir** (el cuadrado con la flecha) › **Añadir a pantalla de inicio**.
3. Abre la app desde el nuevo icono. Desde ahí funciona sin internet.

Más detalles en [docs/MANUAL_INSTALACION.md](docs/MANUAL_INSTALACION.md).

## Para desarrolladores

Requisitos: Node.js 22 o posterior.

```bash
npm install
npm run dev        # servidor de desarrollo
npm run typecheck  # revisión de tipos
npm test           # pruebas de lógica y navegación (Vitest)
npm run e2e        # pruebas en navegador simulando un iPhone (Playwright)
npm run build      # versión final en dist/
```

Cada cambio en `main` se prueba y se publica solo en GitHub Pages (`.github/workflows/deploy.yml`).

## Tecnologías

TypeScript, React, Vite, vite-plugin-pwa (modo sin conexión), React Router, IndexedDB con Dexie (datos en el
iPhone) y big.js (cálculos exactos). El buscador es propio (`src/domain/search.ts`), sin librerías.

## Estructura

```
src/app/        arranque, rutas, pestañas, etapas
src/ui/         sistema de diseño: colores, iconos, componentes
src/domain/     lógica pura: precios, unidades, redondeo, texto
src/db/         base de datos, reglas de integridad, datos iniciales
src/features/   una carpeta por pantalla
tests/unit/     pruebas de navegación y lógica
tests/e2e/      pruebas de la app compilada (instalación, sin internet)
docs/           manuales
```

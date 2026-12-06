# Registro de versiones

## 0.2.0 — Etapa 2: interfaz y navegación (2026-12-06)

**Implementado**
- Proyecto PWA con TypeScript, React y Vite.
- Sistema de diseño: verde oliva con acento ámbar, letra grande que respeta el tamaño elegido en el iPhone,
  botones de 56 px o más, modo oscuro automático, márgenes para la isla dinámica y la barra inferior.
- Barra de 5 pestañas: Inicio, Catálogo, Calculadora, Favoritos, Administrar.
- 12 pantallas conectadas: Inicio, Catálogo, Categorías, Productos de una categoría, Ficha del producto, Buscar,
  Calculadora, Favoritos, Administrar, Configuración, Copias de seguridad y Página no encontrada.
- Botón "Atrás" en las pantallas internas (la app instalada no tiene los botones de Safari).
- Icono propio, instalación en la pantalla de inicio y funcionamiento sin internet desde la primera visita.

**Pendiente a propósito**: las funciones de etapas siguientes muestran un aviso "En construcción" con la
etapa en que llegan. No hay datos todavía: la base de datos llega en la Etapa 3.

**Pruebas**: 17 pruebas de navegación (Vitest) y 4 pruebas de la app compilada simulando un iPhone
(Playwright): inicio, recorrido de pestañas, manifest de instalación y modo sin internet.

**Errores conocidos**
- `npm audit` reporta 4 avisos moderados en `workbox-build` (herramienta de compilación). No forman parte de la
  app que se instala en el iPhone.

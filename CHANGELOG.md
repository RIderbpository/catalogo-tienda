# Registro de versiones

## 0.3.0 — Etapa 3: base de datos y cálculo de precios (2026-12-06)

**Implementado**
- Módulo de precios (`src/domain/pricing`): unidades de peso, volumen, conteo y comerciales; conversiones;
  fórmula precio = precio base ÷ cantidad base × cantidad pedida con decimales exactos (big.js); peso ↔ volumen
  solo con densidad registrada; tres criterios de redondeo; tabla de equivalencias para la ficha; formato S/.
- Base de datos local en IndexedDB (Dexie), versión 1 del esquema: productos, categorías, presentaciones,
  unidades personalizadas, historial de precios, favoritos, consultas, fotos y configuración.
- Reglas de integridad: código interno único, categorías sin nombres repetidos, aviso de producto duplicado,
  validación por casilla, cambio de precio + historial en una sola transacción, categorías con productos no se
  borran, desactivar/reactivar, borrado definitivo que limpia todo lo relacionado.
- Las 20 categorías de ejemplo se cargan solas la primera vez.
- 10 productos FICTICIOS de prueba, marcados "(EJEMPLO)", que se cargan y se borran en bloque
  (el botón para usarlos llega con Configuración, Etapa 9).
- La app pide a Safari almacenamiento persistente para que no borre los datos.

**Pruebas**: 82 pruebas de lógica (46 de precios, incluida una comparación con un cálculo independiente en
2,000 combinaciones, 19 de base de datos y 17 de navegación) y 5 de la app compilada.

**Errores conocidos**: ninguno nuevo. Las pantallas todavía no muestran datos: eso empieza en la Etapa 4.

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

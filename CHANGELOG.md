# Registro de versiones

## 0.9.0 — Etapa 9: favoritos y configuración (2026-12-06)

**Implementado**
- Favoritos: botón «Agregar a favoritos» en la ficha de cada producto. La pestaña Favoritos muestra los
  favoritos (del último agregado al primero) y los 10 productos más consultados con su número de consultas.
- Configuración (Administrar › Configuración):
  - Nombre y logotipo de la tienda (se muestran en Inicio).
  - Redondeo del precio a cobrar (céntimo, 10 céntimos, 10 céntimos hacia arriba); lo usan la calculadora
    y los precios equivalentes de la ficha.
  - Decimales del precio por gramo o mililitro.
  - Minutos sin uso antes de cerrar Administrar.
  - Apariencia: automática, clara u oscura.
  - Borrar los ejemplos ahora pide confirmación con una ventana de la app.
- Unidades de medida propias (fardo, tira, atado…): crear y eliminar (no se elimina si alguna presentación
  la usa). Aparecen en el formulario de producto.

**Pruebas**: 213 pruebas de lógica y pantallas (10 nuevas) y 14 de la app compilada.

## 0.8.0 — Etapa 8: historial de precios (2026-12-06)

**Implementado**
- Historial de cada producto (desde la ficha: «Historial de precios», con el último cambio a la vista):
  - Resumen: precio actual, número de cambios y variación total desde el registro.
  - Gráfico de evolución (línea escalonada). Al tocarlo muestra el precio y la fecha del punto más cercano;
    con teclado se recorre con las flechas.
  - Lista de cambios del más reciente al más antiguo: precio anterior → nuevo, subida o bajada en soles y
    porcentaje (con ▲/▼, no solo color), fecha, hora y motivo.
  - Se elige la presentación (kilo, docena, caja…). El precio de compra solo se ve con el panel de
    administración abierto.
- Administrar › Historial de precios: todos los cambios de la tienda con filtros por periodo (7, 30, 90 días
  o todo), tipo (venta, compra, todos) y producto, y resumen de cambios, subidas y bajadas.
- El historial no se puede editar ni borrar (solo se borra con el producto, al eliminarlo para siempre).

**Decisión técnica**: gráfico propio en SVG, sin librerías de gráficos (ahorra ~100 KB y funciona sin
internet). Colores validados para contraste en modo claro y oscuro.

**Pruebas**: 204 pruebas de lógica y pantallas (14 nuevas del historial) y 13 de la app compilada.

## 0.7.2 — venta por caja, saco y docena (2026-12-06)

**Agregado** (pedido de la tienda)
- Nuevo tipo de venta «Por caja o saco (empaque cerrado)» para productos que solo se venden así.
- Nueva unidad «saco» (además de caja, bolsa, paquete, botella, lata, bandeja).
- En el formulario, botones rápidos «Por caja», «Por saco» y «Por docena» para agregar esas presentaciones
  a cualquier producto. El precio de caja o saco es por empaque completo; en el nombre se indica el contenido
  («Saco 50 kg», «Caja x24»). La docena pasa el producto a «por unidad» y la calculadora convierte
  docenas, medias docenas y unidades.
- Cajas y sacos con tamaño: chica, mediana o grande (saco chico, mediano o grande). Cada tamaño es una
  presentación con su propio precio; en la calculadora se elige cuál.

## 0.7.1 — corrección (2026-12-06)

**Corregido** (reportado en el iPhone): al escribir en una ventana (por ejemplo, «Nueva categoría») el cursor
salía de la casilla y las letras aparecían abajo. Causa: la ventana volvía a enfocar el botón «Cancelar»
después de cada tecla. Además, ahora la ventana se muestra arriba, sobre el teclado, y la pantalla de fondo
queda inmóvil mientras está abierta. Todas las casillas usan letra de 16 px o más para que Safari no haga zoom.

## 0.7.0 — Etapa 7: administración (2026-12-06)

**Implementado**
- PIN de administración de 4 a 6 números. La primera vez se crea (escribiéndolo dos veces). Se guarda solo
  su huella (PBKDF2-SHA-256, 210,000 repeticiones, sal aleatoria), nunca el PIN. Teclado numérico grande.
- Todo /admin pide el PIN. El panel se cierra solo tras 5 minutos sin uso, al cerrar la app o con «Cerrar panel».
  Tras 5 PIN incorrectos hay que esperar 30 segundos. Se puede cambiar el PIN (pide el actual).
- Nuevo producto y edición: nombre, marca, categoría y subcategoría, código interno (único), otros nombres,
  descripción, foto (cámara o galería; se reduce a 1024 px en JPEG), tipo de venta, densidad y una o varias
  presentaciones con su unidad, cantidad, precio de venta y de compra. Errores marcados en cada casilla y aviso
  si ya existe un producto con el mismo nombre y marca.
- Los precios guardados no se editan en el formulario: se cambian en «Cambiar precio», que muestra precio
  anterior → nuevo, diferencia y porcentaje, pide confirmación, avisa si el cambio es grande (30 % o más)
  y guarda cada cambio con su motivo (el historial se muestra en la Etapa 8).
- Categorías: crear (con icono), subcategorías, cambiar nombre o icono, ordenar con flechas y eliminar
  (si tiene productos, primero se mueven a otra categoría).
- Productos inactivos: desactivar (sale del catálogo, conserva sus datos), reactivar y borrar para siempre
  escribiendo ELIMINAR.
- Ficha del producto: botones «Editar» y «Cambiar precio».
- Ventanas de confirmación propias de la app.

**Pruebas**: 184 pruebas de lógica y pantallas (44 nuevas: PIN, bloqueo, formularios, precios, categorías,
inactivos) y 10 de la app compilada (incluye subir una foto real y comprobar que se reduce).

**Corregido**: en el formulario, las casillas de dos columnas desbordaban el ancho del iPhone (detectado por
las pruebas automáticas). Las fotos se guardan como bytes (ArrayBuffer) y no como Blob, porque Safari en
navegación privada no permite guardar Blob en la base de datos (detectado en la prueba con WebKit).

## 0.6.0 — Etapa 6: calculadora automática (2026-12-06)

**Implementado**
- Pantalla Calculadora: 1) buscar y elegir el producto, 2) escribir la cantidad (teclado numérico, acepta coma
  o punto), 3) elegir la unidad. El precio aparece al instante, sin botón "Calcular".
- Solo se ofrecen unidades compatibles con el precio del producto: peso (g, kg, ½ kg, ¼ kg), volumen
  (ml, L, ½ L, ¼ L), conteo (unidad, ½ docena, docena). Peso ↔ volumen solo si hay densidad registrada.
- Si el producto tiene varias presentaciones se elige con cuál calcular (por ejemplo, 3 bolsas de 5 kg).
  Las presentaciones cerradas se calculan por unidades enteras de la presentación.
- Cantidades rápidas (100 g, 250 g, ½ kg, 1 kg…).
- El resultado indica si está redondeado y muestra el valor exacto y el precio por gramo, mililitro o unidad.
- Usa el criterio de redondeo de la configuración.
- Ficha del producto: botón "Calcular otra cantidad" que abre la calculadora con el producto ya elegido.

**Pruebas**: 140 pruebas de lógica y pantallas (16 nuevas de la calculadora) y 8 de la app compilada.

## 0.5.0 — Etapa 5: buscador (2026-12-06)

**Implementado**
- Buscador propio (`src/domain/search.ts`), sin librerías: busca en nombre, sinónimos, código interno,
  marca, categoría y subcategoría.
- No distingue mayúsculas ni tildes, acepta partes de palabras ("ARRO" → Arroz), trata "n" como "ñ" y tolera
  pequeños errores de escritura en palabras de 5 letras o más ("lentjas" → Lentejas).
- Con varias palabras, cada una debe aparecer ("arroz integral").
- Orden por relevancia: código exacto, luego nombre, sinónimo, marca y categoría.
- Pantalla Buscar: resultados mientras se escribe, agrupados por categoría, con el número de resultados;
  mensaje claro si el producto no está registrado; al volver de una ficha se conserva la búsqueda.
- Los productos desactivados no aparecen.

**Decisión técnica**: se descartó Fuse.js (previsto en el análisis). Un buscador propio de ~150 líneas da
resultados más predecibles para un catálogo pequeño y evita una dependencia. Busca en 5,000 productos en
menos de 100 ms.

**Pruebas**: 124 pruebas de lógica y pantallas (32 nuevas del buscador) y 7 de la app compilada.

**Corregido**: al escribir rápido en el buscador se perdían letras (detectado por las pruebas automáticas).

## 0.4.0 — Etapa 4: catálogo de productos (2026-12-06)

**Implementado**
- Categorías: cuadrícula con icono, nombre y número de productos activos.
- Productos de una categoría, con filtro por subcategoría.
- Catálogo: lista de todos los productos activos con miniatura, marca, categoría y precio base.
- Ficha del producto: foto (o icono de su categoría), nombre, marca, categoría, descripción, precio registrado
  con fecha de actualización, presentaciones con su precio, tabla de precios equivalentes (1 kg … 1 g, o
  unidad / media docena / docena) que marca los importes redondeados, precio por gramo o mililitro, y datos.
- Inicio: consultados recientemente, últimos agregados y últimos precios actualizados.
- Cada consulta de un producto se registra (para "recientes" y "más consultados").
- Administrar › Configuración: botones para cargar y borrar los 10 productos de ejemplo ficticios.
- Las pantallas se actualizan solas cuando cambian los datos.

**Pruebas**: 92 pruebas de lógica y pantallas (10 nuevas del catálogo) y 6 de la app compilada.

**Errores conocidos**: todavía no se pueden registrar productos reales ni subir fotos (Etapa 7).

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

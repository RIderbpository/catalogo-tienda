// Base IndexedDB simulada para las pruebas (en el iPhone se usa la real de Safari).
import 'fake-indexeddb/auto';

// jsdom no implementa scrollTo; React Router lo usa para restaurar el desplazamiento.
window.scrollTo = () => {};

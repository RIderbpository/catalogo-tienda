import { createHashRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { routes } from './routes';

// Se usan rutas con "#" (por ejemplo .../#/catalogo) para que la app funcione
// sin configuración especial del servidor y también sin internet.
const router = createHashRouter(routes);

export function App() {
  return <RouterProvider router={router} />;
}

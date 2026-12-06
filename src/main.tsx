import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './app/App';
import './ui/theme.css';
import './ui/components.css';

// Guarda la app en el iPhone para que abra sin internet y se actualice sola cuando haya conexión.
// Los datos de la tienda no se tocan al actualizar: viven aparte, en la base de datos local.
registerSW({ immediate: true });

const root = document.getElementById('root');
if (!root) throw new Error('No se encontró el elemento #root');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

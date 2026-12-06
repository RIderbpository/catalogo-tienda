/**
 * Pruebas de navegación: cada pestaña abre su pantalla, el botón "Atrás" regresa
 * y las funciones pendientes indican en qué etapa llegan.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { routes } from '../../src/app/routes';
import { adminSession } from '../../src/services/adminSession';

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

const mainLabel = () => screen.getByRole('main').getAttribute('aria-label');

// El acceso con PIN se prueba en admin.test.tsx; aquí el panel ya está abierto.
beforeEach(() => adminSession.unlock(5));
afterEach(() => {
  cleanup();
  adminSession.reset();
});

describe('barra de pestañas', () => {
  it('muestra las 5 pestañas principales', () => {
    renderAt('/');
    const nav = screen.getByRole('navigation', { name: 'Secciones principales' });
    const labels = Array.from(nav.querySelectorAll('a')).map((a) => a.textContent);
    expect(labels).toEqual(['Inicio', 'Catálogo', 'Calculadora', 'Favoritos', 'Administrar']);
  });

  it.each([
    ['Catálogo', 'Catálogo'],
    ['Calculadora', 'Calculadora'],
    ['Favoritos', 'Favoritos'],
    ['Administrar', 'Administrar'],
    ['Inicio', 'Inicio'],
  ])('la pestaña %s abre su pantalla y queda marcada', (tab, screenLabel) => {
    renderAt('/catalogo');
    const link = screen.getByRole('link', { name: tab });
    fireEvent.click(link);
    expect(mainLabel()).toBe(screenLabel);
    expect(link.className).toContain('active');
  });
});

describe('inicio', () => {
  it('muestra el nombre de la tienda y el buscador destacado', () => {
    renderAt('/');
    expect(screen.getByRole('heading', { level: 1, name: 'Mi Catálogo' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Buscar producto/ }));
    expect(mainLabel()).toBe('Buscar');
  });

  it('el acceso a Categorías abre la pantalla de categorías', () => {
    renderAt('/');
    fireEvent.click(screen.getByRole('link', { name: 'Categorías' }));
    expect(mainLabel()).toBe('Categorías');
  });
});

describe('botón Atrás', () => {
  it('regresa a la pantalla anterior', () => {
    renderAt('/admin');
    fireEvent.click(screen.getByRole('link', { name: 'Configuración' }));
    expect(mainLabel()).toBe('Configuración');
    fireEvent.click(screen.getByRole('button', { name: 'Atrás' }));
    expect(mainLabel()).toBe('Administrar');
  });

  it('no aparece en las pantallas principales', () => {
    for (const path of ['/catalogo', '/calculadora', '/favoritos', '/admin']) {
      renderAt(path);
      expect(screen.queryByRole('button', { name: 'Atrás' })).toBeNull();
      cleanup();
    }
  });
});

describe('funciones pendientes', () => {
  it.each([
    ['/favoritos', 9],
    ['/admin/copias', 10],
  ])('%s indica que llega en la Etapa %i', (path, stage) => {
    renderAt(path);
    const notice = screen.getByRole('note');
    expect(notice.dataset.stage).toBe(String(stage));
    expect(notice.textContent).toContain(`Etapa ${stage}`);
  });

  it('las opciones de administración sin implementar están desactivadas', () => {
    renderAt('/admin');
    const row = screen.getByText('Unidades de medida').closest('.menu-row');
    expect(row?.getAttribute('aria-disabled')).toBe('true');
    expect(row?.textContent).toContain('Etapa 9');
    expect(screen.queryByRole('link', { name: /Unidades de medida/ })).toBeNull();
    // Las de las Etapas 7 y 8 ya funcionan.
    expect(screen.getByRole('link', { name: /Nuevo producto/ })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Historial de precios/ })).toBeTruthy();
  });
});

describe('rutas', () => {
  it('una ruta desconocida muestra "Página no encontrada"', () => {
    renderAt('/no-existe');
    expect(mainLabel()).toBe('Página no encontrada');
  });

  it('un producto inexistente muestra un mensaje claro', async () => {
    renderAt('/producto/abc');
    expect(await screen.findByText('Producto no encontrado')).toBeTruthy();
  });
});

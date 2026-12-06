import { useEffect } from 'react';
import { NavLink, Outlet, ScrollRestoration } from 'react-router';
import { useSettings } from '../features/catalog/data';
import { CalculatorIcon, CatalogIcon, HomeIcon, LockIcon, StarIcon } from '../ui/icons';

/** Pestañas principales. Reúnen las 10 secciones de la app en 5 accesos. */
const TABS = [
  { to: '/', label: 'Inicio', icon: <HomeIcon />, end: true },
  { to: '/catalogo', label: 'Catálogo', icon: <CatalogIcon />, end: false },
  { to: '/calculadora', label: 'Calculadora', icon: <CalculatorIcon />, end: false },
  { to: '/favoritos', label: 'Favoritos', icon: <StarIcon />, end: false },
  { to: '/admin', label: 'Administrar', icon: <LockIcon />, end: false },
];

/** Estructura común: contenido de la pantalla actual y barra de pestañas fija abajo. */
export function AppShell() {
  // Apariencia elegida en Configuración (claro, oscuro o automático).
  const theme = useSettings()?.theme ?? 'auto';
  useEffect(() => {
    if (theme === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
  }, [theme]);
  return (
    <div className="app-shell">
      <Outlet />
      <ScrollRestoration />
      <nav className="tab-bar" aria-label="Secciones principales">
        {TABS.map((tab) => (
          <NavLink key={tab.to} to={tab.to} end={tab.end} className={({ isActive }) => (isActive ? 'active' : '')}>
            {tab.icon}
            <span>{tab.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

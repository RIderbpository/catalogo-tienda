/**
 * Componentes visuales reutilizables. Las pantallas se arman con estas piezas para
 * mantener un aspecto consistente y no repetir código.
 */
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { ChevronLeftIcon, ChevronRightIcon, InfoIcon, SearchIcon } from './icons';
import { stageLabel, type StageNumber } from '../app/stages';

/** Encabezado de pantalla. Con `back` muestra el botón "Atrás", necesario porque
 *  la app instalada no tiene los botones de navegación de Safari. */
export function ScreenHeader({ title, back }: { title: string; back?: boolean }) {
  const navigate = useNavigate();
  return (
    <header className="screen-header">
      {back && (
        <button type="button" className="back-button" onClick={() => navigate(-1)} aria-label="Atrás">
          <ChevronLeftIcon />
          Atrás
        </button>
      )}
      <h1>{title}</h1>
    </header>
  );
}

/** Contenedor estándar del contenido de una pantalla. */
export function Screen({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <main className="screen" aria-label={label}>
      {children}
    </main>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="section" aria-label={title}>
      <h2 className="section-title">{title}</h2>
      {children}
    </section>
  );
}

/** Mensaje para listas vacías. */
export function EmptyState({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="empty-state" role="status">
      {icon}
      <strong>{title}</strong>
      {children && <p>{children}</p>}
    </div>
  );
}

/**
 * Aviso de función pendiente. Indica en qué etapa del desarrollo se implementa,
 * para no aparentar funciones que todavía no existen.
 */
export function StageNotice({ stage, children }: { stage: StageNumber; children: ReactNode }) {
  return (
    <div className="stage-notice" role="note" data-stage={stage}>
      <InfoIcon />
      <div>
        <p>
          <strong>En construcción: {stageLabel(stage)}.</strong>
        </p>
        <p>{children}</p>
      </div>
    </div>
  );
}

/** Botón grande en forma de tarjeta, para accesos directos. */
export function Tile({ to, icon, label, primary }: { to: string; icon: ReactNode; label: string; primary?: boolean }) {
  return (
    <Link to={to} className={primary ? 'tile primary' : 'tile'}>
      {icon}
      <span>{label}</span>
    </Link>
  );
}

/** Fila de una lista de opciones. Sin `to` se muestra desactivada con la etapa en que llega. */
export function MenuRow({ to, icon, label, stage }: { to?: string; icon: ReactNode; label: string; stage?: StageNumber }) {
  if (to) {
    return (
      <Link to={to} className="menu-row">
        {icon}
        <span className="menu-label">{label}</span>
        <ChevronRightIcon className="chevron" />
      </Link>
    );
  }
  return (
    <div className="menu-row disabled" aria-disabled="true">
      {icon}
      <span className="menu-label">{label}</span>
      {stage !== undefined && <span className="badge">Etapa {stage}</span>}
    </div>
  );
}

/** Botón con forma de buscador que abre la pantalla de búsqueda. */
export function SearchLauncher({ placeholder = 'Buscar producto o marca' }: { placeholder?: string }) {
  const navigate = useNavigate();
  return (
    <button type="button" className="search-field" onClick={() => navigate('/buscar')}>
      <SearchIcon />
      <span>{placeholder}</span>
    </button>
  );
}

/** Historial general de cambios de precio de toda la tienda, con filtros. */
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { EmptyState, Screen, ScreenHeader } from '../../ui/components';
import { ClockIcon, SearchIcon } from '../../ui/icons';
import { Loading } from '../catalog/components';
import { useAllPriceChanges } from './data';
import { ChangeItem } from './ChangeList';
import { PERIODS, periodStart, variation, type PeriodKey } from '../../domain/history';
import { normalizeText } from '../../domain/text';

type KindFilter = 'sale' | 'purchase' | 'all';
const KINDS: { key: KindFilter; label: string }[] = [
  { key: 'sale', label: 'Venta' },
  { key: 'purchase', label: 'Compra' },
  { key: 'all', label: 'Todos' },
];

export function AdminHistoryScreen() {
  const [period, setPeriod] = useState<PeriodKey>('30');
  const [kind, setKind] = useState<KindFilter>('sale');
  const [query, setQuery] = useState('');
  // La fecha de inicio se calcula al elegir el periodo (no en cada render).
  const since = useMemo(() => periodStart(period), [period]);
  const rows = useAllPriceChanges(since);

  const filtered = useMemo(() => {
    const q = normalizeText(query);
    return rows?.filter(
      ({ change, product }) =>
        (kind === 'all' || change.kind === kind) &&
        (!q || normalizeText([product.name, product.brand, product.code].filter(Boolean).join(' ')).includes(q)),
    );
  }, [rows, kind, query]);

  const ups = filtered?.filter((r) => variation(r.change.oldPrice, r.change.newPrice)?.direction === 'up').length ?? 0;
  const downs = filtered?.filter((r) => variation(r.change.oldPrice, r.change.newPrice)?.direction === 'down').length ?? 0;

  return (
    <>
      <ScreenHeader title="Historial de precios" back />
      <Screen label="Historial general de precios">
        <div className="filter-row">
          <div className="chips" role="group" aria-label="Periodo">
            {PERIODS.map((p) => (
              <button key={p.key} type="button" className="chip" aria-pressed={period === p.key} onClick={() => setPeriod(p.key)}>
                {p.label}
              </button>
            ))}
          </div>
          <div className="chips" role="group" aria-label="Tipo de precio">
            {KINDS.map((k) => (
              <button key={k.key} type="button" className="chip" aria-pressed={kind === k.key} onClick={() => setKind(k.key)}>
                {k.label}
              </button>
            ))}
          </div>
          <label className="search-field">
            <SearchIcon />
            <input type="search" placeholder="Filtrar por producto" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Filtrar por producto" />
          </label>
        </div>

        {filtered === undefined ? (
          <Loading />
        ) : (
          <>
            <div className="stat-row" aria-label="Resumen">
              <div className="stat">
                <span>Cambios</span>
                <strong>{filtered.length}</strong>
              </div>
              <div className="stat">
                <span>▲ Subidas</span>
                <strong>{ups}</strong>
              </div>
              <div className="stat">
                <span>▼ Bajadas</span>
                <strong>{downs}</strong>
              </div>
            </div>

            {filtered.length === 0 ? (
              <EmptyState icon={<ClockIcon />} title="No hay cambios de precio en este periodo">
                Prueba con un periodo más largo o con «Todo».
              </EmptyState>
            ) : (
              <ul className="product-list history-list" aria-label="Cambios de precio">
                {filtered.map(({ change, product, presentation }) => (
                  <li key={change.id}>
                    <ChangeItem
                      change={change}
                      title={
                        <Link to={`/producto/${product.id}/historial`} className="product-row-name">
                          {product.name}
                        </Link>
                      }
                      subtitle={[presentation?.name ?? 'Presentación eliminada', change.kind === 'sale' ? 'venta' : 'compra'].join(' · ')}
                    />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Screen>
    </>
  );
}

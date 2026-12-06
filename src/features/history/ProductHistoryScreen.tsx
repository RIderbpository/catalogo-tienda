/**
 * Historial de precios de un producto: gráfico de evolución, resumen y lista de cambios.
 * Cualquiera ve el precio de venta; el de compra solo se muestra con el panel de administración abierto.
 */
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { EmptyState, Screen, ScreenHeader, Section } from '../../ui/components';
import { BoxIcon, ClockIcon } from '../../ui/icons';
import { Loading, ProductThumb } from '../catalog/components';
import { useProductHistory } from './data';
import { ChangeItem } from './ChangeList';
import { PriceChart } from './PriceChart';
import { buildPriceSeries, formatVariation, variation } from '../../domain/history';
import { formatMoney, unitQuantityLabel } from '../../domain/pricing';
import { formatDate } from '../../app/format';
import { useAdminUnlocked } from '../../services/adminSession';

type Kind = 'sale' | 'purchase';

export function ProductHistoryScreen() {
  const { productId } = useParams();
  const data = useProductHistory(productId);
  const adminOpen = useAdminUnlocked();
  const [presentationId, setPresentationId] = useState<string>();
  const [kind, setKind] = useState<Kind>('sale');

  const presentation = data
    ? (data.presentations.find((p) => p.id === presentationId) ??
      data.presentations.find((p) => p.isPricingBase) ??
      data.presentations[0])
    : undefined;
  const effectiveKind: Kind = adminOpen ? kind : 'sale';

  const changes = useMemo(
    () => (data && presentation ? data.changes.filter((c) => c.presentationId === presentation.id && c.kind === effectiveKind) : []),
    [data, presentation, effectiveKind],
  );
  const current = presentation ? (effectiveKind === 'sale' ? presentation.salePrice : presentation.purchasePrice) : undefined;
  const series = useMemo(
    () => (data && presentation ? buildPriceSeries(changes, current, data.product.createdAt) : []),
    [data, presentation, changes, current],
  );

  if (data === undefined) {
    return (
      <>
        <ScreenHeader title="Historial de precios" back />
        <Screen label="Historial de precios">
          <Loading />
        </Screen>
      </>
    );
  }
  if (data === null) {
    return (
      <>
        <ScreenHeader title="Historial de precios" back />
        <Screen label="Historial de precios">
          <EmptyState icon={<BoxIcon />} title="Producto no encontrado" />
        </Screen>
      </>
    );
  }

  const { product, presentations, category, customUnits } = data;
  const first = series[0];
  const total = first && current !== undefined ? variation(first.price, current) : undefined;
  const per = presentation ? unitQuantityLabel(presentation.quantity, presentation.unitCode, customUnits) : '';

  return (
    <>
      <ScreenHeader title="Historial de precios" back />
      <Screen label="Historial de precios">
        <Link to={`/producto/${product.id}`} className="calc-product">
          <ProductThumb photoId={product.photoId} fallback={category?.icon} />
          <div className="product-row-text">
            <span className="product-row-name">{product.name}</span>
            {product.brand && <span className="product-row-sub">{product.brand}</span>}
          </div>
        </Link>

        {presentations.length > 1 && (
          <div className="chips" role="group" aria-label="Presentación">
            {presentations.map((p) => (
              <button key={p.id} type="button" className="chip" aria-pressed={p.id === presentation?.id} onClick={() => setPresentationId(p.id)}>
                {p.name}
              </button>
            ))}
          </div>
        )}
        {adminOpen && (
          <div className="chips" role="group" aria-label="Tipo de precio">
            {(['sale', 'purchase'] as const).map((k) => (
              <button key={k} type="button" className="chip" aria-pressed={kind === k} onClick={() => setKind(k)}>
                {k === 'sale' ? 'Precio de venta' : 'Precio de compra'}
              </button>
            ))}
          </div>
        )}

        {current === undefined && changes.length === 0 ? (
          <EmptyState icon={<ClockIcon />} title="Sin precio de compra registrado" />
        ) : (
          <>
            <div className="stat-row" aria-label="Resumen">
              <div className="stat">
                <span>Precio actual</span>
                <strong>{current !== undefined ? formatMoney(series.at(-1)!.price) : '—'}</strong>
                <span>por {per}</span>
              </div>
              <div className="stat">
                <span>Cambios</span>
                <strong>{changes.length}</strong>
                <span>{first ? `desde ${formatDate(first.date)}` : ''}</span>
              </div>
              <div className="stat">
                <span>Variación total</span>
                {total && total.direction !== 'same' ? (
                  <>
                    <strong>
                      {total.direction === 'up' ? '▲ ' : '▼ '}
                      {total.percent ? `${total.percent.abs().toFixed(1)} %` : ''}
                    </strong>
                    <span>{formatVariation({ ...total, percent: undefined }, formatMoney)}</span>
                  </>
                ) : (
                  <>
                    <strong>=</strong>
                    <span>sin cambio</span>
                  </>
                )}
              </div>
            </div>

            {changes.length > 0 && (
              <PriceChart
                points={series}
                label={`Evolución del ${effectiveKind === 'sale' ? 'precio de venta' : 'precio de compra'} de ${product.name}, ${presentation?.name}: ${changes.length} cambios.`}
              />
            )}

            <Section title="Cambios">
              {changes.length === 0 ? (
                <EmptyState icon={<ClockIcon />} title="Este precio no ha cambiado">
                  Se mantiene igual desde el {formatDate(product.createdAt)}.
                </EmptyState>
              ) : (
                <ul className="product-list history-list" aria-label="Lista de cambios">
                  {changes.map((c) => (
                    <li key={c.id}>
                      <ChangeItem change={c} />
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </>
        )}
        <p className="hint">El historial no se puede editar ni borrar: queda como registro de cada cambio.</p>
      </Screen>
    </>
  );
}

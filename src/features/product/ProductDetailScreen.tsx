import { useEffect, useRef } from 'react';
import { Link, useParams } from 'react-router';
import { EmptyState, Screen, ScreenHeader, Section } from '../../ui/components';
import { FavoriteButton } from '../favorites/FavoriteButton';
import { BoxIcon, CalculatorIcon } from '../../ui/icons';
import { Loading, ProductThumb } from '../catalog/components';
import { recordProductView, useProductDetail, useSettings } from '../catalog/data';
import { equivalentPrices, formatExact, formatMoney, priceLabel, getUnit, DIMENSION_LABEL } from '../../domain/pricing';
import { formatDate } from '../../app/format';
import type { SaleType } from '../../db/types';
import { useLiveQuery } from 'dexie-react-hooks';
import { getDB } from '../../db/database';
import { Trend } from '../history/ChangeList';
import { ClockIcon, ChevronRightIcon } from '../../ui/icons';

const SALE_TYPE_LABEL: Record<SaleType, string> = {
  weight: 'Por peso',
  volume: 'Por volumen',
  unit: 'Por unidad',
  pack: 'Por caja o saco',
};

/** Ficha del producto: foto, datos, presentaciones y precios equivalentes. */
export function ProductDetailScreen() {
  const { productId } = useParams();
  const data = useProductDetail(productId);
  const settings = useSettings();
  // Último cambio del precio de venta (cualquier presentación), para el acceso al historial.
  const lastChange = useLiveQuery(
    async () =>
      productId
        ? (await getDB().priceChanges.where('productId').equals(productId).filter((c) => c.kind === 'sale').toArray())
            .sort((a, b) => b.changedAt.localeCompare(a.changedAt))[0] ?? null
        : null,
    [productId],
  );

  // Registra la consulta una sola vez por visita.
  const recorded = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (data?.product && recorded.current !== data.product.id) {
      recorded.current = data.product.id;
      // Registrar la consulta es secundario: si falla, la ficha se muestra igual.
      recordProductView(data.product.id).catch((error) => console.warn('No se registró la consulta', error));
    }
  }, [data?.product]);

  if (data === undefined) {
    return (
      <>
        <ScreenHeader title="Producto" back />
        <Screen label="Ficha del producto">
          <Loading />
        </Screen>
      </>
    );
  }

  if (data === null) {
    return (
      <>
        <ScreenHeader title="Producto" back />
        <Screen label="Ficha del producto">
          <EmptyState icon={<BoxIcon />} title="Producto no encontrado">
            Este producto no está registrado.
          </EmptyState>
        </Screen>
      </>
    );
  }

  const { product, presentations, category, subcategory, customUnits } = data;
  const base = presentations.find((p) => p.isPricingBase) ?? presentations[0];
  const baseLabel = base ? priceLabel(base, customUnits) : undefined;
  const equivalents =
    base && (base.allowsFractions || getUnit(base.unitCode)?.dimension === 'count')
      ? equivalentPrices({
          price: base.salePrice,
          quantity: base.quantity,
          unitCode: base.unitCode,
          densityGPerMl: product.densityGPerMl,
        }, settings?.rounding)
      : [];
  const unitPrice = equivalents[0]?.result;
  const baseUnit = base ? getUnit(base.unitCode, customUnits) : undefined;

  return (
    <>
      <ScreenHeader title={product.name} back />
      <Screen label="Ficha del producto">
        <ProductThumb photoId={product.photoId} fallback={category?.icon} size="lg" />

        <div className="product-title">
          <h1>{product.name}</h1>
          {product.brand && <p>{product.brand}</p>}
          {category && (
            <Link to={`/categoria/${category.id}`} className="category-link">
              {category.icon} {category.name}
              {subcategory ? ` › ${subcategory.name}` : ''}
            </Link>
          )}
          {product.status === 'inactive' && <p className="status-message">Producto desactivado</p>}
        </div>

        {baseLabel && base && (
          <div className="price-hero" aria-label="Precio registrado">
            <span className="price">{baseLabel.price}</span>
            <span className="per">{baseLabel.per}</span>
            <small>Actualizado el {formatDate(base.updatedAt)}</small>
          </div>
        )}

        <Link to={`/producto/${product.id}/historial`} className="menu-row history-link">
          <ClockIcon />
          <span className="menu-label">
            Historial de precios
            <span className="product-row-sub">
              {lastChange ? (
                <>
                  Último cambio el {formatDate(lastChange.changedAt)}: <Trend oldPrice={lastChange.oldPrice} newPrice={lastChange.newPrice} />
                </>
              ) : (
                'Sin cambios desde que se registró'
              )}
            </span>
          </span>
          <ChevronRightIcon className="chevron" />
        </Link>

        {product.description && <p>{product.description}</p>}

        {presentations.length > 1 && (
          <Section title="Presentaciones">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Presentación</th>
                  <th className="num">Precio</th>
                </tr>
              </thead>
              <tbody>
                {presentations.map((p) => {
                  const label = priceLabel(p, customUnits);
                  return (
                    <tr key={p.id}>
                      <td>
                        {p.name}
                        <span className="rounded-note">{label.per}</span>
                      </td>
                      <td className="num price">{label.price}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Section>
        )}

        {equivalents.length > 0 && (
          <Section title="Precios equivalentes">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Cantidad</th>
                  <th className="num">Precio</th>
                </tr>
              </thead>
              <tbody>
                {equivalents.map(({ label, result }) => (
                  <tr key={label}>
                    <td>{label}</td>
                    <td className="num">
                      <span className="price">{formatMoney(result.charge)}</span>
                      {result.wasRounded && (
                        <span className="rounded-note">redondeado · exacto {formatExact(result.exact)}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {unitPrice && baseUnit && baseUnit.dimension !== 'count' && (
              <p className="per">
                Precio por {baseUnit.dimension === 'mass' ? 'gramo' : 'mililitro'}: {formatMoney(unitPrice.unitPrice, settings?.unitPriceDecimals ?? 4)}
              </p>
            )}
          </Section>
        )}

        <Link to={`/calculadora?producto=${product.id}&desde=ficha`} className="button">
          <CalculatorIcon /> Calcular otra cantidad
        </Link>

        <div className="row-actions">
          <Link to={`/admin/producto/${product.id}`} className="button secondary small">
            Editar
          </Link>
          <Link to={`/admin/precio/${product.id}`} className="button secondary small">
            Cambiar precio
          </Link>
        </div>

        <FavoriteButton productId={product.id} />

        <Section title="Datos">
          <dl className="info-list">
            <dt>Tipo de venta</dt>
            <dd>{SALE_TYPE_LABEL[product.saleType]}</dd>
            {baseUnit && (
              <>
                <dt>Unidad base</dt>
                <dd>
                  {baseUnit.name} ({DIMENSION_LABEL[baseUnit.dimension]})
                </dd>
              </>
            )}
            {product.code && (
              <>
                <dt>Código</dt>
                <dd>{product.code}</dd>
              </>
            )}
            {product.synonyms.length > 0 && (
              <>
                <dt>También se llama</dt>
                <dd>{product.synonyms.join(', ')}</dd>
              </>
            )}
            <dt>Registrado</dt>
            <dd>{formatDate(product.createdAt)}</dd>
            <dt>Modificado</dt>
            <dd>{formatDate(product.updatedAt)}</dd>
          </dl>
        </Section>
      </Screen>
    </>
  );
}

import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { EmptyState, Screen, ScreenHeader, Section } from '../../ui/components';
import { SearchIcon } from '../../ui/icons';
import { buildSearchIndex, search } from '../../domain/search';
import {
  Dec,
  calculatePrice,
  compatibleUnits,
  formatExact,
  formatMoney,
  getUnit,
  priceLabel,
  toDecimal,
  type UnitDefinition,
} from '../../domain/pricing';
import { Loading, ProductThumb } from '../catalog/components';
import { useProductDetail, useSearchableProducts, useSettings } from '../catalog/data';
import type { Presentation } from '../../db/types';

/**
 * Calculadora de precios: 1) buscar y elegir producto, 2) escribir la cantidad,
 * 3) elegir la unidad. El precio aparece al instante, sin pulsar ningún botón.
 */
export function CalculatorScreen() {
  const [params, setParams] = useSearchParams();
  const productId = params.get('producto') ?? undefined;

  return (
    <>
      <ScreenHeader title="Calculadora" back={!!params.get('desde')} />
      <Screen label="Calculadora">
        {productId ? (
          <CalculatorPanel
            productId={productId}
            onChangeProduct={() => setParams({}, { replace: true })}
          />
        ) : (
          <ProductPicker onPick={(id) => setParams({ producto: id }, { replace: true })} />
        )}
      </Screen>
    </>
  );
}

/** Paso 1: buscar y elegir el producto. */
function ProductPicker({ onPick }: { onPick: (id: string) => void }) {
  const [query, setQuery] = useState('');
  const products = useSearchableProducts();
  const index = useMemo(() => (products ? buildSearchIndex(products) : undefined), [products]);
  const hits = useMemo(() => (index && query.trim() ? search(index, query, 8) : []), [index, query]);

  return (
    <Section title="1. Elige el producto">
      <label className="search-field">
        <SearchIcon />
        <span className="visually-hidden">Buscar producto para calcular</span>
        <input
          type="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          placeholder="Escribe el producto, por ejemplo «azúcar»"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {products === undefined ? (
        <Loading />
      ) : products.length === 0 ? (
        <EmptyState title="Todavía no hay productos registrados">
          Para probar, carga productos de ejemplo en Administrar › Configuración.
        </EmptyState>
      ) : query.trim() && hits.length === 0 ? (
        <EmptyState icon={<SearchIcon />} title={`«${query.trim()}» no está registrado`} />
      ) : (
        <ul className="product-list" aria-label="Productos para calcular">
          {hits.map(({ item }) => {
            const label = item.summary.base ? priceLabel(item.summary.base) : undefined;
            return (
              <li key={item.id}>
                <button type="button" className="product-row picker-row" onClick={() => onPick(item.id)}>
                  <ProductThumb photoId={item.summary.product.photoId} fallback={item.summary.category?.icon} />
                  <span className="product-row-text">
                    <span className="product-row-name">{item.name}</span>
                    {label && (
                      <span className="product-row-sub">
                        {label.price} {label.per}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}

/** Cantidades rápidas según la unidad base del producto. */
const QUICK_AMOUNTS: Record<string, { quantity: string; unitCode: string; label: string }[]> = {
  mass: [
    { quantity: '100', unitCode: 'g', label: '100 g' },
    { quantity: '250', unitCode: 'g', label: '250 g' },
    { quantity: '1', unitCode: 'half_kg', label: '½ kg' },
    { quantity: '1', unitCode: 'kg', label: '1 kg' },
  ],
  volume: [
    { quantity: '250', unitCode: 'ml', label: '250 ml' },
    { quantity: '1', unitCode: 'half_l', label: '½ L' },
    { quantity: '1', unitCode: 'l', label: '1 L' },
  ],
  count: [
    { quantity: '1', unitCode: 'unit', label: '1 unidad' },
    { quantity: '1', unitCode: 'half_dozen', label: '½ docena' },
    { quantity: '1', unitCode: 'dozen', label: '1 docena' },
  ],
};

const unitChipLabel = (u: UnitDefinition) => (u.dimension === 'mass' || u.dimension === 'volume' ? u.symbol : u.plural);

/** Pasos 2 y 3: cantidad, unidad y resultado. */
function CalculatorPanel({ productId, onChangeProduct }: { productId: string; onChangeProduct: () => void }) {
  const data = useProductDetail(productId);
  const settings = useSettings();
  const [presentationId, setPresentationId] = useState<string>();
  const [quantity, setQuantity] = useState('');
  const [unitCode, setUnitCode] = useState<string>();

  if (data === undefined || settings === undefined) return <Loading />;
  if (data === null) {
    return (
      <>
        <EmptyState title="Producto no encontrado" />
        <button type="button" className="button secondary" onClick={onChangeProduct}>
          Elegir otro producto
        </button>
      </>
    );
  }

  const { product, presentations, category, customUnits } = data;
  const defaultBase = presentations.find((p) => p.isPricingBase) ?? presentations[0];
  const base: Presentation | undefined = presentations.find((p) => p.id === presentationId) ?? defaultBase;
  if (!base) return <EmptyState title="Este producto no tiene precio registrado" />;

  const baseUnit = getUnit(base.unitCode, customUnits);
  // Una presentación cerrada (caja, bolsa de 900 g sin fracciones) solo se calcula por unidades enteras de ella.
  const fractional = base.allowsFractions || baseUnit?.dimension === 'count';
  const units = fractional
    ? compatibleUnits(base.unitCode, { hasDensity: !!product.densityGPerMl, customUnits })
    : baseUnit
      ? [{ ...baseUnit, dimension: 'commercial' as const, plural: base.name, symbol: base.name }]
      : [];
  const selectedUnit = units.find((u) => u.code === unitCode) ?? units[0];
  const quick = fractional && baseUnit ? QUICK_AMOUNTS[baseUnit.dimension] ?? [] : [];

  const priceBase = fractional
    ? { price: base.salePrice, quantity: base.quantity, unitCode: base.unitCode, densityGPerMl: product.densityGPerMl }
    : { price: base.salePrice, quantity: '1', unitCode: 'other' };
  const result =
    quantity.trim() && selectedUnit
      ? calculatePrice(
          priceBase,
          { quantity, unitCode: fractional ? selectedUnit.code : 'other' },
          { rounding: settings.rounding, customUnits },
        )
      : undefined;

  const baseLabel = priceLabel(base, customUnits);
  const qtyText = result?.ok ? `${toDecimal(quantity.replace(',', '.')).toFixed()} ${selectedUnit ? unitChipLabel(selectedUnit) : ''}` : '';

  return (
    <>
      <div className="calc-product">
        <ProductThumb photoId={product.photoId} fallback={category?.icon} />
        <div className="product-row-text">
          <span className="product-row-name">{product.name}</span>
          <span className="product-row-sub">
            {baseLabel.price} {baseLabel.per}
          </span>
        </div>
        <button type="button" className="button secondary small" onClick={onChangeProduct}>
          Cambiar
        </button>
      </div>

      {presentations.length > 1 && (
        <Section title="Calcular con">
          <div className="chips" role="group" aria-label="Presentación">
            {presentations.map((p) => (
              <button
                key={p.id}
                type="button"
                className="chip"
                aria-pressed={p.id === base.id}
                onClick={() => {
                  setPresentationId(p.id);
                  setUnitCode(undefined);
                }}
              >
                {p.name}
              </button>
            ))}
          </div>
        </Section>
      )}

      <Section title="2. Cantidad">
        <div className="qty-row">
          <input
            className="qty-input"
            inputMode="decimal"
            autoFocus
            enterKeyHint="done"
            aria-label="Cantidad"
            placeholder="0"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value.replace(/[^\d.,]/g, ''))}
          />
          <span className="qty-unit">{selectedUnit ? unitChipLabel(selectedUnit) : ''}</span>
        </div>
        <div className="chips" role="group" aria-label="Unidad">
          {units.map((u) => (
            <button
              key={u.code}
              type="button"
              className="chip"
              aria-pressed={u.code === selectedUnit?.code}
              onClick={() => setUnitCode(u.code)}
            >
              {unitChipLabel(u)}
            </button>
          ))}
        </div>
        {quick.length > 0 && (
          <div className="chips" role="group" aria-label="Cantidades rápidas">
            {quick.map((q) => (
              <button
                key={q.label}
                type="button"
                className="chip quick"
                onClick={() => {
                  setQuantity(q.quantity);
                  setUnitCode(q.unitCode);
                }}
              >
                {q.label}
              </button>
            ))}
          </div>
        )}
      </Section>

      <div className="calc-result" aria-live="polite" aria-label="Resultado">
        {!result ? (
          <p className="per">Escribe la cantidad para ver el precio.</p>
        ) : !result.ok ? (
          <p className="error-text" role="alert">
            {result.message}
          </p>
        ) : (
          <>
            <span className="per">
              {qtyText} de {product.name}
            </span>
            <span className="price">{formatMoney(result.charge)}</span>
            {result.wasRounded && (
              <span className="rounded-note">Redondeado · exacto {formatExact(result.exact)}</span>
            )}
            <span className="formula">
              {fractional
                ? `${formatMoney(toDecimal(base.salePrice))} por ${baseLabel.per.replace('por ', '')} → ${formatMoney(result.unitPrice, settings.unitPriceDecimals)} por ${getUnit(result.unitPriceUnitCode)?.name ?? ''}`
                : `${formatMoney(toDecimal(base.salePrice))} × ${new Dec(quantity.replace(',', '.')).toFixed()}`}
            </span>
          </>
        )}
      </div>
    </>
  );
}

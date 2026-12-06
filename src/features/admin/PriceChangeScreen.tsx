/**
 * Cambio de precio de una presentación. Antes de guardar muestra el precio anterior, el nuevo,
 * la diferencia y el porcentaje, y pide confirmación. Cada cambio queda en el historial.
 */
import { useState, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { EmptyState, Screen, ScreenHeader, Section } from '../../ui/components';
import { BoxIcon } from '../../ui/icons';
import { ConfirmDialog } from '../../ui/Dialog';
import { Loading, ProductThumb } from '../catalog/components';
import { useProductDetail } from '../catalog/data';
import { Field, errorMessage, invalidProps } from './Field';
import { previewPriceChange, type PriceChangePreview } from './priceChange';
import { getDB } from '../../db/database';
import { changePrice } from '../../db/repositories/prices';
import { formatMoney, priceLabel, toDecimal } from '../../domain/pricing';
import type { Presentation } from '../../db/types';

type Kind = 'sale' | 'purchase';

export function PriceChangeScreen() {
  const { productId } = useParams();
  const [params] = useSearchParams();
  const data = useProductDetail(productId);

  if (data === undefined) {
    return (
      <>
        <ScreenHeader title="Cambiar precio" back />
        <Screen label="Cambiar precio">
          <Loading />
        </Screen>
      </>
    );
  }
  if (data === null) {
    return (
      <>
        <ScreenHeader title="Cambiar precio" back />
        <Screen label="Cambiar precio">
          <EmptyState icon={<BoxIcon />} title="Producto no encontrado" />
        </Screen>
      </>
    );
  }
  return (
    <PriceChangeForm
      key={data.product.id}
      data={data}
      initialPresentationId={params.get('presentacion') ?? undefined}
    />
  );
}

function PriceChangeForm({
  data,
  initialPresentationId,
}: {
  data: NonNullable<ReturnType<typeof useProductDetail>>;
  initialPresentationId?: string;
}) {
  const { product, presentations, category, customUnits } = data;
  const [presentationId, setPresentationId] = useState(
    presentations.find((p) => p.id === initialPresentationId)?.id ?? presentations[0]?.id,
  );
  const [kind, setKind] = useState<Kind>('sale');
  const [newPrice, setNewPrice] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  const [preview, setPreview] = useState<PriceChangePreview>();
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<string>();

  const presentation = presentations.find((p) => p.id === presentationId);
  const current = presentation ? (kind === 'sale' ? presentation.salePrice : presentation.purchasePrice) : undefined;

  function review(event: FormEvent) {
    event.preventDefault();
    setDone(undefined);
    const result = previewPriceChange(current, newPrice);
    if (!result) {
      setError('Escribe un precio válido (por ejemplo 12.50).');
      return;
    }
    if (result.oldPrice && result.oldPrice.eq(result.newPrice)) {
      setError('El precio nuevo es igual al actual.');
      return;
    }
    setError(undefined);
    setPreview(result);
  }

  async function confirm() {
    if (!presentation) return;
    setSaving(true);
    try {
      const record = await changePrice(getDB(), { presentationId: presentation.id, newPrice, kind, reason });
      setDone(
        `Listo: ${kind === 'sale' ? 'precio de venta' : 'precio de compra'} de «${presentation.name}» cambiado a ${formatMoney(toDecimal(record.newPrice))}.`,
      );
      setNewPrice('');
      setReason('');
      setPreview(undefined);
    } catch (e) {
      setError(errorMessage(e));
      setPreview(undefined);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <ScreenHeader title="Cambiar precio" back />
      <Screen label="Cambiar precio">
        <div className="calc-product">
          <ProductThumb photoId={product.photoId} fallback={category?.icon} />
          <div className="product-row-text">
            <span className="product-row-name">{product.name}</span>
            {product.brand && <span className="product-row-sub">{product.brand}</span>}
          </div>
        </div>

        {done && (
          <p className="status-message" role="status">
            {done}
          </p>
        )}

        <form className="form" onSubmit={review} noValidate aria-label="Nuevo precio">
          {presentations.length > 1 && (
            <Section title="Presentación">
              <div className="chips" role="group" aria-label="Presentación">
                {presentations.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="chip"
                    aria-pressed={p.id === presentationId}
                    onClick={() => {
                      setPresentationId(p.id);
                      setError(undefined);
                    }}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </Section>
          )}

          <div className="chips" role="group" aria-label="Tipo de precio">
            {(['sale', 'purchase'] as const).map((k) => (
              <button
                key={k}
                type="button"
                className="chip"
                aria-pressed={kind === k}
                onClick={() => {
                  setKind(k);
                  setError(undefined);
                }}
              >
                {k === 'sale' ? 'Precio de venta' : 'Precio de compra'}
              </button>
            ))}
          </div>

          {presentation && <CurrentPrice presentation={presentation} kind={kind} customUnits={customUnits} />}

          <Field id="np-price" label="Precio nuevo (S/)" error={error}>
            <input
              id="np-price"
              inputMode="decimal"
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              autoComplete="off"
              {...invalidProps('np-price', error)}
            />
          </Field>
          <Field id="np-reason" label="Motivo" hint="Opcional. Ej.: subió el proveedor.">
            <input id="np-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} />
          </Field>
          <button type="submit" className="button" disabled={!presentation}>
            Revisar cambio
          </button>
        </form>

        <Link to={`/producto/${product.id}`} className="button secondary">
          Ver ficha del producto
        </Link>
      </Screen>

      {preview && presentation && (
        <ConfirmDialog
          title="¿Confirmas el cambio de precio?"
          confirmLabel={saving ? 'Guardando…' : 'Sí, cambiar precio'}
          onCancel={() => setPreview(undefined)}
          onConfirm={() => void confirm()}
          busy={saving}
        >
          <p>
            <strong>{product.name}</strong> · {presentation.name} · {kind === 'sale' ? 'precio de venta' : 'precio de compra'}
          </p>
          <div className="price-compare" aria-label="Precio anterior y nuevo">
            {preview.oldPrice && <span className="old">{formatMoney(preview.oldPrice)}</span>}
            {preview.oldPrice && <span aria-hidden="true">→</span>}
            <span className="price">{formatMoney(preview.newPrice)}</span>
          </div>
          {preview.difference && (
            <p>
              Diferencia: {preview.difference.gte(0) ? '+' : '−'}
              {formatMoney(preview.difference.abs())}
              {preview.percent && ` (${preview.percent.gte(0) ? '+' : '−'}${preview.percent.abs().toFixed(1)} %)`}
            </p>
          )}
          {!preview.oldPrice && <p>No tenía precio de compra registrado.</p>}
          {preview.isLarge && (
            <p className="warning" role="alert">
              Es un cambio grande. Revisa que el precio esté bien escrito (por ejemplo, 4.50 y no 45.0).
            </p>
          )}
          {reason.trim() && <p>Motivo: {reason.trim()}</p>}
        </ConfirmDialog>
      )}
    </>
  );
}

function CurrentPrice({
  presentation,
  kind,
  customUnits,
}: {
  presentation: Presentation;
  kind: Kind;
  customUnits: NonNullable<ReturnType<typeof useProductDetail>>['customUnits'];
}) {
  if (kind === 'purchase' && !presentation.purchasePrice) {
    return <p className="hint">Sin precio de compra registrado.</p>;
  }
  const label = priceLabel(
    kind === 'sale' ? presentation : { ...presentation, salePrice: presentation.purchasePrice! },
    customUnits,
  );
  return (
    <div className="price-hero" aria-label="Precio actual">
      <small>Precio actual</small>
      <span className="price">{label.price}</span>
      <span className="per">{label.per}</span>
    </div>
  );
}

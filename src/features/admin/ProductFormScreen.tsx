/**
 * Formulario para registrar o editar un producto.
 *
 * Los precios de las presentaciones que ya existen no se editan aquí: se cambian en
 * «Cambiar precio», que pide confirmación y guarda el historial. Aquí solo se escriben
 * los precios de presentaciones nuevas.
 */
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { EmptyState, Screen, ScreenHeader, Section } from '../../ui/components';
import { BoxIcon, PlusIcon, TagIcon } from '../../ui/icons';
import { ConfirmDialog } from '../../ui/Dialog';
import { Loading, ProductThumb } from '../catalog/components';
import { useCategoryTree, useProductDetail } from '../catalog/data';
import { Field, errorMessage, invalidProps } from './Field';
import { getDB } from '../../db/database';
import { customUnitDefinitions } from '../../db/units';
import { DataError } from '../../db/errors';
import type { Product, SaleType } from '../../db/types';
import {
  ALLOWED_DIMENSIONS,
  createProduct,
  findSimilarProducts,
  setProductStatus,
  updateProduct,
  type ProductInput,
  type ProductWithPresentations,
} from '../../db/repositories/products';
import { deletePhoto, savePhoto } from '../../db/repositories/photos';
import { compressPhoto } from '../../services/photos';
import { BUILTIN_UNITS, getUnit, type UnitDefinition } from '../../domain/pricing';

interface PresentationDraft {
  key: string;
  id?: string;
  name: string;
  unitCode: string;
  quantity: string;
  salePrice: string;
  purchasePrice: string;
  isPricingBase: boolean;
  allowsFractions: boolean;
}

interface Draft {
  name: string;
  brand: string;
  code: string;
  synonyms: string;
  categoryId: string;
  subcategoryId: string;
  description: string;
  saleType: SaleType;
  density: string;
  presentations: PresentationDraft[];
}

type PhotoState = { kind: 'keep' } | { kind: 'remove' } | { kind: 'new'; blob: Blob; url: string };

const SALE_TYPES: { value: SaleType; label: string }[] = [
  { value: 'weight', label: 'Por peso (kg, g…)' },
  { value: 'volume', label: 'Por volumen (L, ml…)' },
  { value: 'unit', label: 'Por unidad (unidad, docena…)' },
  { value: 'pack', label: 'Por caja o saco (empaque cerrado)' },
];

const DEFAULT_UNIT: Record<SaleType, string> = { weight: 'kg', volume: 'l', unit: 'unit', pack: 'box' };
const DEFAULT_NAME: Record<string, string> = { kg: 'Kilo', l: 'Litro', unit: 'Unidad', box: 'Caja', sack: 'Saco', dozen: 'Docena' };

/** Tamaños para cajas y sacos. Cada tamaño es una presentación con su propio precio. */
const SIZES: Record<string, { base: string; sizes: string[] }> = {
  box: { base: 'Caja', sizes: ['chica', 'mediana', 'grande'] },
  sack: { base: 'Saco', sizes: ['chico', 'mediano', 'grande'] },
};

/** Tamaño elegido según el nombre ("Caja mediana" → "mediana"). */
function sizeFromName(unitCode: string, name: string): string | undefined {
  const def = SIZES[unitCode];
  const words = name.trim().toLowerCase().split(/\s+/);
  return def?.sizes.find((s) => words.includes(s));
}

/** Cambia el tamaño en el nombre, conservando el resto ("Caja x24" → "Caja grande x24"). */
function nameWithSize(unitCode: string, name: string, size: string | undefined): string {
  const def = SIZES[unitCode]!;
  const rest = name
    .trim()
    .split(/\s+/)
    .filter((w) => w && w.toLowerCase() !== def.base.toLowerCase() && !def.sizes.includes(w.toLowerCase()))
    .join(' ');
  return [def.base, size, rest].filter(Boolean).join(' ');
}

let keyCounter = 0;
const nextKey = () => `p${++keyCounter}`;

function newPresentation(saleType: SaleType, isPricingBase: boolean, unitCode = DEFAULT_UNIT[saleType]): PresentationDraft {
  return {
    key: nextKey(),
    name: DEFAULT_NAME[unitCode] ?? '',
    unitCode,
    quantity: '1',
    salePrice: '',
    purchasePrice: '',
    isPricingBase,
    allowsFractions: true,
  };
}

function emptyDraft(categoryId = ''): Draft {
  return {
    name: '',
    brand: '',
    code: '',
    synonyms: '',
    categoryId,
    subcategoryId: '',
    description: '',
    saleType: 'weight',
    density: '',
    presentations: [newPresentation('weight', true)],
  };
}

function draftFrom(product: ProductWithPresentations): Draft {
  return {
    name: product.name,
    brand: product.brand ?? '',
    code: product.code ?? '',
    synonyms: product.synonyms.join(', '),
    categoryId: product.categoryId,
    subcategoryId: product.subcategoryId ?? '',
    description: product.description ?? '',
    saleType: product.saleType,
    density: product.densityGPerMl ?? '',
    presentations: product.presentations.map((p) => ({
      key: nextKey(),
      id: p.id,
      name: p.name,
      unitCode: p.unitCode,
      quantity: p.quantity,
      salePrice: p.salePrice,
      purchasePrice: p.purchasePrice ?? '',
      isPricingBase: p.isPricingBase,
      allowsFractions: p.allowsFractions,
    })),
  };
}

function toInput(draft: Draft, photoId: string | undefined): ProductInput {
  return {
    name: draft.name,
    brand: draft.brand,
    code: draft.code,
    synonyms: draft.synonyms.split(',').map((s) => s.trim()).filter(Boolean),
    categoryId: draft.categoryId,
    subcategoryId: draft.subcategoryId || undefined,
    description: draft.description,
    saleType: draft.saleType,
    densityGPerMl: draft.density,
    photoId,
    presentations: draft.presentations.map((p) => ({
      id: p.id,
      name: p.name,
      unitCode: p.unitCode,
      quantity: p.quantity,
      salePrice: p.salePrice,
      purchasePrice: p.purchasePrice,
      isPricingBase: p.isPricingBase,
      allowsFractions: p.allowsFractions,
    })),
  };
}

/** Pantalla de producto nuevo (/admin/producto/nuevo) o de edición (/admin/producto/:id). */
export function ProductFormScreen() {
  const { productId } = useParams();
  const isNew = !productId || productId === 'nuevo';
  const data = useProductDetail(isNew ? undefined : productId);

  if (!isNew && data === undefined) {
    return (
      <>
        <ScreenHeader title="Editar producto" back />
        <Screen label="Editar producto">
          <Loading />
        </Screen>
      </>
    );
  }
  if (!isNew && !data) {
    return (
      <>
        <ScreenHeader title="Editar producto" back />
        <Screen label="Editar producto">
          <EmptyState icon={<BoxIcon />} title="Producto no encontrado" />
        </Screen>
      </>
    );
  }
  const product = data ? { ...data.product, presentations: data.presentations } : undefined;
  return <ProductForm key={product?.id ?? 'nuevo'} product={product} />;
}

function ProductForm({ product }: { product?: ProductWithPresentations }) {
  const navigate = useNavigate();
  const tree = useCategoryTree();
  const customUnits = useLiveQuery(() => customUnitDefinitions(getDB())) ?? [];
  const [draft, setDraft] = useState<Draft>(() => (product ? draftFrom(product) : emptyDraft()));
  const [photo, setPhoto] = useState<PhotoState>({ kind: 'keep' });
  const [photoError, setPhotoError] = useState<string>();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [summary, setSummary] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [duplicates, setDuplicates] = useState<Product[]>();
  const [confirmStatus, setConfirmStatus] = useState(false);

  // Libera la vista previa de la foto al cambiarla o salir.
  useEffect(() => () => void (photo.kind === 'new' && URL.revokeObjectURL(photo.url)), [photo]);

  const category = tree?.find((n) => n.category.id === draft.categoryId);
  const units = useMemo(
    () =>
      [...BUILTIN_UNITS, ...customUnits].filter((u: UnitDefinition) =>
        ALLOWED_DIMENSIONS[draft.saleType].includes(u.dimension),
      ),
    [customUnits, draft.saleType],
  );

  const set = <K extends keyof Draft>(field: K, value: Draft[K]) => setDraft((d) => ({ ...d, [field]: value }));
  const setPresentation = (key: string, changes: Partial<PresentationDraft>) =>
    setDraft((d) => ({
      ...d,
      presentations: d.presentations.map((p) =>
        p.key === key ? { ...p, ...changes } : changes.isPricingBase ? { ...p, isPricingBase: false } : p,
      ),
    }));

  function changeSaleType(saleType: SaleType) {
    setDraft((d) => ({
      ...d,
      saleType,
      // Las unidades que ya no corresponden se cambian por la unidad típica del nuevo tipo.
      presentations: d.presentations.map((p) => {
        const unit = getUnit(p.unitCode, customUnits);
        if (unit && ALLOWED_DIMENSIONS[saleType].includes(unit.dimension)) return p;
        const unitCode = DEFAULT_UNIT[saleType];
        return { ...p, unitCode, name: p.id ? p.name : (DEFAULT_NAME[unitCode] ?? p.name) };
      }),
    }));
  }

  /** Agrega una presentación; con unitCode, una caja o un saco (válidos en cualquier tipo de venta). */
  function addPresentation(unitCode?: string) {
    setDraft((d) => ({
      ...d,
      presentations: [...d.presentations, newPresentation(d.saleType, d.presentations.length === 0, unitCode)],
    }));
  }

  /** La docena es una unidad de conteo: el producto pasa a venderse «por unidad». */
  function addDozen() {
    if (draft.saleType !== 'unit') changeSaleType('unit');
    addPresentation('dozen');
  }

  function removePresentation(key: string) {
    setDraft((d) => {
      const rest = d.presentations.filter((p) => p.key !== key);
      if (rest.length > 0 && !rest.some((p) => p.isPricingBase)) rest[0] = { ...rest[0]!, isPricingBase: true };
      return { ...d, presentations: rest };
    });
  }

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    setPhotoError(undefined);
    try {
      const blob = await compressPhoto(file);
      setPhoto({ kind: 'new', blob, url: URL.createObjectURL(blob) });
    } catch (e) {
      setPhotoError(errorMessage(e));
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const nameChanged = !product || product.name !== draft.name.trim() || (product.brand ?? '') !== draft.brand.trim();
    if (nameChanged && draft.name.trim()) {
      const similar = await findSimilarProducts(getDB(), draft.name, draft.brand, product?.id);
      if (similar.length > 0) {
        setDuplicates(similar);
        return;
      }
    }
    await save();
  }

  async function save() {
    setDuplicates(undefined);
    setSaving(true);
    const db = getDB();
    let newPhotoId: string | undefined;
    try {
      if (photo.kind === 'new') newPhotoId = await savePhoto(db, photo.blob);
      const photoId = photo.kind === 'new' ? newPhotoId : photo.kind === 'remove' ? undefined : product?.photoId;
      const input = toInput(draft, photoId);
      const saved = product ? await updateProduct(db, product.id, input) : await createProduct(db, input);
      // La foto anterior ya no se usa.
      if (product?.photoId && photo.kind !== 'keep') await deletePhoto(db, product.photoId);
      navigate(`/producto/${saved.id}`, { replace: true });
    } catch (e) {
      await deletePhoto(db, newPhotoId);
      setErrors(e instanceof DataError ? e.fields : {});
      setSummary(errorMessage(e));
      setSaving(false);
      window.scrollTo({ top: 0 });
    }
  }

  async function toggleStatus() {
    if (!product) return;
    const next = product.status === 'active' ? 'inactive' : 'active';
    await setProductStatus(getDB(), product.id, next);
    setConfirmStatus(false);
    navigate(next === 'inactive' ? '/admin/inactivos' : `/producto/${product.id}`, { replace: true });
  }

  if (tree === undefined) return <Loading />;

  const currentPhotoId = photo.kind === 'keep' ? product?.photoId : undefined;
  const title = product ? 'Editar producto' : 'Nuevo producto';

  return (
    <>
      <ScreenHeader title={title} back />
      <Screen label={title}>
        {summary && (
          <div className="error-summary" role="alert">
            {summary}
          </div>
        )}

        <form className="form" onSubmit={onSubmit} noValidate aria-label={title}>
          <Section title="Datos del producto">
            <div className="form">
              <Field id="f-name" label="Nombre *" error={errors.name}>
                <input
                  id="f-name"
                  value={draft.name}
                  onChange={(e) => set('name', e.target.value)}
                  autoComplete="off"
                  maxLength={120}
                  {...invalidProps('f-name', errors.name)}
                />
              </Field>
              <Field id="f-brand" label="Marca">
                <input id="f-brand" value={draft.brand} onChange={(e) => set('brand', e.target.value)} autoComplete="off" />
              </Field>
              <Field id="f-category" label="Categoría *" error={errors.categoryId}>
                <select
                  id="f-category"
                  value={draft.categoryId}
                  onChange={(e) => setDraft((d) => ({ ...d, categoryId: e.target.value, subcategoryId: '' }))}
                  {...invalidProps('f-category', errors.categoryId)}
                >
                  <option value="">Elige una categoría</option>
                  {tree.map(({ category: c }) => (
                    <option key={c.id} value={c.id}>
                      {c.icon ? `${c.icon} ` : ''}
                      {c.name}
                    </option>
                  ))}
                </select>
              </Field>
              {category && category.subcategories.length > 0 && (
                <Field id="f-subcategory" label="Subcategoría" error={errors.subcategoryId}>
                  <select
                    id="f-subcategory"
                    value={draft.subcategoryId}
                    onChange={(e) => set('subcategoryId', e.target.value)}
                    {...invalidProps('f-subcategory', errors.subcategoryId)}
                  >
                    <option value="">Ninguna</option>
                    {category.subcategories.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              <Field id="f-code" label="Código interno" hint="Opcional. No puede repetirse." error={errors.code}>
                <input
                  id="f-code"
                  value={draft.code}
                  onChange={(e) => set('code', e.target.value)}
                  autoComplete="off"
                  {...invalidProps('f-code', errors.code)}
                />
              </Field>
              <Field id="f-synonyms" label="Otros nombres" hint="Separados por comas. Ayudan al buscador (ej.: azúcar rubia, azúcar morena).">
                <input id="f-synonyms" value={draft.synonyms} onChange={(e) => set('synonyms', e.target.value)} autoComplete="off" />
              </Field>
              <Field id="f-description" label="Descripción u observaciones">
                <textarea id="f-description" value={draft.description} onChange={(e) => set('description', e.target.value)} />
              </Field>
            </div>
          </Section>

          <Section title="Foto">
            <div className="photo-field">
              {photo.kind === 'new' ? (
                <img src={photo.url} alt="Foto nueva del producto" className="photo-preview" />
              ) : (
                <ProductThumb photoId={currentPhotoId} fallback={category?.category.icon} size="sm" />
              )}
              <div className="photo-actions">
                <label className="button secondary small file-button">
                  {currentPhotoId || photo.kind === 'new' ? 'Cambiar foto' : 'Agregar foto'}
                  <input
                    type="file"
                    accept="image/*"
                    aria-label="Elegir foto"
                    onChange={(e) => {
                      void pickPhoto(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
                {(currentPhotoId || photo.kind === 'new') && (
                  <button type="button" className="button danger small" onClick={() => setPhoto({ kind: 'remove' })}>
                    Quitar foto
                  </button>
                )}
              </div>
            </div>
            <p className="hint">En el iPhone puedes tomar la foto con la cámara o elegirla de tus fotos.</p>
            {photoError && <p className="error-text">{photoError}</p>}
          </Section>

          <Section title="Cómo se vende">
            <div className="form">
              <Field id="f-saletype" label="Tipo de venta *" error={errors.saleType}>
                <select id="f-saletype" value={draft.saleType} onChange={(e) => changeSaleType(e.target.value as SaleType)}>
                  {SALE_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </Field>
              {draft.saleType !== 'unit' && (
                <Field
                  id="f-density"
                  label="Densidad (gramos por mililitro)"
                  hint="Opcional. Solo si la conoces: permite calcular por peso un producto que se vende por volumen, o al revés. Ej.: aceite 0.92."
                  error={errors.densityGPerMl}
                >
                  <input
                    id="f-density"
                    inputMode="decimal"
                    value={draft.density}
                    onChange={(e) => set('density', e.target.value)}
                    {...invalidProps('f-density', errors.densityGPerMl)}
                  />
                </Field>
              )}
            </div>
          </Section>

          <Section title="Precios y presentaciones">
            <div className="form">
              {errors.presentations && <p className="error-text">{errors.presentations}</p>}
              {draft.presentations.map((p, i) => (
                <PresentationEditor
                  key={p.key}
                  index={i}
                  value={p}
                  units={units}
                  customUnits={customUnits}
                  errors={errors}
                  canRemove={draft.presentations.length > 1}
                  productId={product?.id}
                  onChange={(changes) => setPresentation(p.key, changes)}
                  onRemove={() => removePresentation(p.key)}
                />
              ))}
              <button type="button" className="button secondary" onClick={() => addPresentation()}>
                <PlusIcon /> Agregar otra presentación
              </button>
              <div className="quick-add" role="group" aria-label="Agregar rápido">
                <button type="button" className="button secondary small" onClick={() => addPresentation('box')}>
                  <PlusIcon /> Por caja
                </button>
                <button type="button" className="button secondary small" onClick={() => addPresentation('sack')}>
                  <PlusIcon /> Por saco
                </button>
                <button type="button" className="button secondary small" onClick={addDozen}>
                  <PlusIcon /> Por docena
                </button>
              </div>
              <p className="hint">
                Caja y saco: en el nombre indica el contenido («Saco 50 kg», «Caja x24»); el precio es por caja o saco
                completo. Docena: el producto se vende por unidad y la calculadora convierte docenas y unidades.
              </p>
            </div>
          </Section>

          <div className="form-actions">
            <button type="submit" className="button" disabled={saving}>
              {saving ? 'Guardando…' : product ? 'Guardar cambios' : 'Guardar producto'}
            </button>
            {product && (
              <button type="button" className="button danger" onClick={() => setConfirmStatus(true)}>
                {product.status === 'active' ? 'Desactivar producto' : 'Reactivar producto'}
              </button>
            )}
          </div>
        </form>
      </Screen>

      {duplicates && (
        <ConfirmDialog
          title="¿Producto repetido?"
          confirmLabel="Guardar igual"
          cancelLabel="Revisar"
          onCancel={() => setDuplicates(undefined)}
          onConfirm={() => void save()}
          busy={saving}
        >
          <p>Ya hay un producto con el mismo nombre y marca:</p>
          <ul>
            {duplicates.map((d) => (
              <li key={d.id}>
                <strong>{d.name}</strong>
                {d.brand ? ` · ${d.brand}` : ''}
                {d.status === 'inactive' ? ' (desactivado)' : ''}
              </li>
            ))}
          </ul>
          <p>¿Quieres guardarlo de todas formas?</p>
        </ConfirmDialog>
      )}

      {confirmStatus && product && (
        <ConfirmDialog
          title={product.status === 'active' ? '¿Desactivar este producto?' : '¿Reactivar este producto?'}
          confirmLabel={product.status === 'active' ? 'Desactivar' : 'Reactivar'}
          danger={product.status === 'active'}
          onCancel={() => setConfirmStatus(false)}
          onConfirm={() => void toggleStatus()}
        >
          {product.status === 'active' ? (
            <p>
              «{product.name}» dejará de aparecer en el catálogo, el buscador y la calculadora. Se conservan sus datos y su
              historial, y puedes reactivarlo desde «Productos inactivos».
            </p>
          ) : (
            <p>«{product.name}» volverá a aparecer en el catálogo.</p>
          )}
        </ConfirmDialog>
      )}
    </>
  );
}

function PresentationEditor({
  index,
  value: p,
  units,
  customUnits,
  errors,
  canRemove,
  productId,
  onChange,
  onRemove,
}: {
  index: number;
  value: PresentationDraft;
  units: UnitDefinition[];
  customUnits: UnitDefinition[];
  errors: Record<string, string>;
  canRemove: boolean;
  productId?: string;
  onChange: (changes: Partial<PresentationDraft>) => void;
  onRemove: () => void;
}) {
  const id = (field: string) => `pr-${index}-${field}`;
  const err = (field: string) => errors[`presentations.${index}.${field}`];
  const unit = getUnit(p.unitCode, customUnits);
  const fractional = unit?.dimension === 'mass' || unit?.dimension === 'volume';
  const existing = !!p.id;

  return (
    <fieldset className="presentation-card" aria-label={`Presentación ${index + 1}`}>
      <header>
        <span>Presentación {index + 1}</span>
        {canRemove && (
          <button type="button" className="button danger small" onClick={onRemove} aria-label={`Quitar presentación ${index + 1}`}>
            Quitar
          </button>
        )}
      </header>
      {SIZES[p.unitCode] && (
        <div className="field">
          <span className="label">Tamaño</span>
          <div className="chips" role="group" aria-label={`Tamaño de la presentación ${index + 1}`}>
            {SIZES[p.unitCode]!.sizes.map((size) => {
              const selected = sizeFromName(p.unitCode, p.name) === size;
              return (
                <button
                  key={size}
                  type="button"
                  className="chip"
                  aria-pressed={selected}
                  onClick={() => onChange({ name: nameWithSize(p.unitCode, p.name, selected ? undefined : size) })}
                >
                  {size[0]!.toUpperCase() + size.slice(1)}
                </button>
              );
            })}
          </div>
          <span className="hint">Opcional. Para cada tamaño agrega otra caja o saco con su propio precio.</span>
        </div>
      )}
      <Field id={id('name')} label="Nombre" hint='Ej.: "Kilo", "Caja x24", "Saco 50 kg".' error={err('name')}>
        <input id={id('name')} value={p.name} onChange={(e) => onChange({ name: e.target.value })} {...invalidProps(id('name'), err('name'))} />
      </Field>
      <div className="field-row">
        <Field id={id('quantity')} label="Cantidad" error={err('quantity')}>
          <input
            id={id('quantity')}
            inputMode="decimal"
            value={p.quantity}
            onChange={(e) => onChange({ quantity: e.target.value })}
            {...invalidProps(id('quantity'), err('quantity'))}
          />
        </Field>
        <Field id={id('unit')} label="Unidad" error={err('unitCode')}>
          <select
            id={id('unit')}
            value={p.unitCode}
            onChange={(e) => onChange({ unitCode: e.target.value })}
            {...invalidProps(id('unit'), err('unitCode'))}
          >
            {!units.some((u) => u.code === p.unitCode) && <option value={p.unitCode}>{unit?.name ?? p.unitCode}</option>}
            {units.map((u) => (
              <option key={u.code} value={u.code}>
                {u.name} ({u.symbol})
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="field-row">
        <Field id={id('sale')} label="Precio de venta (S/)" error={err('salePrice')}>
          <input
            id={id('sale')}
            inputMode="decimal"
            value={p.salePrice}
            readOnly={existing}
            onChange={(e) => onChange({ salePrice: e.target.value })}
            {...invalidProps(id('sale'), err('salePrice'))}
          />
        </Field>
        <Field id={id('purchase')} label="Precio de compra (S/)" hint="Opcional." error={err('purchasePrice')}>
          <input
            id={id('purchase')}
            inputMode="decimal"
            value={p.purchasePrice}
            readOnly={existing}
            onChange={(e) => onChange({ purchasePrice: e.target.value })}
            {...invalidProps(id('purchase'), err('purchasePrice'))}
          />
        </Field>
      </div>
      {existing && productId && (
        <p className="hint">
          Los precios guardados se cambian en{' '}
          <Link to={`/admin/precio/${productId}?presentacion=${p.id}`}>
            <TagIcon width={16} height={16} /> Cambiar precio
          </Link>
          , que guarda el historial.
        </p>
      )}
      <label className="check">
        <input type="radio" name="pricing-base" checked={p.isPricingBase} onChange={() => onChange({ isPricingBase: true })} />
        Usar como base para calcular otras cantidades
      </label>
      {fractional && (
        <label className="check">
          <input type="checkbox" checked={p.allowsFractions} onChange={(e) => onChange({ allowsFractions: e.target.checked })} />
          Se vende en fracciones (por gramos o mililitros)
        </label>
      )}
    </fieldset>
  );
}

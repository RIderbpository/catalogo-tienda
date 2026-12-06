/**
 * Productos desactivados: no aparecen en el catálogo pero conservan sus datos.
 * Se pueden reactivar o borrar para siempre (con doble confirmación).
 */
import { useState } from 'react';
import { EmptyState, Screen, ScreenHeader } from '../../ui/components';
import { EyeOffIcon } from '../../ui/icons';
import { ConfirmDialog } from '../../ui/Dialog';
import { Loading, ProductThumb } from '../catalog/components';
import { useProductsByStatus } from '../catalog/data';
import { getDB } from '../../db/database';
import { deleteProductPermanently, setProductStatus } from '../../db/repositories/products';
import type { Product } from '../../db/types';
import { errorMessage } from './Field';

const CONFIRM_WORD = 'ELIMINAR';

export function InactiveProductsScreen() {
  const items = useProductsByStatus('inactive');
  const [toDelete, setToDelete] = useState<Product>();
  const [typed, setTyped] = useState('');
  const [message, setMessage] = useState<string>();

  async function reactivate(product: Product) {
    try {
      await setProductStatus(getDB(), product.id, 'active');
      setMessage(`«${product.name}» volvió al catálogo.`);
    } catch (e) {
      setMessage(errorMessage(e));
    }
  }

  async function remove() {
    if (!toDelete) return;
    try {
      await deleteProductPermanently(getDB(), toDelete.id);
      setMessage(`«${toDelete.name}» se borró para siempre.`);
    } catch (e) {
      setMessage(errorMessage(e));
    }
    setToDelete(undefined);
    setTyped('');
  }

  return (
    <>
      <ScreenHeader title="Productos inactivos" back />
      <Screen label="Productos inactivos">
        {message && (
          <p className="status-message" role="status">
            {message}
          </p>
        )}
        {items === undefined ? (
          <Loading />
        ) : items.length === 0 ? (
          <EmptyState icon={<EyeOffIcon />} title="No hay productos desactivados">
            Cuando desactives un producto aparecerá aquí.
          </EmptyState>
        ) : (
          <ul className="product-list" aria-label="Productos desactivados">
            {items.map(({ product, category }) => (
              <li key={product.id} className="admin-item">
                <div className="admin-item-head">
                  <ProductThumb photoId={product.photoId} fallback={category?.icon} />
                  <strong>{product.name}</strong>
                </div>
                <div className="row-actions">
                  <button type="button" className="button small" onClick={() => void reactivate(product)}>
                    Reactivar
                  </button>
                  <button type="button" className="button danger small" onClick={() => setToDelete(product)}>
                    Borrar para siempre
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Screen>

      {toDelete && (
        <ConfirmDialog
          title="¿Borrar para siempre?"
          confirmLabel="Borrar"
          danger
          confirmDisabled={typed.trim().toUpperCase() !== CONFIRM_WORD}
          onCancel={() => {
            setToDelete(undefined);
            setTyped('');
          }}
          onConfirm={() => void remove()}
        >
          <p>
            Se borrarán «{toDelete.name}», sus presentaciones, su foto y <strong>todo su historial de precios</strong>. No se
            puede deshacer.
          </p>
          <div className="field">
            <label htmlFor="confirm-word">Escribe {CONFIRM_WORD} para confirmar</label>
            <input id="confirm-word" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="characters" />
          </div>
        </ConfirmDialog>
      )}
    </>
  );
}

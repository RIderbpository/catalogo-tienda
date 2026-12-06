/**
 * Lista de productos para administrar. Sirve para dos cosas:
 * - modo "editar": tocar un producto abre su formulario;
 * - modo "precio": tocar un producto abre el cambio de precio.
 */
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { EmptyState, Screen, ScreenHeader } from '../../ui/components';
import { BoxIcon, PlusIcon, SearchIcon } from '../../ui/icons';
import { Loading, ProductThumb } from '../catalog/components';
import { useProductsByStatus } from '../catalog/data';
import { normalizeText } from '../../domain/text';
import { priceLabel } from '../../domain/pricing';

export function AdminProductsScreen({ mode }: { mode: 'edit' | 'price' }) {
  const items = useProductsByStatus('active');
  const [query, setQuery] = useState('');
  const title = mode === 'edit' ? 'Productos' : 'Cambiar precios';

  const filtered = useMemo(() => {
    const q = normalizeText(query);
    if (!items || !q) return items;
    return items.filter(({ product }) =>
      normalizeText([product.name, product.brand, product.code, ...product.synonyms].filter(Boolean).join(' ')).includes(q),
    );
  }, [items, query]);

  return (
    <>
      <ScreenHeader title={title} back />
      <Screen label={title}>
        {mode === 'edit' && (
          <Link to="/admin/producto/nuevo" className="button">
            <PlusIcon /> Nuevo producto
          </Link>
        )}
        <label className="search-field">
          <SearchIcon />
          <input
            type="search"
            placeholder="Filtrar por nombre, marca o código"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Filtrar productos"
          />
        </label>

        {filtered === undefined ? (
          <Loading />
        ) : filtered.length === 0 ? (
          <EmptyState icon={<BoxIcon />} title={query ? 'Sin coincidencias' : 'Todavía no hay productos'}>
            {query ? 'Prueba con otra palabra.' : 'Registra el primero con «Nuevo producto».'}
          </EmptyState>
        ) : (
          <ul className="product-list" aria-label="Productos">
            {filtered.map(({ product, base, category }) => {
              const label = base ? priceLabel(base) : undefined;
              return (
                <li key={product.id}>
                  <Link
                    to={mode === 'edit' ? `/admin/producto/${product.id}` : `/admin/precio/${product.id}`}
                    className="product-row"
                  >
                    <ProductThumb photoId={product.photoId} fallback={category?.icon} />
                    <div className="product-row-text">
                      <span className="product-row-name">{product.name}</span>
                      <span className="product-row-sub">{[product.brand, category?.name].filter(Boolean).join(' · ')}</span>
                    </div>
                    {label && (
                      <div className="product-row-price">
                        <span className="price">{label.price}</span>
                        <span className="per">{label.per}</span>
                      </div>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Screen>
    </>
  );
}

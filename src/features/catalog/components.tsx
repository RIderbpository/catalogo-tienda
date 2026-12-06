/** Piezas visuales del catálogo: miniatura, fila de producto y tarjeta de categoría. */
import { Link } from 'react-router';
import type { ProductSummary } from './data';
import { usePhotoUrl } from './data';
import { priceLabel } from '../../domain/pricing';
import type { Category } from '../../db/types';

/** Foto del producto o, si no tiene, el icono de su categoría. */
export function ProductThumb({ photoId, fallback, size = 'sm' }: { photoId?: string; fallback?: string; size?: 'sm' | 'lg' }) {
  const url = usePhotoUrl(photoId);
  return (
    <div className={`product-thumb ${size}${url ? '' : ' no-photo'}`} aria-hidden="true">
      {url ? <img src={url} alt="" /> : <span>{fallback ?? '📦'}</span>}
    </div>
  );
}

export function ProductRow({ item }: { item: ProductSummary }) {
  const { product, base, category } = item;
  const label = base ? priceLabel(base) : undefined;
  const subtitle = [product.brand, category?.name].filter(Boolean).join(' · ');
  return (
    <Link to={`/producto/${product.id}`} className="product-row">
      <ProductThumb photoId={product.photoId} fallback={category?.icon} />
      <div className="product-row-text">
        <span className="product-row-name">{product.name}</span>
        {subtitle && <span className="product-row-sub">{subtitle}</span>}
      </div>
      {label && (
        <div className="product-row-price">
          <span className="price">{label.price}</span>
          <span className="per">{label.per}</span>
        </div>
      )}
    </Link>
  );
}

export function ProductList({ items, label }: { items: ProductSummary[]; label: string }) {
  return (
    <ul className="product-list" aria-label={label}>
      {items.map((item) => (
        <li key={item.product.id}>
          <ProductRow item={item} />
        </li>
      ))}
    </ul>
  );
}

export function CategoryTile({ category, productCount }: { category: Category; productCount: number }) {
  return (
    <Link to={`/categoria/${category.id}`} className="category-tile">
      <span className="category-icon" aria-hidden="true">
        {category.icon ?? '📦'}
      </span>
      <span className="category-name">{category.name}</span>
      <span className="category-count">
        {productCount === 1 ? '1 producto' : `${productCount} productos`}
      </span>
    </Link>
  );
}

/** Mensaje mientras la base de datos responde (normalmente un instante). */
export function Loading() {
  return (
    <p className="loading" role="status">
      Cargando…
    </p>
  );
}

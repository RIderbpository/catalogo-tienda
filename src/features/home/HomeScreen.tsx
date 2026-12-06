import { Link } from 'react-router';
import { EmptyState, Screen, SearchLauncher, Section, Tile } from '../../ui/components';
import { CalculatorIcon, CatalogIcon, ClockIcon, LockIcon, PlusIcon, StarIcon, TagIcon } from '../../ui/icons';
import { DEFAULT_STORE_NAME } from '../../app/appInfo';
import { formatDate } from '../../app/format';
import { formatMoney, toDecimal } from '../../domain/pricing';
import { ProductList, ProductThumb } from '../catalog/components';
import { usePhotoUrl, useRecentPriceChanges, useRecentlyAdded, useRecentlyViewed, useSettings } from '../catalog/data';

/** Pantalla de inicio: buscador destacado, accesos directos y actividad reciente. */
export function HomeScreen() {
  const viewed = useRecentlyViewed();
  const added = useRecentlyAdded();
  const changes = useRecentPriceChanges();
  const settings = useSettings();
  const logoUrl = usePhotoUrl(settings?.logoPhotoId);

  return (
    <Screen label="Inicio">
      <div className="store-hero" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <img src={logoUrl ?? `${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" />
        <div>
          <h1>{settings?.storeName ?? DEFAULT_STORE_NAME}</h1>
          <p>Catálogo y precios de la tienda</p>
        </div>
      </div>

      <SearchLauncher />

      <div className="tile-grid">
        <Tile to="/catalogo/categorias" icon={<CatalogIcon />} label="Categorías" primary />
        <Tile to="/calculadora" icon={<CalculatorIcon />} label="Calcular precio" />
        <Tile to="/favoritos" icon={<StarIcon />} label="Favoritos" />
        <Tile to="/admin" icon={<LockIcon />} label="Administrar" />
      </div>

      <Section title="Consultados recientemente">
        {viewed?.length ? (
          <ProductList items={viewed} label="Consultados recientemente" />
        ) : (
          <EmptyState icon={<ClockIcon />} title="Aún no has consultado productos" />
        )}
      </Section>

      <Section title="Últimos agregados">
        {added?.length ? (
          <ProductList items={added} label="Últimos agregados" />
        ) : (
          <EmptyState icon={<PlusIcon />} title="Todavía no hay productos registrados" />
        )}
      </Section>

      <Section title="Últimos precios actualizados">
        {changes?.length ? (
          <ul className="product-list" aria-label="Últimos precios actualizados">
            {changes.map(({ change, product, presentation }) => (
              <li key={change.id}>
                <Link to={`/producto/${product.id}`} className="product-row">
                  <ProductThumb photoId={product.photoId} />
                  <div className="product-row-text">
                    <span className="product-row-name">{product.name}</span>
                    <span className="price-change">
                      {presentation?.name ? `${presentation.name}: ` : ''}
                      {change.oldPrice ? `${formatMoney(toDecimal(change.oldPrice))} → ` : ''}
                      {formatMoney(toDecimal(change.newPrice))} · {formatDate(change.changedAt)}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={<TagIcon />} title="Todavía no hay cambios de precio" />
        )}
      </Section>
    </Screen>
  );
}

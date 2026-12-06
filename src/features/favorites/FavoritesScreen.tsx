import { Link } from 'react-router';
import { EmptyState, Screen, ScreenHeader, Section } from '../../ui/components';
import { ChartIcon, StarIcon } from '../../ui/icons';
import { Loading, ProductList, ProductThumb } from '../catalog/components';
import { useFavorites, useMostViewed } from '../catalog/data';

/** Favoritos y productos más consultados. */
export function FavoritesScreen() {
  const favorites = useFavorites();
  const mostViewed = useMostViewed();
  return (
    <>
      <ScreenHeader title="Favoritos" />
      <Screen label="Favoritos">
        <Section title="Mis favoritos">
          {favorites === undefined ? (
            <Loading />
          ) : favorites.length === 0 ? (
            <EmptyState icon={<StarIcon />} title="Aún no tienes favoritos">
              Toca «Agregar a favoritos» en la ficha de un producto para tenerlo aquí a mano.
            </EmptyState>
          ) : (
            <ProductList items={favorites} label="Mis favoritos" />
          )}
        </Section>
        <Section title="Más consultados">
          {mostViewed === undefined ? (
            <Loading />
          ) : mostViewed.length === 0 ? (
            <EmptyState icon={<ChartIcon />} title="Aún no hay consultas" />
          ) : (
            <ol className="product-list" aria-label="Más consultados">
              {mostViewed.map(({ summary, count }) => (
                <li key={summary.product.id}>
                  <Link to={`/producto/${summary.product.id}`} className="product-row">
                    <ProductThumb photoId={summary.product.photoId} fallback={summary.category?.icon} />
                    <div className="product-row-text">
                      <span className="product-row-name">{summary.product.name}</span>
                      <span className="product-row-sub">{count === 1 ? '1 consulta' : `${count} consultas`}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </Section>
      </Screen>
    </>
  );
}

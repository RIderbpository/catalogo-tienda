import { EmptyState, Screen, ScreenHeader } from '../../ui/components';
import { CategoryTile, Loading } from '../catalog/components';
import { useCategoriesWithCounts } from '../catalog/data';

/** Cuadrícula de categorías con su icono y cantidad de productos. */
export function CategoriesScreen() {
  const categories = useCategoriesWithCounts();
  return (
    <>
      <ScreenHeader title="Categorías" back />
      <Screen label="Categorías">
        {categories === undefined ? (
          <Loading />
        ) : categories.length === 0 ? (
          <EmptyState title="No hay categorías">Se crean desde Administrar.</EmptyState>
        ) : (
          <div className="category-grid">
            {categories.map(({ category, productCount }) => (
              <CategoryTile key={category.id} category={category} productCount={productCount} />
            ))}
          </div>
        )}
      </Screen>
    </>
  );
}

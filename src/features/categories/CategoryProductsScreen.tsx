import { useState } from 'react';
import { useParams } from 'react-router';
import { EmptyState, Screen, ScreenHeader } from '../../ui/components';
import { BoxIcon } from '../../ui/icons';
import { Loading, ProductList } from '../catalog/components';
import { useActiveProducts, useCategory } from '../catalog/data';

/** Productos de una categoría, con filtro por subcategoría. */
export function CategoryProductsScreen() {
  const { categoryId } = useParams();
  const data = useCategory(categoryId);
  const [subcategoryId, setSubcategoryId] = useState<string>();
  const products = useActiveProducts({ categoryId, subcategoryId });

  if (data === null) {
    return (
      <>
        <ScreenHeader title="Categoría" back />
        <Screen label="Categoría no encontrada">
          <EmptyState title="Esta categoría no existe" />
        </Screen>
      </>
    );
  }

  const title = data ? `${data.category.icon ?? ''} ${data.category.name}`.trim() : 'Categoría';
  return (
    <>
      <ScreenHeader title={title} back />
      <Screen label="Productos de la categoría">
        {data && data.subcategories.length > 0 && (
          <div className="chips" role="group" aria-label="Subcategorías">
            <button type="button" className="chip" aria-pressed={!subcategoryId} onClick={() => setSubcategoryId(undefined)}>
              Todas
            </button>
            {data.subcategories.map((sub) => (
              <button
                key={sub.id}
                type="button"
                className="chip"
                aria-pressed={subcategoryId === sub.id}
                onClick={() => setSubcategoryId(sub.id)}
              >
                {sub.name}
              </button>
            ))}
          </div>
        )}
        {products === undefined ? (
          <Loading />
        ) : products.length === 0 ? (
          <EmptyState icon={<BoxIcon />} title="No hay productos en esta categoría" />
        ) : (
          <ProductList items={products} label="Productos" />
        )}
      </Screen>
    </>
  );
}

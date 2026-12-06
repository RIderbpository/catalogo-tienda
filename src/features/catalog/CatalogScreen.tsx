import { EmptyState, Screen, ScreenHeader, SearchLauncher, Section, Tile } from '../../ui/components';
import { BoxIcon, CatalogIcon } from '../../ui/icons';
import { Loading, ProductList } from './components';
import { useActiveProducts } from './data';

/** Catálogo: entrada a categorías y lista completa de productos activos. */
export function CatalogScreen() {
  const products = useActiveProducts();
  return (
    <>
      <ScreenHeader title="Catálogo" />
      <Screen label="Catálogo">
        <SearchLauncher />
        <div className="tile-grid">
          <Tile to="/catalogo/categorias" icon={<CatalogIcon />} label="Ver por categorías" primary />
        </div>
        <Section title={products?.length ? `Todos los productos (${products.length})` : 'Todos los productos'}>
          {products === undefined ? (
            <Loading />
          ) : products.length === 0 ? (
            <EmptyState icon={<BoxIcon />} title="Todavía no hay productos registrados">
              Para probar, carga productos de ejemplo en Administrar › Configuración.
            </EmptyState>
          ) : (
            <ProductList items={products} label="Todos los productos" />
          )}
        </Section>
      </Screen>
    </>
  );
}

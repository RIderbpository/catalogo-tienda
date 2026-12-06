import { EmptyState, Screen, ScreenHeader, SearchLauncher, Section, StageNotice, Tile } from '../../ui/components';
import { BoxIcon, CatalogIcon } from '../../ui/icons';

/** Catálogo: entrada a categorías y lista completa de productos. */
export function CatalogScreen() {
  return (
    <>
      <ScreenHeader title="Catálogo" />
      <Screen label="Catálogo">
        <SearchLauncher />
        <div className="tile-grid">
          <Tile to="/catalogo/categorias" icon={<CatalogIcon />} label="Ver por categorías" primary />
        </div>
        <Section title="Todos los productos">
          <EmptyState icon={<BoxIcon />} title="Todavía no hay productos registrados">
            Se podrán registrar desde Administrar.
          </EmptyState>
          <StageNotice stage={4}>La lista con fotos, nombre y precio se completa en esta etapa.</StageNotice>
        </Section>
      </Screen>
    </>
  );
}

import { EmptyState, Screen, SearchLauncher, Section, StageNotice, Tile } from '../../ui/components';
import { CalculatorIcon, CatalogIcon, ClockIcon, LockIcon, StarIcon, TagIcon } from '../../ui/icons';
import { DEFAULT_STORE_NAME } from '../../app/appInfo';
import { CURRENT_STAGE, STAGES } from '../../app/stages';

/** Pantalla de inicio: buscador destacado, accesos directos y actividad reciente. */
export function HomeScreen() {
  return (
    <Screen label="Inicio">
      <div className="store-hero" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <img src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" />
        <div>
          <h1>{DEFAULT_STORE_NAME}</h1>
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

      <StageNotice stage={4}>
        Versión de prueba (Etapa {CURRENT_STAGE}: {STAGES[CURRENT_STAGE]}). Aquí aparecerán los productos
        consultados, los favoritos, los últimos agregados y los últimos precios cambiados.
      </StageNotice>

      <Section title="Consultados recientemente">
        <EmptyState icon={<ClockIcon />} title="Todavía no hay productos registrados" />
      </Section>
      <Section title="Últimos precios actualizados">
        <EmptyState icon={<TagIcon />} title="Todavía no hay cambios de precio" />
      </Section>
    </Screen>
  );
}

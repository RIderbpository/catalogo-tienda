import { EmptyState, Screen, ScreenHeader } from '../../ui/components';
import { BoxIcon } from '../../ui/icons';

/** Ficha del producto: foto, datos, presentaciones y precios equivalentes (Etapas 4 y 6). */
export function ProductDetailScreen() {
  return (
    <>
      <ScreenHeader title="Producto" back />
      <Screen label="Ficha del producto">
        <EmptyState icon={<BoxIcon />} title="Producto no encontrado">
          Este producto no está registrado.
        </EmptyState>
      </Screen>
    </>
  );
}

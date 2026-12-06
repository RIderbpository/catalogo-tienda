import { Screen, ScreenHeader, StageNotice } from '../../ui/components';

/** Cuadrícula de categorías con su icono y cantidad de productos. */
export function CategoriesScreen() {
  return (
    <>
      <ScreenHeader title="Categorías" back />
      <Screen label="Categorías">
        <StageNotice stage={4}>
          Las 20 categorías de ejemplo (Abarrotes, Arroz, Azúcar, Aceites…) ya quedan guardadas en el iPhone al abrir la
          app. En la Etapa 4 se muestran aquí con su icono.
        </StageNotice>
      </Screen>
    </>
  );
}

import { Screen, ScreenHeader, StageNotice } from '../../ui/components';

/** Configuración: nombre y logo de la tienda, moneda, redondeo, PIN. */
export function SettingsScreen() {
  return (
    <>
      <ScreenHeader title="Configuración" back />
      <Screen label="Configuración">
        <StageNotice stage={9}>
          Nombre y logotipo de la tienda, moneda (S/), criterio de redondeo, cambio de PIN y preferencias de
          visualización.
        </StageNotice>
      </Screen>
    </>
  );
}

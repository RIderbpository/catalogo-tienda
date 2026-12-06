import { Screen, ScreenHeader, StageNotice } from '../../ui/components';

/** Calculadora de precios por cantidad. */
export function CalculatorScreen() {
  return (
    <>
      <ScreenHeader title="Calculadora" />
      <Screen label="Calculadora">
        <StageNotice stage={6}>
          Eliges un producto, escribes la cantidad (por ejemplo 350 g) y ves el precio al instante, calculado con
          decimales exactos.
        </StageNotice>
      </Screen>
    </>
  );
}

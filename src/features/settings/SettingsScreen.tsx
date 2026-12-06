import { useState } from 'react';
import { Screen, ScreenHeader, Section, StageNotice } from '../../ui/components';
import { getDB } from '../../db/database';
import { loadExampleProducts, removeExampleProducts } from '../../db/seed';

/** Configuración: por ahora, solo los datos de prueba. El resto llega en la Etapa 9. */
export function SettingsScreen() {
  const [message, setMessage] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<string>) {
    setBusy(true);
    try {
      setMessage(await action());
    } catch (error) {
      setMessage(`No se pudo completar: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setBusy(false);
    }
  }

  const load = () =>
    run(async () => {
      const n = await loadExampleProducts(getDB());
      return n > 0 ? `Se cargaron ${n} productos de ejemplo.` : 'Los productos de ejemplo ya estaban cargados.';
    });

  const remove = () => {
    if (!window.confirm('¿Borrar todos los productos de ejemplo? Tus productos reales no se tocan.')) return;
    void run(async () => {
      const n = await removeExampleProducts(getDB());
      return n > 0 ? `Se borraron ${n} productos de ejemplo.` : 'No había productos de ejemplo.';
    });
  };

  return (
    <>
      <ScreenHeader title="Configuración" back />
      <Screen label="Configuración">
        <Section title="Datos de prueba">
          <p>
            Carga 10 productos <strong>ficticios</strong> (arroz, azúcar, aceite, huevos…) para probar la app. Sus nombres
            terminan en «(EJEMPLO)» y sus precios no son reales.
          </p>
          <button type="button" className="button" disabled={busy} onClick={load}>
            Cargar productos de ejemplo
          </button>
          <button type="button" className="button danger" disabled={busy} onClick={remove}>
            Borrar productos de ejemplo
          </button>
          {message && (
            <p className="status-message" role="status">
              {message}
            </p>
          )}
        </Section>

        <StageNotice stage={9}>
          Nombre y logotipo de la tienda, criterio de redondeo, tiempo de bloqueo y preferencias de visualización.
        </StageNotice>
      </Screen>
    </>
  );
}

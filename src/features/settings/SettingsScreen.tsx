/**
 * Configuración de la app: datos de la tienda, cálculo de precios, seguridad, apariencia
 * y datos de prueba. Cada opción se guarda al elegirla.
 */
import { useState, type FormEvent } from 'react';
import { Screen, ScreenHeader, Section } from '../../ui/components';
import { ConfirmDialog } from '../../ui/Dialog';
import { getDB } from '../../db/database';
import { loadExampleProducts, removeExampleProducts } from '../../db/seed';
import { updateSettings } from '../../db/repositories/settings';
import { deletePhoto, savePhoto } from '../../db/repositories/photos';
import { compressPhoto } from '../../services/photos';
import { useSettings, usePhotoUrl } from '../catalog/data';
import { Loading } from '../catalog/components';
import { Field, errorMessage } from '../admin/Field';
import { ROUNDING_LABEL, type RoundingMode } from '../../domain/pricing';
import type { Settings } from '../../db/types';

const LOCK_OPTIONS = [1, 3, 5, 10, 15, 30];
const DECIMAL_OPTIONS = [2, 3, 4];
const THEMES: { value: NonNullable<Settings['theme']>; label: string }[] = [
  { value: 'auto', label: 'Automático' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
];

export function SettingsScreen() {
  const settings = useSettings();
  if (!settings) {
    return (
      <>
        <ScreenHeader title="Configuración" back />
        <Screen label="Configuración">
          <Loading />
        </Screen>
      </>
    );
  }
  return <SettingsForm settings={settings} />;
}

function SettingsForm({ settings }: { settings: Settings }) {
  const [message, setMessage] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [storeName, setStoreName] = useState(settings.storeName);
  const [nameError, setNameError] = useState<string>();
  const [confirmRemove, setConfirmRemove] = useState(false);
  const logoUrl = usePhotoUrl(settings.logoPhotoId);

  async function run(action: () => Promise<string>) {
    setBusy(true);
    try {
      setMessage(await action());
    } catch (error) {
      setMessage(`No se pudo completar: ${errorMessage(error)}`);
    } finally {
      setBusy(false);
    }
  }

  const save = (changes: Partial<Omit<Settings, 'key'>>, text = 'Guardado.') =>
    run(async () => {
      await updateSettings(getDB(), changes);
      return text;
    });

  function saveName(event: FormEvent) {
    event.preventDefault();
    const name = storeName.trim().replace(/\s+/g, ' ');
    if (!name) return setNameError('Escribe el nombre de la tienda.');
    setNameError(undefined);
    setStoreName(name);
    void save({ storeName: name }, `Nombre guardado: «${name}».`);
  }

  async function pickLogo(file: File | undefined) {
    if (!file) return;
    await run(async () => {
      const db = getDB();
      const id = await savePhoto(db, await compressPhoto(file));
      const previous = settings.logoPhotoId;
      await updateSettings(db, { logoPhotoId: id });
      await deletePhoto(db, previous);
      return 'Logotipo guardado.';
    });
  }

  const removeLogo = () =>
    run(async () => {
      const db = getDB();
      const previous = settings.logoPhotoId;
      await updateSettings(db, { logoPhotoId: undefined });
      await deletePhoto(db, previous);
      return 'Logotipo quitado.';
    });

  const loadExamples = () =>
    run(async () => {
      const n = await loadExampleProducts(getDB());
      return n > 0 ? `Se cargaron ${n} productos de ejemplo.` : 'Los productos de ejemplo ya estaban cargados.';
    });

  const removeExamples = () => {
    setConfirmRemove(false);
    void run(async () => {
      const n = await removeExampleProducts(getDB());
      return n > 0 ? `Se borraron ${n} productos de ejemplo.` : 'No había productos de ejemplo.';
    });
  };

  return (
    <>
      <ScreenHeader title="Configuración" back />
      <Screen label="Configuración">
        {message && (
          <p className="status-message" role="status">
            {message}
          </p>
        )}

        <Section title="Tienda">
          <form className="form" onSubmit={saveName}>
            <Field id="st-name" label="Nombre de la tienda" hint="Se muestra en Inicio." error={nameError}>
              <input id="st-name" value={storeName} onChange={(e) => setStoreName(e.target.value)} maxLength={40} autoComplete="off" />
            </Field>
            <button type="submit" className="button secondary" disabled={busy || storeName.trim() === settings.storeName}>
              Guardar nombre
            </button>
          </form>
          <div className="photo-field">
            <img
              src={logoUrl ?? `${import.meta.env.BASE_URL}icons/icon-192.png`}
              alt={logoUrl ? 'Logotipo de la tienda' : 'Logotipo predeterminado'}
              className="photo-preview"
            />
            <div className="photo-actions">
              <label className="button secondary small file-button">
                {logoUrl ? 'Cambiar logotipo' : 'Elegir logotipo'}
                <input
                  type="file"
                  accept="image/*"
                  aria-label="Elegir logotipo"
                  onChange={(e) => {
                    void pickLogo(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
              {logoUrl && (
                <button type="button" className="button danger small" onClick={() => void removeLogo()} disabled={busy}>
                  Quitar
                </button>
              )}
            </div>
          </div>
        </Section>

        <Section title="Redondeo del precio a cobrar">
          <div className="form" role="radiogroup" aria-label="Redondeo">
            {(Object.keys(ROUNDING_LABEL) as RoundingMode[]).map((mode) => (
              <label key={mode} className="check">
                <input
                  type="radio"
                  name="rounding"
                  checked={settings.rounding === mode}
                  onChange={() => void save({ rounding: mode }, 'Redondeo guardado. La calculadora ya lo usa.')}
                />
                {ROUNDING_LABEL[mode]}
              </label>
            ))}
          </div>
          <p className="hint">El redondeo se aplica solo al total a cobrar; la app muestra también el valor exacto.</p>
        </Section>

        <Section title="Precio por gramo o mililitro">
          <Field id="st-decimals" label="Decimales a mostrar">
            <select
              id="st-decimals"
              value={settings.unitPriceDecimals}
              onChange={(e) => void save({ unitPriceDecimals: Number(e.target.value) })}
            >
              {DECIMAL_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n} decimales (S/ {(0.012345).toFixed(n)})
                </option>
              ))}
            </select>
          </Field>
        </Section>

        <Section title="Seguridad">
          <Field id="st-lock" label="Cerrar Administrar tras" hint="Minutos sin uso. Se aplica la próxima vez que escribas el PIN.">
            <select
              id="st-lock"
              value={settings.adminLockMinutes}
              onChange={(e) => void save({ adminLockMinutes: Number(e.target.value) })}
            >
              {LOCK_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n === 1 ? '1 minuto' : `${n} minutos`}
                </option>
              ))}
            </select>
          </Field>
        </Section>

        <Section title="Apariencia">
          <div className="chips" role="group" aria-label="Apariencia">
            {THEMES.map((t) => (
              <button
                key={t.value}
                type="button"
                className="chip"
                aria-pressed={(settings.theme ?? 'auto') === t.value}
                onClick={() => void save({ theme: t.value })}
              >
                {t.label}
              </button>
            ))}
          </div>
          <p className="hint">Automático sigue el modo claro u oscuro del iPhone.</p>
        </Section>

        <Section title="Datos de prueba">
          <p>
            Carga 10 productos <strong>ficticios</strong> (arroz, azúcar, aceite, huevos…) para probar la app. Sus nombres
            terminan en «(EJEMPLO)» y sus precios no son reales.
          </p>
          <button type="button" className="button" disabled={busy} onClick={() => void loadExamples()}>
            Cargar productos de ejemplo
          </button>
          <button type="button" className="button danger" disabled={busy} onClick={() => setConfirmRemove(true)}>
            Borrar productos de ejemplo
          </button>
        </Section>
      </Screen>

      {confirmRemove && (
        <ConfirmDialog
          title="¿Borrar los productos de ejemplo?"
          confirmLabel="Borrar"
          danger
          onCancel={() => setConfirmRemove(false)}
          onConfirm={removeExamples}
        >
          <p>Se borran solo los productos que terminan en «(EJEMPLO)», con su historial. Tus productos reales no se tocan.</p>
        </ConfirmDialog>
      )}
    </>
  );
}

/**
 * Puerta del panel de administración. Todas las pantallas de /admin pasan por aquí:
 * - Si todavía no hay PIN, pide crearlo (dos veces, para evitar errores de tipeo).
 * - Si hay PIN y el panel está cerrado, lo pide.
 * - Con el panel abierto, cada toque extiende el tiempo antes del bloqueo automático.
 */
import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Screen, ScreenHeader } from '../../ui/components';
import { LockIcon } from '../../ui/icons';
import { PinPad } from '../../ui/PinPad';
import { getDB } from '../../db/database';
import { checkPin, setPin } from '../../db/repositories/pin';
import { getSettings } from '../../db/repositories/settings';
import { adminSession, useAdminUnlocked } from '../../services/adminSession';
import { Loading } from '../catalog/components';

export function AdminGate() {
  const unlocked = useAdminUnlocked();
  const settings = useLiveQuery(() => getSettings(getDB()));
  const location = useLocation();

  useEffect(() => {
    if (unlocked) adminSession.touch();
  }, [unlocked, location.pathname]);

  if (unlocked) {
    return (
      <div onPointerDown={() => adminSession.touch()} onKeyDown={() => adminSession.touch()} className="admin-area">
        <Outlet />
      </div>
    );
  }

  return (
    <>
      <ScreenHeader title="Administrar" />
      <Screen label="Acceso de administración">
        {settings === undefined ? (
          <Loading />
        ) : settings.pin ? (
          <EnterPin lockMinutes={settings.adminLockMinutes} />
        ) : (
          <CreatePin lockMinutes={settings.adminLockMinutes} />
        )}
      </Screen>
    </>
  );
}

function EnterPin({ lockMinutes }: { lockMinutes: number }) {
  const [pin, setPinValue] = useState('');
  const [error, setError] = useState<string>();
  const [checking, setChecking] = useState(false);
  const [blockedMs, setBlockedMs] = useState(adminSession.blockedFor());

  // Cuenta regresiva mientras está bloqueado por intentos fallidos.
  useEffect(() => {
    if (blockedMs <= 0) return;
    const timer = setInterval(() => setBlockedMs(adminSession.blockedFor()), 1000);
    return () => clearInterval(timer);
  }, [blockedMs]);

  async function submit() {
    if (adminSession.blockedFor() > 0) return;
    setChecking(true);
    try {
      if (await checkPin(getDB(), pin)) {
        adminSession.unlock(lockMinutes);
        return;
      }
      const wait = adminSession.registerFailure();
      setPinValue('');
      if (wait > 0) {
        setBlockedMs(wait);
        setError(undefined);
      } else {
        const left = adminSession.attemptsLeft();
        setError(`PIN incorrecto. Te quedan ${left} ${left === 1 ? 'intento' : 'intentos'} antes de una espera de 30 segundos.`);
      }
    } finally {
      setChecking(false);
    }
  }

  const blocked = blockedMs > 0;
  return (
    <div className="pin-screen">
      <LockIcon />
      <h2>Escribe tu PIN</h2>
      <p>El panel se cierra solo tras {lockMinutes} minutos sin uso.</p>
      <PinPad value={pin} onChange={setPinValue} onSubmit={submit} disabled={checking || blocked} />
      {blocked && (
        <p className="error-text" role="alert">
          Demasiados intentos. Espera {Math.ceil(blockedMs / 1000)} segundos.
        </p>
      )}
      {error && !blocked && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
      {checking && <p role="status">Comprobando…</p>}
    </div>
  );
}

function CreatePin({ lockMinutes }: { lockMinutes: number }) {
  const [first, setFirst] = useState<string>();
  const [pin, setPinValue] = useState('');
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (first === undefined) {
      setFirst(pin);
      setPinValue('');
      setError(undefined);
      return;
    }
    if (pin !== first) {
      setFirst(undefined);
      setPinValue('');
      setError('Los dos PIN no coinciden. Vuelve a empezar.');
      return;
    }
    setSaving(true);
    try {
      await setPin(getDB(), pin);
      adminSession.unlock(lockMinutes);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar el PIN.');
      setSaving(false);
    }
  }

  return (
    <div className="pin-screen">
      <LockIcon />
      <h2>{first === undefined ? 'Crea un PIN de administración' : 'Repite el PIN'}</h2>
      {first === undefined ? (
        <p>
          De 4 a 6 números. Protege los cambios de productos y precios. <strong>Anótalo en un lugar seguro:</strong> si lo
          olvidas no se puede recuperar.
        </p>
      ) : (
        <p>Escríbelo otra vez para confirmar.</p>
      )}
      <PinPad
        value={pin}
        onChange={setPinValue}
        onSubmit={submit}
        disabled={saving}
        submitLabel={first === undefined ? 'Seguir' : 'Guardar'}
      />
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
      {saving && <p role="status">Guardando…</p>}
    </div>
  );
}

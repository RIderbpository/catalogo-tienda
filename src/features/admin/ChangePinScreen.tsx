/** Cambio del PIN de administración: pide el actual y el nuevo dos veces. */
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Screen, ScreenHeader } from '../../ui/components';
import { LockIcon } from '../../ui/icons';
import { PinPad } from '../../ui/PinPad';
import { getDB } from '../../db/database';
import { changePin, checkPin } from '../../db/repositories/pin';
import { adminSession } from '../../services/adminSession';

type Step = 'current' | 'new' | 'repeat';

const TITLES: Record<Step, string> = {
  current: 'Escribe tu PIN actual',
  new: 'Escribe el PIN nuevo (4 a 6 números)',
  repeat: 'Repite el PIN nuevo',
};

export function ChangePinScreen() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('current');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [value, setValue] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit() {
    setError(undefined);
    if (step === 'current') {
      setBusy(true);
      const ok = await checkPin(getDB(), value);
      setBusy(false);
      if (!ok) {
        adminSession.registerFailure();
        setError('El PIN actual no es correcto.');
        setValue('');
        return;
      }
      setCurrent(value);
      setStep('new');
    } else if (step === 'new') {
      setNext(value);
      setStep('repeat');
    } else {
      if (value !== next) {
        setError('Los PIN nuevos no coinciden. Escribe el nuevo otra vez.');
        setStep('new');
        setValue('');
        return;
      }
      setBusy(true);
      try {
        await changePin(getDB(), current, value);
        setDone(true);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(false);
      }
    }
    setValue('');
  }

  return (
    <>
      <ScreenHeader title="Cambiar PIN" back />
      <Screen label="Cambiar PIN">
        <div className="pin-screen">
          <LockIcon />
          {done ? (
            <>
              <h2>PIN cambiado</h2>
              <p>Desde ahora usa el PIN nuevo para entrar a Administrar.</p>
              <button type="button" className="button" onClick={() => navigate('/admin', { replace: true })}>
                Volver a Administrar
              </button>
            </>
          ) : (
            <>
              <h2>{TITLES[step]}</h2>
              <PinPad value={value} onChange={setValue} onSubmit={() => void submit()} disabled={busy} submitLabel={step === 'repeat' ? 'Guardar' : 'Seguir'} />
              {error && (
                <p className="error-text" role="alert">
                  {error}
                </p>
              )}
            </>
          )}
        </div>
      </Screen>
    </>
  );
}

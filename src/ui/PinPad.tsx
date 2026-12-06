/**
 * Teclado numérico grande para escribir el PIN. Muestra puntos en lugar de los números.
 * También acepta el teclado físico (útil en computadora).
 */
import { useEffect } from 'react';
import { PIN_MAX_LENGTH, PIN_MIN_LENGTH } from '../services/security';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function PinPad({
  value,
  onChange,
  onSubmit,
  disabled,
  submitLabel = 'Entrar',
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  submitLabel?: string;
}) {
  const press = (digit: string) => {
    if (!disabled && value.length < PIN_MAX_LENGTH) onChange(value + digit);
  };
  const erase = () => !disabled && onChange(value.slice(0, -1));
  const canSubmit = !disabled && value.length >= PIN_MIN_LENGTH;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') erase();
      else if (e.key === 'Enter' && canSubmit) onSubmit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="pin-pad">
      <div className="pin-dots" aria-label={`${value.length} números escritos`} role="status">
        {Array.from({ length: PIN_MAX_LENGTH }, (_, i) => (
          <span key={i} className={i < value.length ? 'filled' : ''} />
        ))}
      </div>
      <div className="pin-keys">
        {KEYS.map((k) => (
          <button key={k} type="button" className="pin-key" onClick={() => press(k)} disabled={disabled}>
            {k}
          </button>
        ))}
        <button type="button" className="pin-key fn" onClick={erase} disabled={disabled || !value} aria-label="Borrar">
          ⌫
        </button>
        <button type="button" className="pin-key" onClick={() => press('0')} disabled={disabled}>
          0
        </button>
        <button type="button" className="pin-key fn ok" onClick={onSubmit} disabled={!canSubmit}>
          {submitLabel}
        </button>
      </div>
    </div>
  );
}

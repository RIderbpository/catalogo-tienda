/**
 * Ventana de confirmación propia de la app (no la de Safari), para mostrar el detalle
 * de lo que se va a hacer antes de cambiar o borrar datos.
 */
import { useEffect, useId, useRef, type ReactNode } from 'react';

/**
 * Mientras la ventana está abierta:
 * - la pantalla de fondo queda inmóvil, para que Safari no la desplace al abrir el teclado
 *   (eso hacía que el cursor y las letras aparecieran fuera de la casilla en el iPhone);
 * - la ventana ocupa solo la zona visible sobre el teclado (visualViewport).
 */
function useDialogViewport() {
  useEffect(() => {
    const body = document.body;
    const scrollY = window.scrollY;
    const previous = body.getAttribute('style') ?? '';
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.overflow = 'hidden';

    const root = document.documentElement;
    const vv = window.visualViewport;
    const update = () => {
      if (!vv) return;
      root.style.setProperty('--vv-height', `${vv.height}px`);
      root.style.setProperty('--vv-top', `${vv.offsetTop}px`);
    };
    update();
    vv?.addEventListener('resize', update);
    vv?.addEventListener('scroll', update);

    return () => {
      vv?.removeEventListener('resize', update);
      vv?.removeEventListener('scroll', update);
      root.style.removeProperty('--vv-height');
      root.style.removeProperty('--vv-top');
      body.setAttribute('style', previous);
      window.scrollTo(0, scrollY);
    };
  }, []);
}

export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  cancelLabel = 'Cancelar',
  danger,
  busy,
  confirmDisabled,
  onConfirm,
  onCancel,
}: {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  confirmDisabled?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const titleId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  useDialogViewport();
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;

  // Solo al abrir: enfoca la ventana. (Antes se repetía en cada tecla y el cursor saltaba fuera de la casilla.)
  useEffect(() => {
    const dialog = cancelRef.current?.closest<HTMLElement>('[role="dialog"]');
    const firstField = dialog?.querySelector<HTMLElement>('input, select, textarea');
    if (!firstField) cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancelRef.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="dialog-backdrop">
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <h2 id={titleId}>{title}</h2>
        <div className="dialog-body">{children}</div>
        <div className="dialog-actions">
          <button ref={cancelRef} type="button" className="button secondary" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={danger ? 'button danger' : 'button'}
            onClick={onConfirm}
            disabled={busy || confirmDisabled}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

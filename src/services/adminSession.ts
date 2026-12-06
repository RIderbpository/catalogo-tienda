/**
 * Sesión de administración: después de escribir el PIN, el panel queda abierto hasta que pasan
 * los minutos configurados sin usarlo, o hasta cerrar la app. Se guarda solo en memoria.
 *
 * También limita los intentos: tras 5 PIN incorrectos seguidos hay que esperar 30 segundos.
 */
import { useSyncExternalStore } from 'react';

const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;

let unlockedUntil = 0;
let lockMinutes = 5;
let failedAttempts = 0;
let blockedUntil = 0;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());

export const adminSession = {
  isUnlocked(now = Date.now()): boolean {
    return now < unlockedUntil;
  },
  unlock(minutes: number, now = Date.now()) {
    lockMinutes = minutes;
    unlockedUntil = now + minutes * 60_000;
    failedAttempts = 0;
    blockedUntil = 0;
    emit();
  },
  /** Cada uso del panel extiende el tiempo antes del bloqueo. */
  touch(now = Date.now()) {
    if (now < unlockedUntil) unlockedUntil = now + lockMinutes * 60_000;
  },
  lock() {
    unlockedUntil = 0;
    emit();
  },
  /** Registra un PIN incorrecto. Devuelve los milisegundos de espera si se bloqueó. */
  registerFailure(now = Date.now()): number {
    failedAttempts++;
    if (failedAttempts >= MAX_ATTEMPTS) {
      failedAttempts = 0;
      blockedUntil = now + LOCKOUT_MS;
      emit();
      return LOCKOUT_MS;
    }
    return 0;
  },
  /** Milisegundos que faltan para poder intentar otra vez (0 si se puede). */
  blockedFor(now = Date.now()): number {
    return Math.max(0, blockedUntil - now);
  },
  attemptsLeft(): number {
    return MAX_ATTEMPTS - failedAttempts;
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  /** Solo para pruebas. */
  reset() {
    unlockedUntil = 0;
    failedAttempts = 0;
    blockedUntil = 0;
    emit();
  },
};

/** true mientras el panel está desbloqueado. Revisa el vencimiento cada 15 segundos. */
export function useAdminUnlocked(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const unsubscribe = adminSession.subscribe(onChange);
      const timer = setInterval(onChange, 15_000);
      return () => {
        unsubscribe();
        clearInterval(timer);
      };
    },
    () => adminSession.isUnlocked(),
  );
}

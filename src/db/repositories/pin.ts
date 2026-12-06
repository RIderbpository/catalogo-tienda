import type { CatalogDB } from '../database';
import { getSettings, updateSettings } from './settings';
import { hashPin, verifyPin } from '../../services/security';
import { DataError } from '../errors';

export async function hasPin(db: CatalogDB): Promise<boolean> {
  return !!(await getSettings(db)).pin;
}

export async function setPin(db: CatalogDB, pin: string): Promise<void> {
  try {
    await updateSettings(db, { pin: await hashPin(pin) });
  } catch (error) {
    throw new DataError('validation', error instanceof Error ? error.message : 'PIN inválido.');
  }
}

export async function checkPin(db: CatalogDB, pin: string): Promise<boolean> {
  const { pin: stored } = await getSettings(db);
  return !!stored && verifyPin(pin, stored);
}

/** Cambia el PIN comprobando primero el actual. */
export async function changePin(db: CatalogDB, currentPin: string, newPin: string): Promise<void> {
  if (!(await checkPin(db, currentPin))) throw new DataError('validation', 'El PIN actual no es correcto.');
  await setPin(db, newPin);
}

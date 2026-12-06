import type { CatalogDB } from '../database';
import type { Settings } from '../types';
import { DEFAULT_ROUNDING } from '../../domain/pricing/rounding';

export const DEFAULT_SETTINGS: Settings = {
  key: 'app',
  storeName: 'Mi Catálogo',
  currencyCode: 'PEN',
  currencySymbol: 'S/',
  rounding: DEFAULT_ROUNDING,
  unitPriceDecimals: 4,
  adminLockMinutes: 5,
  categoriesSeeded: false,
};

export async function getSettings(db: CatalogDB): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...(await db.settings.get('app')) };
}

export async function updateSettings(db: CatalogDB, changes: Partial<Omit<Settings, 'key'>>): Promise<Settings> {
  return db.transaction('rw', db.settings, async () => {
    const next = { ...(await getSettings(db)), ...changes, key: 'app' as const };
    await db.settings.put(next);
    return next;
  });
}

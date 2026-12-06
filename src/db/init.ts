import { getDB } from './database';
import { seedCategoriesOnce } from './seed';
import { requestPersistentStorage } from '../services/storage';

/** Abre la base de datos al iniciar la app y carga las categorías iniciales si es la primera vez. */
export async function initDatabase(): Promise<void> {
  const db = getDB();
  await db.open();
  await seedCategoriesOnce(db);
  await requestPersistentStorage().catch(() => false);
}

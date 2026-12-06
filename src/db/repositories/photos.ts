import type { CatalogDB } from '../database';
import { newId, nowISO } from '../util';

export async function savePhoto(db: CatalogDB, blob: Blob): Promise<string> {
  const id = newId();
  const data = await blob.arrayBuffer();
  await db.photos.add({ id, data, mimeType: blob.type || 'image/jpeg', createdAt: nowISO() });
  return id;
}

export async function deletePhoto(db: CatalogDB, id: string | undefined): Promise<void> {
  if (id) await db.photos.delete(id);
}

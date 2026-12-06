/**
 * Cambio de precios con historial. El precio nuevo y su registro en el historial se guardan
 * en una sola transacción: o se guardan ambos o ninguno.
 */
import type { CatalogDB } from '../database';
import type { PriceChange } from '../types';
import { DataError } from '../errors';
import { newId, nowISO, optionalText } from '../util';
import { parseDecimal, toDecimal, toStorage } from '../../domain/decimal';

export interface PriceChangeInput {
  presentationId: string;
  newPrice: string;
  kind?: 'sale' | 'purchase';
  reason?: string;
  user?: string;
}

export async function changePrice(db: CatalogDB, input: PriceChangeInput): Promise<PriceChange> {
  const kind = input.kind ?? 'sale';
  const newPrice = parseDecimal(input.newPrice);
  if (!newPrice || newPrice.lt(0)) {
    throw new DataError('validation', 'Escribe un precio válido (por ejemplo 12.50).', { newPrice: 'Precio inválido' });
  }

  return db.transaction('rw', [db.presentations, db.products, db.priceChanges], async () => {
    const presentation = await db.presentations.get(input.presentationId);
    if (!presentation) throw new DataError('not_found', 'La presentación no existe.');
    const field = kind === 'sale' ? 'salePrice' : 'purchasePrice';
    const old = presentation[field];
    if (old !== undefined && toDecimal(old).eq(newPrice)) {
      throw new DataError('same_price', 'El precio nuevo es igual al actual.');
    }
    const now = nowISO();
    const record: PriceChange = {
      id: newId(),
      productId: presentation.productId,
      presentationId: presentation.id,
      kind,
      oldPrice: old,
      newPrice: toStorage(newPrice),
      changedAt: now,
      reason: optionalText(input.reason),
      user: optionalText(input.user),
    };
    await db.presentations.update(presentation.id, { [field]: record.newPrice, updatedAt: now });
    await db.products.update(presentation.productId, { updatedAt: now });
    await db.priceChanges.add(record);
    return record;
  });
}

/** Historial de un producto, del cambio más reciente al más antiguo. */
export async function priceHistory(db: CatalogDB, productId: string): Promise<PriceChange[]> {
  const items = await db.priceChanges.where('[productId+changedAt]').between([productId, ''], [productId, '￿']).toArray();
  return items.reverse();
}

/** Últimos cambios de precio de toda la tienda (para la pantalla de Inicio). */
export async function recentPriceChanges(db: CatalogDB, limit = 10): Promise<PriceChange[]> {
  return db.priceChanges.orderBy('changedAt').reverse().limit(limit).toArray();
}

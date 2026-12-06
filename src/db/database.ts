/**
 * Base de datos local (IndexedDB, dentro del iPhone), administrada con Dexie.
 *
 * MIGRACIONES: nunca se modifica una versión ya publicada. Para cambiar la estructura se agrega
 * `this.version(N + 1).stores({...}).upgrade(tx => ...)` debajo de la última. Dexie aplica las
 * versiones pendientes al abrir la app, y los datos existentes se conservan.
 */
import { Dexie, type EntityTable } from 'dexie';
import type {
  Category,
  CustomUnit,
  Favorite,
  Photo,
  PriceChange,
  Presentation,
  Product,
  ProductView,
  Settings,
} from './types';

export const DB_NAME = 'mi-catalogo';

export class CatalogDB extends Dexie {
  products!: EntityTable<Product, 'id'>;
  categories!: EntityTable<Category, 'id'>;
  presentations!: EntityTable<Presentation, 'id'>;
  customUnits!: EntityTable<CustomUnit, 'id'>;
  priceChanges!: EntityTable<PriceChange, 'id'>;
  favorites!: EntityTable<Favorite, 'productId'>;
  productViews!: EntityTable<ProductView, 'productId'>;
  photos!: EntityTable<Photo, 'id'>;
  settings!: EntityTable<Settings, 'key'>;

  constructor(name = DB_NAME) {
    super(name);

    // Versión 1 (app 0.3.0). "&" = valor único; "*" = índice de lista.
    this.version(1).stores({
      products: 'id, &code, nameNormalized, *synonyms, brand, categoryId, subcategoryId, status, isExample, createdAt, updatedAt',
      categories: 'id, &nameNormalized, parentId, sortOrder',
      presentations: 'id, productId, [productId+sortOrder], updatedAt',
      customUnits: 'id, &code, &nameNormalized',
      priceChanges: 'id, productId, presentationId, changedAt, [productId+changedAt]',
      favorites: 'productId, addedAt',
      productViews: 'productId, count, lastViewedAt',
      photos: 'id',
      settings: 'key',
    });
  }
}

let instance: CatalogDB | undefined;

/** Base de datos de la app. Se abre una sola vez. */
export function getDB(): CatalogDB {
  instance ??= new CatalogDB();
  return instance;
}

/** Solo para pruebas: usa otra base de datos. */
export function setDB(db: CatalogDB): void {
  instance = db;
}

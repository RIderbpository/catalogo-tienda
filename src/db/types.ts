/**
 * Estructura de los datos guardados en el iPhone.
 *
 * Reglas generales:
 * - Cada registro tiene un `id` único (UUID), útil también para sincronizar en el futuro.
 * - Los importes y cantidades se guardan como texto decimal exacto ("12.50"), nunca como número
 *   de JavaScript, para no perder precisión. Se leen con `toDecimal`.
 * - Las fechas se guardan en formato ISO ("2026-12-06T14:30:00.000Z").
 * - Los campos opcionales no impiden registrar un producto.
 */
import type { RoundingMode } from '../domain/pricing/rounding';
import type { PinHash } from '../services/security';

export type ISODate = string;
export type DecimalText = string;

/** pack = se vende solo en empaque cerrado (caja, saco, bolsa…), con precio por empaque. */
export type SaleType = 'weight' | 'volume' | 'unit' | 'pack';
export type ProductStatus = 'active' | 'inactive';

export interface Category {
  id: string;
  name: string;
  nameNormalized: string;
  /** Si tiene categoría padre, es una subcategoría. */
  parentId?: string;
  icon?: string;
  color?: string;
  sortOrder: number;
  /** Creada automáticamente como ejemplo inicial. */
  isSeed: boolean;
  createdAt: ISODate;
  updatedAt: ISODate;
}

export interface Product {
  id: string;
  /** Código interno de la tienda. Único si se registra. */
  code?: string;
  name: string;
  nameNormalized: string;
  /** Nombres alternativos o sinónimos, para el buscador. */
  synonyms: string[];
  brand?: string;
  categoryId: string;
  subcategoryId?: string;
  description?: string;
  /** Referencia a la foto guardada en la tabla `photos`. */
  photoId?: string;
  saleType: SaleType;
  /** Gramos por mililitro, solo si se conoce. Permite calcular peso ↔ volumen. */
  densityGPerMl?: DecimalText;
  status: ProductStatus;
  /** Producto ficticio de prueba. Se puede borrar en bloque. */
  isExample: boolean;
  createdAt: ISODate;
  updatedAt: ISODate;
}

/** Forma de vender un producto, con su precio actual. Un producto puede tener varias. */
export interface Presentation {
  id: string;
  productId: string;
  /** "Kilo", "Paquete x6", "Caja x24"… */
  name: string;
  unitCode: string;
  /** Cantidad que corresponde al precio: 1 (kg), 5 (kg), 6 (unidades)… */
  quantity: DecimalText;
  salePrice: DecimalText;
  purchasePrice?: DecimalText;
  /** Presentación que se usa como base para calcular cantidades libres. */
  isPricingBase: boolean;
  /** Se puede vender en fracciones (arroz por gramos, sí; una caja cerrada, no). */
  allowsFractions: boolean;
  sortOrder: number;
  updatedAt: ISODate;
}

/** Unidad comercial creada por la usuaria (las de peso, volumen y conteo vienen incluidas). */
export interface CustomUnit {
  id: string;
  code: string;
  name: string;
  nameNormalized: string;
  plural: string;
  symbol: string;
  createdAt: ISODate;
}

/** Registro del historial de precios. Nunca se modifica después de creado. */
export interface PriceChange {
  id: string;
  productId: string;
  presentationId: string;
  kind: 'sale' | 'purchase';
  oldPrice?: DecimalText;
  newPrice: DecimalText;
  changedAt: ISODate;
  reason?: string;
  /** Para cuando haya varios usuarios. */
  user?: string;
}

export interface Favorite {
  productId: string;
  addedAt: ISODate;
}

export interface ProductView {
  productId: string;
  count: number;
  lastViewedAt: ISODate;
}

export interface Photo {
  id: string;
  /**
   * Bytes de la imagen (JPEG). Se guardan como ArrayBuffer y no como Blob: Safari en algunos modos
   * (navegación privada) no permite guardar Blob en IndexedDB.
   */
  data: ArrayBuffer;
  mimeType: string;
  createdAt: ISODate;
}

export interface Settings {
  key: 'app';
  storeName: string;
  logoPhotoId?: string;
  currencyCode: 'PEN';
  currencySymbol: string;
  rounding: RoundingMode;
  unitPriceDecimals: number;
  adminLockMinutes: number;
  /** Huella del PIN de administración (nunca el PIN). Vacío hasta que se crea. */
  pin?: PinHash;
  /** Apariencia: automática (según el iPhone), clara u oscura. */
  theme?: 'auto' | 'light' | 'dark';
  categoriesSeeded: boolean;
  /** Última copia de seguridad, para recordar hacer otra. */
  lastBackupAt?: ISODate;
}

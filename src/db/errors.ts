/** Error de validación o de reglas de datos, con un mensaje claro para la usuaria. */
export class DataError extends Error {
  constructor(
    public readonly code:
      | 'validation'
      | 'duplicate_code'
      | 'duplicate_category'
      | 'duplicate_unit'
      | 'not_found'
      | 'category_in_use'
      | 'same_price',
    message: string,
    /** Errores por campo, para mostrarlos junto a cada casilla del formulario. */
    public readonly fields: Record<string, string> = {},
  ) {
    super(message);
    // No usar 'DataError': es un nombre de error propio de IndexedDB y Dexie lo reemplazaría.
    this.name = 'CatalogDataError';
  }
}

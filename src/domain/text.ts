/**
 * Normaliza texto para comparar y buscar: minúsculas, sin tildes, sin espacios repetidos.
 * "  Azúcar  RUBIA " → "azucar rubia". La ñ se conserva ("Ñ" → "ñ").
 */
export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/ñ/g, '\u0000')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\u0000/g, 'ñ')
    .replace(/\s+/g, ' ')
    .trim();
}

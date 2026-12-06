/**
 * Etapas del plan de desarrollo. Las pantallas las usan para indicar con claridad
 * qué funciones todavía no están implementadas y cuándo llegarán.
 */
export const STAGES = {
  1: 'Análisis y arquitectura',
  2: 'Interfaz y navegación',
  3: 'Base de datos',
  4: 'Catálogo de productos',
  5: 'Buscador',
  6: 'Calculadora automática',
  7: 'Administración',
  8: 'Historial de precios',
  9: 'Favoritos y configuración',
  10: 'Copias de seguridad',
  11: 'Pruebas integrales',
  12: 'Instalación en iPhone',
  13: 'Distribución y futuras actualizaciones',
} as const;

export type StageNumber = keyof typeof STAGES;

/** Etapa en la que se encuentra esta versión de la app. */
export const CURRENT_STAGE: StageNumber = 9;

export function stageLabel(stage: StageNumber): string {
  return `llega en la Etapa ${stage} (${STAGES[stage]})`;
}

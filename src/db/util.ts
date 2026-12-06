export const newId = (): string => crypto.randomUUID();
export const nowISO = (): string => new Date().toISOString();

/** Convierte texto vacío en undefined, para no guardar campos vacíos. */
export function optionalText(value: string | undefined | null): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

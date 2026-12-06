/**
 * PIN de administración.
 *
 * El PIN nunca se guarda tal cual: se guarda una "huella" (hash) calculada con PBKDF2-SHA-256,
 * una sal aleatoria y 210,000 repeticiones, usando la criptografía integrada del navegador.
 * Para comprobar un PIN se calcula su huella con la misma sal y se compara.
 */
export interface PinHash {
  salt: string; // base64
  hash: string; // base64
  iterations: number;
}

export const PIN_ITERATIONS = 210_000;
export const PIN_MIN_LENGTH = 4;
export const PIN_MAX_LENGTH = 6;

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

export function isValidPinFormat(pin: string): boolean {
  return new RegExp(`^\\d{${PIN_MIN_LENGTH},${PIN_MAX_LENGTH}}$`).test(pin);
}

async function derive(pin: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, key, 256);
  return new Uint8Array(bits);
}

export async function hashPin(pin: string, iterations = PIN_ITERATIONS): Promise<PinHash> {
  if (!isValidPinFormat(pin)) throw new Error(`El PIN debe tener de ${PIN_MIN_LENGTH} a ${PIN_MAX_LENGTH} números.`);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { salt: toBase64(salt), hash: toBase64(await derive(pin, salt, iterations)), iterations };
}

export async function verifyPin(pin: string, stored: PinHash): Promise<boolean> {
  if (!isValidPinFormat(pin)) return false;
  const candidate = await derive(pin, fromBase64(stored.salt), stored.iterations);
  const expected = fromBase64(stored.hash);
  // Comparación en tiempo constante.
  let diff = candidate.length ^ expected.length;
  for (let i = 0; i < candidate.length; i++) diff |= candidate[i]! ^ (expected[i] ?? 0);
  return diff === 0;
}

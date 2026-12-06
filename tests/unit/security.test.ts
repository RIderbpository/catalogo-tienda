/** PIN: huella con PBKDF2, verificación, formato y límite de intentos. */
import { afterEach, describe, expect, it } from 'vitest';
import { hashPin, isValidPinFormat, PIN_ITERATIONS, verifyPin } from '../../src/services/security';
import { adminSession } from '../../src/services/adminSession';
import { CatalogDB } from '../../src/db/database';
import { changePin, checkPin, hasPin, setPin } from '../../src/db/repositories/pin';

describe('huella del PIN', () => {
  it('no guarda el PIN y usa sal aleatoria', async () => {
    const a = await hashPin('1234');
    const b = await hashPin('1234');
    expect(a.iterations).toBe(PIN_ITERATIONS);
    expect(JSON.stringify(a)).not.toContain('1234');
    expect(a.salt).not.toBe(b.salt);
    expect(a.hash).not.toBe(b.hash);
    expect(atob(a.hash)).toHaveLength(32);
  });

  it('verifica el PIN correcto y rechaza los incorrectos', async () => {
    const stored = await hashPin('482913', 1000);
    expect(await verifyPin('482913', stored)).toBe(true);
    expect(await verifyPin('482914', stored)).toBe(false);
    expect(await verifyPin('48291', stored)).toBe(false);
    expect(await verifyPin('', stored)).toBe(false);
  });

  it.each([
    ['1234', true],
    ['123456', true],
    ['123', false],
    ['1234567', false],
    ['12a4', false],
    [' 1234', false],
  ])('formato %j → %s', (pin, valid) => {
    expect(isValidPinFormat(pin)).toBe(valid);
  });

  it('rechaza crear un PIN con formato inválido', async () => {
    await expect(hashPin('12')).rejects.toThrow();
  });
});

describe('PIN en la base de datos', () => {
  const db = new CatalogDB(`test-${crypto.randomUUID()}`);
  afterEach(async () => {
    await db.settings.clear();
  });

  it('se crea, se comprueba y se cambia', async () => {
    expect(await hasPin(db)).toBe(false);
    expect(await checkPin(db, '1234')).toBe(false);
    await setPin(db, '1234');
    expect(await hasPin(db)).toBe(true);
    const raw = JSON.stringify(await db.settings.get('app'));
    expect(raw).not.toContain('"1234"');
    expect(await checkPin(db, '1234')).toBe(true);
    expect(await checkPin(db, '4321')).toBe(false);
    await expect(changePin(db, '9999', '5678')).rejects.toThrow('El PIN actual no es correcto.');
    await changePin(db, '1234', '5678');
    expect(await checkPin(db, '5678')).toBe(true);
    expect(await checkPin(db, '1234')).toBe(false);
  });
});

describe('sesión de administración', () => {
  afterEach(() => adminSession.reset());

  it('se bloquea sola tras los minutos configurados sin uso', () => {
    const t0 = 1_000_000;
    adminSession.unlock(5, t0);
    expect(adminSession.isUnlocked(t0 + 4 * 60_000)).toBe(true);
    expect(adminSession.isUnlocked(t0 + 5 * 60_000)).toBe(false);
  });

  it('cada uso extiende el tiempo', () => {
    const t0 = 1_000_000;
    adminSession.unlock(5, t0);
    adminSession.touch(t0 + 4 * 60_000);
    expect(adminSession.isUnlocked(t0 + 8 * 60_000)).toBe(true);
    expect(adminSession.isUnlocked(t0 + 9 * 60_000)).toBe(false);
  });

  it('cerrar el panel lo bloquea de inmediato', () => {
    adminSession.unlock(5);
    adminSession.lock();
    expect(adminSession.isUnlocked()).toBe(false);
  });

  it('tras 5 intentos fallidos obliga a esperar 30 segundos', () => {
    const t0 = 2_000_000;
    for (let i = 0; i < 4; i++) expect(adminSession.registerFailure(t0)).toBe(0);
    expect(adminSession.attemptsLeft()).toBe(1);
    expect(adminSession.registerFailure(t0)).toBe(30_000);
    expect(adminSession.blockedFor(t0 + 10_000)).toBe(20_000);
    expect(adminSession.blockedFor(t0 + 30_000)).toBe(0);
    expect(adminSession.attemptsLeft()).toBe(5);
  });
});

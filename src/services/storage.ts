/**
 * Pide a Safari que no borre los datos de la app aunque necesite espacio.
 * WebKit lo concede según criterios propios, por ejemplo que la app esté en la pantalla de inicio.
 * Si no lo concede, las copias de seguridad (Etapa 10) protegen la información.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  if (!navigator.storage?.persist) return false;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}

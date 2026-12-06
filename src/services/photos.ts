/**
 * Fotos de productos. Una foto del iPhone pesa varios MB; se reduce a un máximo de 1024 px
 * y se guarda como JPEG (≈100–250 KB) para que la base de datos no crezca demasiado.
 */
export const PHOTO_MAX_SIDE = 1024;
export const PHOTO_QUALITY = 0.8;

/** Tamaño final manteniendo la proporción. */
export function scaledSize(width: number, height: number, maxSide = PHOTO_MAX_SIDE) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

async function loadImage(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    // La imagen ya está decodificada; la URL temporal se puede liberar.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

/** Reduce y convierte la foto. Respeta la orientación de la cámara (Safari la aplica al decodificar). */
export async function compressPhoto(file: Blob): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('El archivo elegido no es una imagen.');
  let img: HTMLImageElement;
  try {
    img = await loadImage(file);
  } catch {
    throw new Error('No se pudo abrir la imagen. Prueba con otra foto (JPEG o PNG).');
  }
  const { width, height } = scaledSize(img.naturalWidth, img.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Este navegador no puede procesar fotos.');
  ctx.fillStyle = '#ffffff'; // fondo blanco para PNG con transparencia
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', PHOTO_QUALITY));
  if (!blob) throw new Error('No se pudo comprimir la foto.');
  return blob;
}

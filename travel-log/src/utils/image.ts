// Příprava fotky před nahráním: zmenšení na rozumnou velikost a převod do JPEG.
// Překreslením přes canvas se zároveň odstraní metadata EXIF včetně GPS polohy pořízení.

const MAX_DIMENSION = 2048;
const JPEG_QUALITY = 0.85;

export class UnsupportedImageError extends Error {}

export const prepareImageForUpload = async (file: File): Promise<Blob> => {
  let bitmap: ImageBitmap;
  try {
    // imageOrientation: otočí fotku podle EXIF, aby po odstranění metadat nebyla na boku
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    // prohlížeč formát neumí dekódovat (např. HEIC z iPhonu v některých prohlížečích)
    throw new UnsupportedImageError(file.name);
  }

  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new UnsupportedImageError(file.name);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new UnsupportedImageError(file.name))),
      'image/jpeg',
      JPEG_QUALITY
    );
  });
};

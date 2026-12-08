import { centerSquare } from './field-card';

/**
 * Photo de profil prête à envoyer : carrée, 720 px, JPEG. Une photo de téléphone (3 à 12 Mo) passe
 * à quelques centaines de Ko, ce qui compte sur un forfait mobile. L'orientation EXIF est appliquée.
 */
export async function squarePhoto(file: File, size = 720): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const { sx, sy, side } = centerSquare(bitmap.width, bitmap.height);
    const target = Math.min(size, side);
    const canvas = document.createElement('canvas');
    canvas.width = target;
    canvas.height = target;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas indisponible');
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, sx, sy, side, side, 0, 0, target, target);
    return await new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Photo illisible'))), 'image/jpeg', 0.85));
  } finally {
    bitmap.close();
  }
}

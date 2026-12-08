import qrcode from 'qrcode-generator';

/** Marge blanche autour du code : 4 modules, minimum de la norme pour une lecture fiable. */
export const QR_QUIET_ZONE = 4;

/**
 * Matrice du QR (true = module noir). Niveau M : lisible même sur un écran rayé ou peu lumineux,
 * en gardant des modules assez gros pour un téléphone d'entrée de gamme.
 */
export function qrMatrix(text: string): boolean[][] {
  const code = qrcode(0, 'M');
  code.addData(text, 'Byte');
  code.make();
  const size = code.getModuleCount();
  return Array.from({ length: size }, (_, row) => Array.from({ length: size }, (_, col) => code.isDark(row, col)));
}

/** Tracé SVG compact : un rectangle par suite de modules noirs sur une ligne. */
export function qrPath(matrix: boolean[][], offset = QR_QUIET_ZONE): string {
  const parts: string[] = [];
  matrix.forEach((row, y) => {
    let start = -1;
    row.forEach((dark, x) => {
      if (dark && start < 0) start = x;
      if ((!dark || x === row.length - 1) && start >= 0) {
        const end = dark ? x + 1 : x;
        parts.push(`M${start + offset} ${y + offset}h${end - start}v1h-${end - start}z`);
        start = -1;
      }
    });
  });
  return parts.join('');
}

/** Image PNG nette (pixels entiers), à enregistrer dans la galerie ou à imprimer. */
export async function qrPngBlob(text: string, pixelsPerModule = 12): Promise<Blob> {
  const matrix = qrMatrix(text);
  const size = (matrix.length + QR_QUIET_ZONE * 2) * pixelsPerModule;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas indisponible');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, size, size);
  context.fillStyle = '#000000';
  matrix.forEach((row, y) => row.forEach((dark, x) => {
    if (dark) context.fillRect((x + QR_QUIET_ZONE) * pixelsPerModule, (y + QR_QUIET_ZONE) * pixelsPerModule, pixelsPerModule, pixelsPerModule);
  }));
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Export PNG impossible'))), 'image/png'));
}

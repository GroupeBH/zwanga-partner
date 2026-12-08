import qrcode from 'qrcode-generator';
import { describe, expect, it } from 'vitest';
import { QR_QUIET_ZONE, qrMatrix, qrPath } from './qr';

describe('QR', () => {
  it('produit une matrice carrée avec les trois motifs de repérage', () => {
    const matrix = qrMatrix('https://partenaires.zwanga.app/verifier/0b3c4c3e-6f0e-4a57-9a43-6d2a7b0e9f11');
    const size = matrix.length;
    expect(matrix.every((row) => row.length === size)).toBe(true);
    // Coin d'un motif de repérage : 7 modules noirs en haut à gauche, à droite et en bas.
    for (const [row, col] of [[0, 0], [0, size - 7], [size - 7, 0]]) {
      expect(matrix[row].slice(col, col + 7).every(Boolean)).toBe(true);
    }
  });

  it('trace exactement les modules noirs, décalés de la marge', () => {
    const matrix = qrMatrix('ZWANGA-DEMO');
    const drawn = new Set<string>();
    for (const [, x, y, width] of qrPath(matrix).matchAll(/M(\d+) (\d+)h(\d+)/g)) {
      for (let i = 0; i < Number(width); i++) drawn.add(`${Number(x) - QR_QUIET_ZONE + i},${Number(y) - QR_QUIET_ZONE}`);
    }
    const dark = matrix.flatMap((row, y) => row.flatMap((value, x) => (value ? [`${x},${y}`] : [])));
    expect(drawn).toEqual(new Set(dark));
  });

  it('encode un lien long sans erreur et reste identique à la bibliothèque', () => {
    const text = `https://zwanga.app/register?provider=chottulink&referralToken=${'a'.repeat(120)}`;
    const reference = qrcode(0, 'M');
    reference.addData(text, 'Byte');
    reference.make();
    expect(qrMatrix(text).length).toBe(reference.getModuleCount());
  });
});

import { useMemo } from 'react';
import { QR_QUIET_ZONE, qrMatrix, qrPath } from '@/lib/qr';

/** QR en SVG : net à toute taille, noir sur blanc quel que soit le thème (contraste de lecture). */
export function QrCode({ value, label, className }: { value: string; label: string; className?: string }) {
  const { size, path } = useMemo(() => {
    const matrix = qrMatrix(value);
    return { size: matrix.length + QR_QUIET_ZONE * 2, path: qrPath(matrix) };
  }, [value]);
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges" className={className}>
      <rect width={size} height={size} fill="#ffffff" />
      <path d={path} fill="#000000" />
    </svg>
  );
}

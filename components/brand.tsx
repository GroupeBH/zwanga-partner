import clsx from 'clsx';

export const PRODUCT_NAME = 'Zwanga Hub Partner';

/** Logo Zwanga (pouce et épingle). Ratio d'origine 207×256 après détourage. */
export function BrandMark({ size = 32, className }: { size?: number; className?: string }) {
  const src = size > 64 ? '/brand/zwanga-logo.png' : '/brand/zwanga-logo-64.png';
  return <img src={src} alt="" width={Math.round((size * 207) / 256)} height={size} className={className} />;
}

export function BrandLockup({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <span className={clsx('inline-flex items-center gap-2', className)}>
      <BrandMark size={size} />
      <span className="font-semibold leading-tight">
        Zwanga <span className="text-brand-700">Hub Partner</span>
      </span>
    </span>
  );
}

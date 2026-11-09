import clsx from 'clsx';

export const PRODUCT_NAME = 'Zwanga Hub Partner';

/** Logo Zwanga (pouce et épingle). Ratio d'origine 207×256 après détourage. */
export function BrandMark({ size = 32, className }: { size?: number; className?: string }) {
  const src = size > 64 ? '/brand/zwanga-logo.png' : '/brand/zwanga-logo-64.png';
  return <img src={src} alt="" width={Math.round((size * 207) / 256)} height={size} className={className} />;
}

export function BrandLockup({ size = 32, className, inverse = false }: { size?: number; className?: string; inverse?: boolean }) {
  return (
    <span className={clsx('inline-flex items-center gap-2', className)}>
      <BrandMark size={size} />
      <span className={clsx('font-semibold leading-tight', inverse && 'text-night-ink')}>
        Zwanga <span className={inverse ? 'text-brand-500' : 'text-brand-700'}>Hub Partner</span>
      </span>
    </span>
  );
}

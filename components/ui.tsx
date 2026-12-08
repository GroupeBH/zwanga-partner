import clsx from 'clsx';
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';
import { useId } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'whatsapp';

/** Aussi pour un <Link> stylé en bouton : jamais de bouton imbriqué dans un lien. */
export function buttonClass(variant: Variant = 'primary', className?: string): string {
  return clsx(
    'inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60',
    variant === 'primary' && 'bg-brand-700 text-white shadow-sm shadow-brand-700/20 hover:bg-brand-800',
    variant === 'secondary' && 'border border-line bg-surface text-ink hover:bg-brand-50',
    variant === 'ghost' && 'text-brand-700 hover:bg-brand-50',
    // Vert WhatsApp assombri : texte blanc lisible (contraste 5,4:1).
    variant === 'whatsapp' && 'bg-[#0d7a4a] text-white shadow-sm hover:bg-[#0a6640]',
    className,
  );
}

export function Button({
  variant = 'primary',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button {...props} className={buttonClass(variant, className)} />;
}

export function TextField({
  label,
  hint,
  error,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string | null }) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={clsx('flex flex-col gap-1', className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        {...props}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={clsx(
          'min-h-12 rounded-xl border bg-surface px-3 text-base outline-none focus:border-accent-600',
          error ? 'border-danger' : 'border-line',
        )}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={clsx('rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgb(31_26_23/0.04)]', className)}>{children}</section>;
}

export function Alert({ tone = 'danger', children }: { tone?: 'danger' | 'warning' | 'info'; children: ReactNode }) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={clsx(
        'rounded-lg px-3 py-2 text-sm',
        tone === 'danger' && 'bg-red-50 text-danger',
        tone === 'warning' && 'bg-warning-bg text-warning-ink',
        tone === 'info' && 'bg-accent-50 text-accent-800',
      )}
    >
      {children}
    </div>
  );
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'success' | 'warning' }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
        tone === 'neutral' && 'bg-canvas text-muted',
        tone === 'success' && 'bg-lime-100 text-lime-900',
        tone === 'warning' && 'bg-warning-bg text-warning-ink',
      )}
    >
      {children}
    </span>
  );
}

export function Spinner({ label }: { label: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-10 text-sm text-muted">
      <span className="size-4 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" aria-hidden />
      {label}
    </div>
  );
}

/** En-tête de page commun à tous les espaces : titre, phrase d'aide, actions à droite. */
export function PageHeader({ eyebrow, title, description, action }: { eyebrow?: string; title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="text-sm font-medium text-brand-700 max-sm:hidden">{eyebrow}</p>}
        <h1 className="mt-0.5 text-2xl font-semibold tracking-tight sm:text-[1.75rem]">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted max-sm:line-clamp-2">{description}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </header>
  );
}

export function initials(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts.at(-1)![0] : '')).toUpperCase() || '?';
}

export function Avatar({ name, size = 'md', className }: { name: string | null | undefined; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  return (
    <span aria-hidden className={clsx(
      'inline-flex shrink-0 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-800',
      size === 'sm' && 'size-8 text-xs', size === 'md' && 'size-10 text-sm', size === 'lg' && 'size-12 text-base', className,
    )}>{initials(name)}</span>
  );
}

/** Champ natif (select, textarea…) au même gabarit que TextField : 48 px de haut, texte 16 px. */
export const controlClass = 'min-h-12 w-full rounded-xl border border-line bg-surface px-3 text-base outline-none focus:border-accent-600';

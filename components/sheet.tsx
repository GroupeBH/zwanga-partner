'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/**
 * Panneau de formulaire : glisse depuis le bas sur téléphone (à portée du pouce),
 * fenêtre centrée sur grand écran. Échap et le fond le ferment, sauf pendant un envoi.
 * `footer` reste visible en bas du panneau, hors de la zone qui défile (boutons d’action).
 */
export function Sheet({ open, onClose, title, description, busy = false, footer, children }: { open: boolean; onClose: () => void; title: string; description?: string; busy?: boolean; footer?: ReactNode; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const close = useRef(onClose);
  close.current = onClose;
  const busyRef = useRef(busy);
  busyRef.current = busy;

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const first = panel.current?.querySelector<HTMLElement>('input:not([type=hidden]), select, textarea');
    (first ?? panel.current)?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && !busyRef.current) close.current(); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = overflow; window.removeEventListener('keydown', onKey); previous?.focus?.({ preventScroll: true }); };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div aria-hidden className="absolute inset-0 bg-black/50" onClick={() => { if (!busy) onClose(); }} />
      <div ref={panel} tabIndex={-1} className="relative flex max-h-[92dvh] w-full flex-col rounded-t-3xl bg-surface shadow-2xl outline-none sm:max-w-lg sm:rounded-3xl">
        <div aria-hidden className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-line sm:hidden" />
        <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-3 sm:px-6 sm:pt-6">
          <div>
            <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Fermer" className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-canvas disabled:opacity-40">
            <X size={20} aria-hidden />
          </button>
        </div>
        <div className={footer ? 'overflow-y-auto overscroll-contain px-5 pb-4 sm:px-6' : 'overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-6'}>{children}</div>
        {footer && <div className="flex shrink-0 gap-2 border-t border-line px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 sm:px-6 sm:pb-6">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

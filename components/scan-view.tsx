'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/**
 * Plein écran blanc pour montrer un QR à quelqu'un : contraste maximal, écran maintenu allumé
 * quand le navigateur le permet (Wake Lock), fermeture par le bouton ou Échap.
 */
export function ScanView({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const close = useRef(onClose);
  close.current = onClose;
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let closed = false;
    navigator.wakeLock?.request('screen').then((sentinel) => {
      if (closed) void sentinel.release();
      else lock = sentinel;
    }).catch(() => {
      // Économiseur d'écran normal si le navigateur refuse.
    });
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    button.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close.current(); };
    window.addEventListener('keydown', onKey);
    return () => {
      closed = true;
      void lock?.release().catch(() => undefined);
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', onKey);
      previous?.focus?.({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-white text-ink">
      <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <p className="text-sm font-semibold">{title}</p>
        <button ref={button} type="button" onClick={onClose} aria-label="Fermer" className="flex size-11 items-center justify-center rounded-xl border border-line">
          <X size={20} aria-hidden />
        </button>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">{children}</div>
    </div>,
    document.body,
  );
}

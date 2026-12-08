'use client';

import clsx from 'clsx';
import { useState } from 'react';
import { Camera, Lock, ShieldCheck } from 'lucide-react';
import { BrandMark } from '@/components/brand';
import { QrCode } from '@/components/qr-code';
import type { FieldAgentCard } from '@/lib/api/types';
import { cardNumber, cardRoleLabel, type FieldCardState } from '@/lib/field-card';
import { longDay } from '@/lib/field-referrals';

/** Même badge pour l’aperçu et la présentation ; aucun faux QR avant activation. */
export function AgentBadge({ card, state, url, large = false }: { card: FieldAgentCard; state: FieldCardState; url?: string; large?: boolean }) {
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  const name = `${card.firstName} ${card.lastName}`.trim();
  const active = state.kind === 'active' && Boolean(url);
  return (
    <article aria-label={active ? `Carte d’agent Zwanga de ${name}` : 'Aperçu de votre carte d’agent'} className={clsx('w-full overflow-hidden rounded-3xl border border-line bg-white text-ink shadow-[0_16px_40px_-20px_rgb(31_26_23/0.3)]', large ? 'max-w-md' : 'max-w-sm')}>
      <div className="flex items-center justify-between gap-3 border-b-4 border-brand-500 bg-night px-5 py-4">
        <span className="inline-flex items-center gap-2 text-lg font-semibold text-night-ink"><BrandMark size={30} />Zwanga</span>
        <span className="text-right text-xs font-semibold uppercase leading-relaxed tracking-wide text-night-ink">{cardRoleLabel(card.role)}</span>
      </div>
      <div className="px-6 pb-5 pt-5">
        <div className="flex items-center gap-4">
          {card.photoUrl && failedPhoto !== card.photoUrl
            ? <img src={card.photoUrl} alt={`Photo de ${name || 'l’agent'}`} onError={() => setFailedPhoto(card.photoUrl)} className={clsx('shrink-0 rounded-2xl object-cover ring-1 ring-line', large ? 'size-28' : 'size-24')} />
            : <span className="flex size-24 shrink-0 flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-line bg-canvas text-muted"><Camera size={26} aria-hidden /><span className="text-[10px]">{card.photoUrl ? 'Photo indisponible' : 'Votre photo'}</span></span>}
          <div className="min-w-0">
            <p className="mt-1 break-words text-xl font-semibold leading-tight">{name || 'Votre prénom et nom'}</p>
            <p className="mt-1 break-words text-sm text-muted">{card.organization}</p>
          </div>
        </div>
        <div className="mt-5 flex flex-col items-center gap-3 border-t border-line pt-5 text-center">
          <span className={clsx('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold', active ? 'bg-lime-100 text-lime-900' : 'bg-canvas text-muted')}>
            {active ? <ShieldCheck size={14} aria-hidden /> : <Lock size={13} aria-hidden />}{state.label}
          </span>
          {active && url ? (
            <>
              <QrCode value={url} label="QR de vérification de la carte" className={large ? 'size-[min(64vw,16rem)]' : 'size-48'} />
              <p className="max-w-56 text-xs text-muted">Scannez pour vérifier ma carte<br />et mon appartenance à l’équipe Zwanga.</p>
            </>
          ) : (
            <div className="flex min-h-48 w-full flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line bg-canvas/50 px-5 py-6">
              <Lock size={28} aria-hidden className="text-muted" />
              <p className="text-sm font-semibold">{state.kind === 'unavailable' ? 'QR temporairement masqué' : 'QR disponible après activation'}</p>
              <p className="text-xs text-muted">Cet aperçu ne constitue pas une carte valide.</p>
            </div>
          )}
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4 text-xs">
          <div><dt className="text-muted">N° de carte</dt><dd className="mt-1 font-mono font-semibold tracking-wide">{active && card.cardId ? cardNumber(card.cardId) : 'Après activation'}</dd></div>
          <div className="text-right"><dt className="text-muted">Membre depuis le</dt><dd className="mt-1 font-semibold">{longDay(card.memberSince)}</dd></div>
        </dl>
      </div>
    </article>
  );
}

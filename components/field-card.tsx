'use client';

import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';
import { Check, Copy, Expand, RefreshCw, Share2, ShieldCheck } from 'lucide-react';
import { AgentBadge } from '@/components/agent-badge';
import { FieldPageHeader } from '@/components/field-activity';
import { FieldRequestForm, RequestHistory } from '@/components/field-requests';
import { ScanView } from '@/components/scan-view';
import { Alert, Button, Spinner, buttonClass } from '@/components/ui';
import { errorCode, useFieldCardQuery } from '@/lib/api/api';
import type { FieldAgentCard } from '@/lib/api/types';
import { fieldCardState, verificationUrl } from '@/lib/field-card';

const subscribeNever = () => () => {};
function subscribeNetwork(listener: () => void) {
  window.addEventListener('online', listener); window.addEventListener('offline', listener);
  return () => { window.removeEventListener('online', listener); window.removeEventListener('offline', listener); };
}

/** L’administration constitue la carte ; l’agent la consulte ou demande une correction. */
export function FieldCardPage({ organizationId }: { organizationId: string }) {
  const { currentData: card, error, isFetching, refetch, fulfilledTimeStamp } = useFieldCardQuery(organizationId, {
    refetchOnFocus: true, refetchOnMountOrArgChange: true, pollingInterval: 30_000, skipPollingIfUnfocused: true,
  });
  const online = useSyncExternalStore(subscribeNetwork, () => navigator.onLine, () => true);
  const origin = useSyncExternalStore(subscribeNever, () => window.location.origin, () => '');
  const state = card ? fieldCardState(card, Boolean(error) || !online) : null;
  const url = card?.cardId && state?.kind === 'active' && origin ? verificationUrl(origin, card.cardId) : undefined;
  return <main className="flex flex-col gap-6">
    <FieldPageHeader title="Ma carte d’agent" description="Votre carte professionnelle, préparée et activée par l’administration Zwanga."
      action={<Button variant="secondary" disabled={isFetching || !online} onClick={() => refetch()}><RefreshCw size={16} aria-hidden />{isFetching ? 'Actualisation…' : 'Actualiser'}</Button>} />
    {!card && isFetching && <Spinner label="Chargement de votre carte…" />}
    {!card && !isFetching && <Alert>{errorCode(error) === 'ACCESS_DENIED' ? 'Votre accès à cette carte n’est plus disponible. Contactez votre responsable.' : 'La carte ne peut pas être chargée. Réessayez avec le bouton Actualiser.'}</Alert>}
    {card && state && <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
      <div className="flex flex-col items-center gap-3">
        <AgentBadge card={card} state={state} url={url} />
        {fulfilledTimeStamp && <p className="text-center text-xs text-muted">Dernière lecture : {new Date(fulfilledTimeStamp).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</p>}
      </div>
      <div className="flex min-w-0 flex-col gap-6">
        <section><h2 className="text-xl font-semibold">{state.kind === 'active' ? 'Prête à être présentée' : state.label}</h2>
          <p className="mt-2 text-sm text-muted">{state.hint}</p>{url && <CardActions key={url} card={card} url={url} />}</section>
        <section className="border-t border-line pt-5">
          <h2 className="font-semibold">Une information à corriger ?</h2>
          <p className="mb-3 mt-1 text-sm text-muted">Photo, nom ou affectation : envoyez votre demande à l’admin. Seule l’administration peut modifier votre carte.</p>
          {card.eligibleRole && card.organizationActive ? <FieldRequestForm organizationId={organizationId} kind="CARD_CHANGE" /> : <Link href={`/o/${organizationId}/assistance`} className={buttonClass('secondary')}>Consulter l’assistance</Link>}
        </section>
        <section className="border-t border-line pt-5 text-sm text-muted">
          <h2 className="font-semibold text-ink">Une vérification publique</h2>
          <p className="mt-1">Le QR affiche votre photo, votre prénom, l’initiale de votre nom, votre rôle et votre équipe. Votre téléphone reste privé.</p>
          <p className="mt-2">La validité est contrôlée à chaque ouverture du lien. Une capture d’écran seule ne prouve pas que la carte est encore active.</p>
        </section>
      </div>
    </div>}
    <RequestHistory key={organizationId} organizationId={organizationId} kind="CARD_CHANGE" />
  </main>;
}

function CardActions({ card, url }: { card: FieldAgentCard; url: string }) {
  const [showing, setShowing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [problem, setProblem] = useState('');
  async function copy() {
    setProblem('');
    try { await navigator.clipboard.writeText(url); setCopied(true); }
    catch { setProblem('Copie impossible. Sélectionnez le lien ci-dessous pour le copier.'); }
  }
  async function share() {
    setProblem('');
    if (!navigator.share) { await copy(); return; }
    try { await navigator.share({ title: 'Carte d’agent Zwanga', text: 'Vérifiez ma carte d’agent Zwanga.', url }); }
    catch (error) { if ((error as Error).name !== 'AbortError') setProblem('Partage impossible. Vous pouvez copier le lien.'); }
  }
  return <div className="mt-4 flex flex-col gap-3">
    <Button onClick={() => setShowing(true)} className="w-full sm:w-fit"><Expand size={18} aria-hidden />Montrer ma carte</Button>
    <div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => void share()}><Share2 size={16} aria-hidden />Partager</Button>
      <Button variant="secondary" onClick={() => void copy()}>{copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}{copied ? 'Lien copié' : 'Copier le lien'}</Button></div>
    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-700 underline underline-offset-4"><ShieldCheck size={16} aria-hidden />Ouvrir la page de vérification</a>
    <p role="status" className="sr-only">{copied ? 'Lien de vérification copié.' : ''}</p>
    {problem && <><Alert>{problem}</Alert><input aria-label="Lien de vérification à copier" readOnly value={url} onFocus={event => event.target.select()} className="min-h-11 w-full rounded-lg border border-line px-3 text-sm" /></>}
    {showing && <ScanView title="Carte d’agent Zwanga" onClose={() => setShowing(false)}><AgentBadge card={card} state={fieldCardState(card)} url={url} large /></ScanView>}
  </div>;
}

export function CardPrompt({ organizationId }: { organizationId: string }) {
  const { currentData: card } = useFieldCardQuery(organizationId);
  if (!card || fieldCardState(card).kind === 'active' || !card.eligibleRole) return null;
  return <Link href={`/o/${organizationId}/carte`} className="flex items-center gap-3 rounded-2xl border border-brand-100 bg-brand-50 px-4 py-3 text-sm hover:border-brand-200">
    <ShieldCheck size={20} aria-hidden className="shrink-0 text-brand-700" />
    <span className="min-w-0 flex-1"><span className="font-semibold">Votre carte d’agent</span><span className="block text-muted">{fieldCardState(card).label} · gérée par l’administration.</span></span>
    <span className="font-semibold text-brand-700">Consulter</span>
  </Link>;
}

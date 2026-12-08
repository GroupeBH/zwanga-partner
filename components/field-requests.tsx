'use client';

import { useRef, useState, type FormEvent } from 'react';
import { Search, UserPlus } from 'lucide-react';
import { Alert, Badge, Button, TextField, controlClass } from '@/components/ui';
import { Sheet } from '@/components/sheet';
import { errorCode, useCreateFieldRequestMutation, useFieldRequestsQuery, useReferralCandidatesQuery } from '@/lib/api/api';
import type { FieldRequest, ReferralCandidate } from '@/lib/api/types';
import { longDay } from '@/lib/field-referrals';

export function requestError(error: unknown): string {
  const data = (error as { data?: { message?: unknown; error?: { message?: unknown } } })?.data;
  const message = data?.error?.message ?? data?.message;
  return typeof message === 'string' ? message : errorCode(error) === 'ACCESS_DENIED' ? 'Votre espace doit être actif pour envoyer une demande.' : 'Opération impossible. Vérifiez votre connexion puis réessayez.';
}

export function FieldRequestForm({ organizationId, kind, target, onSent }: { organizationId: string; kind: FieldRequest['kind']; target?: ReferralCandidate; onSent?: () => void }) {
  const [open, setOpen] = useState(false), [sent, setSent] = useState(false), [message, setMessage] = useState('');
  const [create, { isLoading, error, reset }] = useCreateFieldRequestMutation();
  const sending = useRef(false);
  const card = kind === 'CARD_CHANGE';
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending.current || message.trim().length < 10 || (!card && !target)) return;
    sending.current = true;
    try {
      await create({ organizationId, kind, message: message.trim(), ...(target ? { targetUserId: target.userId } : {}) }).unwrap();
      setOpen(false); setMessage(''); setSent(true); onSent?.();
    } catch { /* Conserver le texte et afficher l’erreur pour permettre une reprise. */ }
    finally { sending.current = false; }
  }
  return <>
    <Button variant="secondary" onClick={() => { reset(); setSent(false); setOpen(true); }}>{card ? 'Demander une modification' : 'Réclamer ce filleul'}</Button>
    {sent && <p role="status" className="mt-2 text-sm font-medium text-lime-900">Demande transmise à l’administration. Suivez sa réponse ci-dessous.</p>}
    {open && <Sheet open title={card ? 'Demander une modification' : 'Réclamer un filleul'} onClose={() => setOpen(false)} busy={isLoading}
      description={card ? 'Décrivez les informations à corriger. L’admin mettra votre carte à jour après vérification.' : 'L’admin vérifiera votre demande avant de rattacher ce compte à votre parrainage.'}>
      <form onSubmit={submit} className="grid gap-4">
        {target && <p className="rounded-xl bg-canvas p-3 font-semibold">{target.firstName} {target.lastName}<span className="mt-1 block text-xs font-normal text-muted">Compte créé le {longDay(target.createdAt)}</span></p>}
        <label className="grid gap-1 text-sm font-medium">{card ? 'Modification souhaitée' : 'Expliquez votre demande'}
          <textarea required minLength={10} maxLength={1500} rows={5} value={message} onChange={event => setMessage(event.target.value)} className={`${controlClass} py-3`} placeholder={card ? 'Par exemple : mon postnom est mal orthographié. Voici la correction…' : 'Précisez quand et comment vous avez accompagné cette personne…'} />
        </label>
        {error && <Alert>{requestError(error)}</Alert>}
        <Button type="submit" disabled={isLoading || message.trim().length < 10}>{isLoading ? 'Envoi…' : 'Envoyer à l’admin'}</Button>
      </form>
    </Sheet>}
  </>;
}

export function RequestHistory({ organizationId, kind }: { organizationId: string; kind: FieldRequest['kind'] }) {
  const [page, setPage] = useState(1);
  const { currentData, error, isFetching, refetch } = useFieldRequestsQuery({ organizationId, kind, page }, { pollingInterval: 30_000, skipPollingIfUnfocused: true, refetchOnFocus: true });
  return <section className="border-t border-line pt-5" aria-label="Historique des demandes">
    <h2 className="text-lg font-semibold">{kind === 'CARD_CHANGE' ? 'Mes demandes de modification' : 'Mes demandes de rattachement'}</h2>
    {!currentData && isFetching && <p className="mt-3 text-sm text-muted">Chargement…</p>}
    {error && <div className="mt-3 flex flex-wrap items-center gap-3"><Alert>Historique indisponible.</Alert><Button variant="secondary" onClick={() => refetch()}>Réessayer</Button></div>}
    {currentData?.items.length === 0 && <p className="mt-3 text-sm text-muted">Aucune demande pour le moment.</p>}
    <ul className="mt-3 divide-y divide-line">{currentData?.items.map(item => <li key={item.id} className="py-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-medium">{item.kind === 'REFERRAL_CLAIM' ? `${item.targetFirstName ?? ''} ${item.targetLastName ?? ''}`.trim() || 'Compte Zwanga' : 'Correction de la carte'}<span className="ml-2 text-xs font-normal text-muted">{longDay(item.createdAt)}</span></p>
        <Badge tone={item.status === 'APPROVED' ? 'success' : item.status === 'PENDING' ? 'warning' : 'neutral'}>{item.status === 'PENDING' ? 'En attente' : item.status === 'REJECTED' ? 'Refusée' : item.kind === 'CARD_CHANGE' ? 'Traitée' : 'Rattaché'}</Badge></div>
      <p className="mt-2 whitespace-pre-wrap break-words text-sm text-muted">{item.message}</p>
      {item.reviewNote && <p className="mt-2 text-sm"><span className="font-medium">Réponse de l’admin : </span>{item.reviewNote}</p>}
    </li>)}</ul>
    {(page > 1 || currentData?.hasMore) && <div className="mt-3 flex items-center gap-3"><Button variant="secondary" disabled={page === 1 || isFetching} onClick={() => setPage(page - 1)}>Précédent</Button><span className="text-sm">Page {page}</span><Button variant="secondary" disabled={!currentData?.hasMore || isFetching} onClick={() => setPage(page + 1)}>Suivant</Button></div>}
  </section>;
}

export function ReferralClaims({ organizationId }: { organizationId: string }) {
  const [open, setOpen] = useState(false), [text, setText] = useState(''), [search, setSearch] = useState(''), [page, setPage] = useState(1);
  const [selected, setSelected] = useState<ReferralCandidate | null>(null);
  const [history, setHistory] = useState(false);
  const { currentData, isFetching, error } = useReferralCandidatesQuery({ organizationId, search, page }, { skip: !open || !search, refetchOnMountOrArgChange: true });
  const words = text.trim().split(/\s+/), canSearch = words.length >= 2 && words.every(word => word.length >= 2);
  function lookup(event: FormEvent) { event.preventDefault(); if (canSearch) { setSearch(text.trim()); setPage(1); setSelected(null); } }
  return <div className="rounded-2xl border border-line bg-surface p-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Un filleul manque dans votre liste ?</h2><p className="mt-1 text-sm text-muted">Recherchez son compte et demandez son rattachement à l’admin.</p></div>
      <Button variant="secondary" onClick={() => { setOpen(!open); setSelected(null); }}><UserPlus size={18} aria-hidden />{open ? 'Fermer la recherche' : 'Réclamer un filleul'}</Button></div>
    {open && <div className="mt-4 grid gap-4">
      <form onSubmit={lookup} className="flex flex-wrap items-end gap-2">
        <TextField label="Nom et postnom (ou prénom)" className="min-w-0 flex-1" value={text} maxLength={100} onChange={event => { setText(event.target.value); setSelected(null); setSearch(''); }} placeholder="Ex. Kabeya Mbuyi" hint="Saisissez au moins deux mots. Les comptes déjà parrainés ne sont pas proposés." />
        <Button type="submit" disabled={!canSearch || isFetching}><Search size={16} aria-hidden />Rechercher</Button>
      </form>
      {isFetching && <p role="status" className="text-sm text-muted">Recherche…</p>}{error && <Alert>{requestError(error)}</Alert>}
      {currentData && search && !error && <>
        {!currentData.items.length && <p className="text-sm text-muted">Aucun compte disponible avec ces noms. Vérifiez l’orthographe ; un compte déjà parrainé ne peut pas être réattribué.</p>}
        <ul className="divide-y divide-line">{currentData.items.map(user => <li key={user.userId} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <p className="text-sm font-semibold">{user.firstName} {user.lastName}<span className="mt-1 block text-xs font-normal text-muted">Inscrit le {longDay(user.createdAt)}</span></p><Button variant="secondary" onClick={() => setSelected(user)}>Sélectionner</Button>
        </li>)}</ul>
        {(page > 1 || currentData.hasMore) && <div className="flex items-center gap-3"><Button variant="secondary" disabled={page === 1 || isFetching} onClick={() => { setPage(page - 1); setSelected(null); }}>Précédent</Button><span>Page {page}</span><Button variant="secondary" disabled={!currentData.hasMore || isFetching} onClick={() => { setPage(page + 1); setSelected(null); }}>Suivant</Button></div>}
      </>}
      {selected && <div className="border-t border-line pt-3"><p className="mb-2 text-sm font-medium">Compte sélectionné : {selected.firstName} {selected.lastName}</p><FieldRequestForm key={selected.userId} organizationId={organizationId} kind="REFERRAL_CLAIM" target={selected} onSent={() => { setSelected(null); setOpen(false); setHistory(true); }} /></div>}
    </div>}
    <Button variant="ghost" className="mt-2 px-0" onClick={() => setHistory(!history)}>{history ? 'Masquer mes demandes' : 'Suivre mes demandes'}</Button>
    {history && <RequestHistory organizationId={organizationId} kind="REFERRAL_CLAIM" />}
  </div>;
}

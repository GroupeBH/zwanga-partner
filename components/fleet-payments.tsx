'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Alert, Button, TextField } from './ui';
import { ContractStatusChip, Fact, Plate, Retry } from './registry-ui';
import { useDecideFleetPaymentMutation, useFleetContractsQuery, useFleetPaymentsQuery } from '@/lib/api/fleet-payments';
import { PAYMENT_STATUS, contractAmount, formatDate, formatDay, formatFc } from '@/lib/fleet-registry';

/**
 * Versements d'un contrat, déclarés par le conducteur hors Zwanga. Seule une confirmation explicite
 * de la flotte les compte comme reçus ; un refus exige un motif. Le serveur reste l'autorité.
 */
export function Receipts({ organizationId, id, canConfirm }: { organizationId: string; id: string; canConfirm: boolean }) {
  const [before, setBefore] = useState<string>();
  const q = useFleetPaymentsQuery({ organizationId, id, before }, { refetchOnMountOrArgChange: true });
  // Une réponse d'un autre contrat (navigation rapide) n'est jamais affichée ni décidée ici.
  const data = q.currentData?.assignment.id === id ? q.currentData : undefined;
  const [decide] = useDecideFleetPaymentMutation();
  const [choice, setChoice] = useState<{ id: string; confirm: boolean } | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const lock = useRef(false);

  const submit = async () => {
    if (!choice || !canConfirm || lock.current || (!choice.confirm && note.trim().length < 3)) return;
    lock.current = true;
    setBusy(true);
    setMessage('');
    try {
      await decide({ organizationId, id, paymentId: choice.id, confirm: choice.confirm, ...(!choice.confirm ? { note: note.trim() } : {}) }).unwrap();
      setChoice(null);
      setNote('');
      setMessage('Décision enregistrée.');
    } catch (e) {
      const text = (e as { data?: { message?: unknown } })?.data?.message;
      setMessage(typeof text === 'string' ? text : 'Résultat non confirmé. Actualisez ou réessayez la même décision.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  return (
    <section className="flex flex-col gap-3" aria-label="Versements déclarés">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Versements déclarés</h2>
        <Button variant="ghost" disabled={busy || q.isFetching} onClick={() => q.refetch()}>Actualiser</Button>
      </div>
      {q.isError && <Alert>Versements indisponibles.</Alert>}
      {data && (
        <>
          {!data.items.length && <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">Aucun versement déclaré pour ce contrat. Le conducteur déclare chaque versement dans l’application Zwanga.</p>}
          {data.items.length > 0 && (
            <ul className="flex flex-col gap-3">
              {data.items.map((p) => (
                <li key={p.id} className={clsx('flex flex-col gap-2 rounded-2xl border bg-surface p-4', p.status === 'DECLARED' ? 'border-warning-ink/30' : 'border-line')}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <span className="flex flex-col">
                      <strong className="text-lg tabular-nums">{formatFc(p.amountMinor)}</strong>
                      <span className="text-sm text-muted">{'Versé le ' + formatDay(p.paidOn) + ' · ' + p.periodLabel}</span>
                    </span>
                    <span className={clsx('inline-flex w-fit shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-medium', PAYMENT_STATUS[p.status].tone)}>{PAYMENT_STATUS[p.status].label}</span>
                  </div>
                  <p className="text-sm text-muted">{'Référence : ' + p.reference}</p>
                  {p.decisionNote && <p className="text-sm">{'Motif : ' + p.decisionNote}</p>}
                  {canConfirm && p.status === 'DECLARED' && choice?.id !== p.id && (
                    <div className="flex flex-wrap gap-2">
                      <Button disabled={busy} onClick={() => { setChoice({ id: p.id, confirm: true }); setNote(''); }}>Confirmer la réception</Button>
                      <Button variant="secondary" disabled={busy} onClick={() => { setChoice({ id: p.id, confirm: false }); setNote(''); }}>Refuser</Button>
                    </div>
                  )}
                  {canConfirm && p.status === 'DECLARED' && choice?.id === p.id && (
                    <div className="flex flex-col gap-3 rounded-xl bg-canvas p-3" role="group" aria-label="Confirmation du versement">
                      <p className="text-sm font-medium">{choice.confirm ? 'Confirmez uniquement si vous avez réellement reçu ' + formatFc(p.amountMinor) + '.' : 'Pourquoi ce versement est-il refusé ? Le conducteur verra ce motif.'}</p>
                      {!choice.confirm && <TextField label="Motif du refus" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} disabled={busy} />}
                      <div className="flex flex-wrap gap-2">
                        <Button disabled={busy || (!choice.confirm && note.trim().length < 3)} onClick={() => void submit()}>{choice.confirm ? 'Oui, montant reçu' : 'Enregistrer le refus'}</Button>
                        <Button variant="ghost" disabled={busy} onClick={() => setChoice(null)}>Retour</Button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            {!!data.nextCursor && <Button variant="secondary" disabled={busy} onClick={() => { setBefore(data.nextCursor ?? undefined); setChoice(null); }}>Versements précédents</Button>}
            {!!before && <Button variant="ghost" disabled={busy} onClick={() => { setBefore(undefined); setChoice(null); }}>Plus récents</Button>}
          </div>
        </>
      )}
      {!!message && <Alert tone="info">{message}</Alert>}
    </section>
  );
}

/** Fiche d'un contrat du registre : conditions acceptées, totaux et versements à rapprocher. */
export function RegistryContractDetail({ organizationId, assignmentId, canConfirm }: { organizationId: string; assignmentId: string; canConfirm: boolean }) {
  const payments = useFleetPaymentsQuery({ organizationId, id: assignmentId }, { refetchOnMountOrArgChange: true });
  const contracts = useFleetContractsQuery({ organizationId });
  const data = payments.currentData?.assignment.id === assignmentId ? payments.currentData : undefined;
  const listed = contracts.data?.items.find((contract) => contract.id === assignmentId);
  const back = <Link href={`/o/${organizationId}/chauffeurs`} className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline"><ArrowLeft size={16} aria-hidden />Chauffeurs</Link>;

  if (payments.isLoading) return <main className="flex flex-col gap-4">{back}<p className="text-sm text-muted">Chargement…</p></main>;
  if (payments.error && !data) return <main className="flex flex-col gap-4">{back}<Retry message="Contrat introuvable ou indisponible." onRetry={() => payments.refetch()} /></main>;
  if (!data) return null;
  const contract = data.assignment;
  const pending = BigInt(data.declaredMinor || '0') > 0n;

  return (
    <main className="flex flex-col gap-6">
      {back}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{listed?.driverName ?? (contract.status === 'PENDING' ? 'Conducteur invité' : 'Contrat du véhicule')}</h1>
          <span className="flex flex-wrap items-center gap-2 text-muted"><Plate value={contract.plate} /> {contract.brand} {contract.model}</span>
        </div>
        <ContractStatusChip status={contract.status} />
      </header>
      {pending && canConfirm && <Alert tone="warning">{`${formatFc(data.declaredMinor)} déclarés attendent votre confirmation. Vérifiez votre caisse ou votre compte mobile money avant de confirmer.`}</Alert>}
      <dl className="grid grid-cols-2 gap-3 rounded-2xl border border-line bg-surface p-4 sm:grid-cols-4">
        <Fact label="Forfait">{contractAmount(contract)}</Fact>
        <Fact label="Reçu à ce jour"><span className="tabular-nums">{formatFc(data.confirmedMinor)}</span></Fact>
        <Fact label="Déclaré, à confirmer"><span className="tabular-nums">{formatFc(data.declaredMinor)}</span></Fact>
        <Fact label="Proposé le">{formatDate(listed?.requestedAt)}</Fact>
      </dl>
      <details className="rounded-2xl border border-line bg-surface px-4 py-3 text-sm" open={contract.status === 'PENDING'}>
        <summary className="cursor-pointer font-medium">Conditions acceptées par le conducteur</summary>
        <p className="mt-2 whitespace-pre-wrap text-muted">{contract.terms}</p>
      </details>
      {contract.periodicAmountMinor == null
        ? <Alert tone="info">Ce contrat a été conclu sans montant périodique : aucun versement ne peut y être déclaré.</Alert>
        : <Receipts key={organizationId + ':' + assignmentId} organizationId={organizationId} id={assignmentId} canConfirm={canConfirm} />}
      <p className="text-xs text-muted">Seuls les versements que vous confirmez comptent comme reçus. Zwanga ne calcule ni retard ni pénalité et ne débite pas le solde du conducteur.</p>
    </main>
  );
}

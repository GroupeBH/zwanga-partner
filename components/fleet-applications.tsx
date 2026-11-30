'use client';

import { useRef, useState } from 'react';
import { Alert, Button, TextField } from './ui';
import { Sheet } from './sheet';
import { Retry } from './registry-ui';
import { formatDate, serverMessage } from '@/lib/fleet-registry';
import { useFleetApplicationsQuery, useReviewFleetApplicationMutation, type ApplicationStatus, type FleetApplication } from '@/lib/api/fleet-applications';

const labels: Record<ApplicationStatus, string> = { PENDING: 'En attente', ACCEPTED: 'Acceptée', REJECTED: 'Refusée', WITHDRAWN: 'Retirée' };

export function FleetApplications({ organizationId, canReview }: { organizationId: string; canReview: boolean }) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<ApplicationStatus | ''>('PENDING');
  const q = useFleetApplicationsQuery({ organizationId, page, status: status || undefined }, { refetchOnMountOrArgChange: true });
  const [review, { isLoading: saving }] = useReviewFleetApplicationMutation();
  const [decision, setDecision] = useState<{ application: FleetApplication; status: 'ACCEPTED' | 'REJECTED' } | null>(null);
  const [note, setNote] = useState('');
  const [failure, setFailure] = useState('');
  const lock = useRef(false);
  async function submit() {
    if (!decision || !canReview || lock.current) return;
    lock.current = true; setFailure('');
    try {
      await review({ organizationId, id: decision.application.id, status: decision.status, note: note.trim() }).unwrap();
      setDecision(null);
    } catch (e) { setFailure(serverMessage(e)); }
    finally { lock.current = false; }
  }
  return <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">Candidatures de chauffeurs</h2>
      <Button variant="secondary" disabled={q.isFetching} onClick={() => q.refetch()}>Actualiser</Button>
    </div>
    <p className="text-sm text-muted">Acceptez une candidature, puis proposez un véhicule lorsque le conducteur et son véhicule sont vérifiés par Zwanga.</p>
    <label className="text-sm font-medium">Statut
      <select value={status} onChange={e => { setStatus(e.target.value as ApplicationStatus | ''); setPage(1); }} className="ml-3 min-h-11 rounded-xl border border-line bg-surface px-3">
        <option value="">Tous</option>{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </label>
    {q.isFetching && <p className="text-sm text-muted">Chargement…</p>}
    {q.error && <Retry message="Impossible de charger les candidatures." onRetry={() => q.refetch()} />}
    {q.currentData?.items.length === 0 && <p className="text-sm text-muted">Aucune candidature dans ce filtre.</p>}
    {q.currentData?.items.map(a => <article key={a.id} className="flex flex-col gap-2 border-t border-line pt-4">
      <div className="flex flex-wrap justify-between gap-2"><h3 className="font-medium">{a.firstName} {a.lastName}</h3><span className="text-sm text-muted">{labels[a.status]} · {formatDate(a.createdAt)}</span></div>
      <p className="text-sm text-muted">{a.phone} · {a.applicantActive ? a.isDriver ? 'Profil conducteur' : 'Profil à compléter avant affectation' : 'Compte désactivé'}</p>
      <p className="whitespace-pre-wrap break-words text-sm">{a.message}</p>
      {a.decisionNote && <p className="text-sm text-muted">Votre réponse : {a.decisionNote}</p>}
      {canReview && a.status === 'PENDING' && <div className="flex gap-2">
        <Button disabled={saving || !a.applicantActive} onClick={() => { setDecision({ application: a, status: 'ACCEPTED' }); setNote(''); setFailure(''); }}>Accepter</Button>
        <Button variant="secondary" disabled={saving} onClick={() => { setDecision({ application: a, status: 'REJECTED' }); setNote(''); setFailure(''); }}>Refuser</Button>
      </div>}
    </article>)}
    {q.currentData && <div className="flex items-center gap-3 text-sm">
      <Button variant="secondary" disabled={page <= 1 || q.isFetching} onClick={() => setPage(page - 1)}>Précédent</Button>
      <span>{q.currentData.total} candidature(s) · page {page}</span>
      <Button variant="secondary" disabled={page * q.currentData.limit >= q.currentData.total || q.isFetching} onClick={() => setPage(page + 1)}>Suivant</Button>
    </div>}
    <Sheet open={!!decision} onClose={() => setDecision(null)} busy={saving} title={decision?.status === 'ACCEPTED' ? 'Accepter la candidature ?' : 'Refuser la candidature ?'} description="La réponse sera visible dans l’application. Aucun véhicule n’est affecté et aucun montant n’est prélevé à cette étape.">
      <div className="flex flex-col gap-3">
        {failure && <Alert>{failure}</Alert>}
        <TextField label="Message au candidat (facultatif)" value={note} onChange={e => setNote(e.target.value)} maxLength={1000} />
        <Button disabled={saving || !canReview} onClick={() => void submit()}>{saving ? 'Envoi…' : 'Confirmer la réponse'}</Button>
      </div>
    </Sheet>
  </section>;
}

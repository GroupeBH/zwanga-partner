'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, Check, ChevronRight, FileText, ShieldCheck, UserRoundPlus } from 'lucide-react';
import { Alert, Button, TextField, buttonClass } from '@/components/ui';
import { Sheet } from '@/components/sheet';
import { ContractStatusChip, Fact, Plate, RegistryScope, RegistryStateChip, Retry, canAssignRegistry, canManageRegistry } from '@/components/registry-ui';
import { useCloseRegistryAssignmentMutation, useFleetRegistryQuery, useRegistryAssignmentMutation, useRegistryStateMutation, type RegistryVehicle } from '@/lib/api/fleet-registry';
import { useFleetContractsQuery } from '@/lib/api/fleet-payments';
import { useFleetApplicationsQuery } from '@/lib/api/fleet-applications';
import type { Capabilities } from '@/lib/api/types';
import {
  PERIOD, REGISTRY_STATE, contractAmount, formatDate, isUuid, parseFc, registryState, serverMessage, termsTemplate, type PaymentPeriod,
} from '@/lib/fleet-registry';

const TERMS_MIN = 20;
const TERMS_MAX = 6000;

function Steps({ vehicle }: { vehicle: RegistryVehicle }) {
  const steps = [
    { label: 'Enregistré', done: true, detail: formatDate(vehicle.createdAt) },
    { label: 'Contrôlé par Zwanga', done: Boolean(vehicle.verifiedAt), detail: vehicle.verifiedAt ? formatDate(vehicle.verifiedAt) : 'en cours' },
    { label: 'Contrat accepté', done: vehicle.assignmentStatus === 'ACTIVE', detail: vehicle.assignmentStatus === 'PENDING' ? 'accord attendu' : vehicle.assignmentStatus === 'ACTIVE' ? 'en service' : 'à proposer' },
  ];
  return (
    <ol className="grid gap-3 sm:grid-cols-3" aria-label="Étapes du véhicule">
      {steps.map((step, index) => (
        <li key={step.label} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3">
          <span aria-hidden className={clsx('flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold', step.done ? 'bg-brand-700 text-white' : 'bg-canvas text-muted')}>
            {step.done ? <Check size={15} /> : index + 1}
          </span>
          <span className="flex flex-col">
            <span className="text-sm font-medium">{step.label}</span>
            <span className="text-xs text-muted">{step.detail}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function AssignSheet({ open, onClose, organizationId, vehicle }: { open: boolean; onClose: (sent?: boolean) => void; organizationId: string; vehicle: RegistryVehicle }) {
  const [assign, { isLoading }] = useRegistryAssignmentMutation();
  const [driverId, setDriverId] = useState('');
  const [candidatePage, setCandidatePage] = useState(1);
  const candidates = useFleetApplicationsQuery({ organizationId, status: 'ACCEPTED', page: candidatePage }, { skip: !open, refetchOnMountOrArgChange: true });
  const [amount, setAmount] = useState('');
  const [period, setPeriod] = useState<PaymentPeriod>('WEEKLY');
  const [terms, setTerms] = useState('');
  const [touched, setTouched] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const lock = useRef(false);
  const amountMinor = parseFc(amount);
  const driverError = touched && !isUuid(driverId) ? 'Collez l’identifiant complet transmis par Zwanga (36 caractères).' : null;
  const amountError = touched && amountMinor === null ? 'Indiquez un montant entier en FC, par exemple 40000.' : null;
  const termsError = touched && terms.trim().length < TERMS_MIN ? `Précisez les conditions (${TERMS_MIN} caractères au moins).` : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (lock.current || !isUuid(driverId) || amountMinor === null || terms.trim().length < TERMS_MIN) return;
    lock.current = true;
    setFailure(null);
    try {
      await assign({ organizationId, vehicleId: vehicle.id, driverId: driverId.trim().toLowerCase(), terms: terms.trim(), periodicAmountMinor: amountMinor, paymentPeriod: period }).unwrap();
      onClose(true);
    } catch (problem) {
      setFailure(serverMessage(problem, 'Invitation non confirmée. Actualisez le véhicule avant de réessayer.'));
    } finally {
      lock.current = false;
    }
  }

  return (
    <Sheet open={open} onClose={() => onClose()} busy={isLoading} title={`Proposer un contrat · ${vehicle.plate}`}
      description="Le conducteur reçoit ces conditions dans l’application Zwanga (Services → Flottes) et doit les accepter. Rien n’est prélevé automatiquement.">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        {failure && <Alert>{failure}</Alert>}
        {candidates.error && <Retry message="Impossible de charger les candidats acceptés." onRetry={() => candidates.refetch()} />}
        {!!candidates.currentData?.items.length && <div className="flex flex-col gap-2">
          <label className="text-sm font-medium">Choisir un candidat accepté
            <select value={candidates.currentData.items.some(a => a.userId === driverId) ? driverId : ''} onChange={e => setDriverId(e.target.value)} className="mt-1 min-h-12 w-full rounded-xl border border-line bg-surface px-3">
              <option value="">Sélectionner</option>
              {candidates.currentData.items.map(a => <option key={a.id} value={a.userId} disabled={!a.applicantActive}>{a.firstName} {a.lastName}{!a.applicantActive ? ' — désactivé' : ''}</option>)}
            </select>
          </label>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" disabled={candidatePage <= 1 || candidates.isFetching} onClick={() => setCandidatePage(candidatePage - 1)}>Candidats précédents</Button>
            <Button type="button" variant="secondary" disabled={candidatePage * candidates.currentData.limit >= candidates.currentData.total || candidates.isFetching} onClick={() => setCandidatePage(candidatePage + 1)}>Candidats suivants</Button>
          </div>
        </div>}
        <TextField label="Identifiant Zwanga du conducteur" value={driverId} onChange={(event) => setDriverId(event.target.value)} error={driverError}
          hint="Transmis par Zwanga lors du contrôle du véhicule. Seul le conducteur titulaire de ce véhicule dans l’application peut l’accepter."
          autoComplete="off" spellCheck={false} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" className="[&_input]:font-mono [&_input]:text-sm" />
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">Forfait versé par le conducteur</legend>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Périodicité">
            {(Object.keys(PERIOD) as PaymentPeriod[]).map((key) => (
              <label key={key} className={clsx('flex min-h-11 cursor-pointer items-center justify-center rounded-xl border px-2 text-sm font-medium', period === key ? 'border-brand-700 bg-brand-50 text-brand-800' : 'border-line bg-surface')}>
                <input type="radio" name="period" value={key} checked={period === key} onChange={() => setPeriod(key)} className="sr-only" />
                {PERIOD[key].label}
              </label>
            ))}
          </div>
          <TextField label={`Montant ${PERIOD[period].adverb} (FC)`} value={amount} onChange={(event) => setAmount(event.target.value)} error={amountError}
            inputMode="numeric" autoComplete="off" placeholder="40000" />
        </fieldset>
        <div className="flex flex-col gap-1">
          <div className="flex items-end justify-between gap-2">
            <label htmlFor="registry-terms" className="text-sm font-medium">Conditions du contrat</label>
            <button type="button" className="text-sm font-semibold text-brand-700 hover:underline" onClick={() => setTerms(termsTemplate(amountMinor, period))}>Remplir avec un modèle</button>
          </div>
          <textarea id="registry-terms" value={terms} onChange={(event) => setTerms(event.target.value)} maxLength={TERMS_MAX} rows={7}
            aria-invalid={termsError ? true : undefined} aria-describedby="registry-terms-hint"
            className={clsx('min-h-40 w-full rounded-xl border bg-surface px-3 py-3 text-sm leading-relaxed outline-none focus:border-accent-600', termsError ? 'border-danger' : 'border-line')} />
          <p id="registry-terms-hint" className={clsx('text-xs', termsError ? 'font-medium text-danger' : 'text-muted')}>
            {termsError ?? `Jour et heure du versement, périodes couvertes, carburant, entretien, fin du contrat. ${terms.trim().length}/${TERMS_MAX}`}
          </p>
        </div>
        <p className="rounded-xl bg-canvas px-3 py-2 text-xs text-muted">
          {amountMinor ? `Le conducteur s’engage à verser ${contractAmount({ periodicAmountMinor: amountMinor, paymentPeriod: period })}. ` : ''}
          Il paie hors Zwanga puis déclare chaque versement ; vous confirmez ce que vous avez reçu. Zwanga ne calcule ni retard ni pénalité.
        </p>
        <Button type="submit" disabled={isLoading} className="w-full">{isLoading ? 'Envoi…' : 'Envoyer l’invitation'}</Button>
      </form>
    </Sheet>
  );
}

/** Fiche d'un véhicule du registre réel. L'API n'a pas de lecture unitaire : il est lu dans la liste de la flotte. */
export function RegistryVehicleDetail({ organizationId, vehicleId, capabilities }: { organizationId: string; vehicleId: string; capabilities: Capabilities }) {
  const params = useSearchParams();
  const registry = useFleetRegistryQuery(organizationId, { refetchOnMountOrArgChange: 30 });
  const contracts = useFleetContractsQuery({ organizationId }, { refetchOnMountOrArgChange: 30 });
  const [close, { isLoading: closing }] = useCloseRegistryAssignmentMutation();
  const [setState, { isLoading: switching }] = useRegistryStateMutation();
  const [assigning, setAssigning] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'info' | 'danger'; text: string } | null>(params.get('nouveau') === '1' ? { tone: 'info', text: 'Véhicule enregistré. Zwanga contrôle ses pièces, puis vous pourrez proposer un contrat à son conducteur.' } : null);
  const lock = useRef(false);
  const manage = canManageRegistry(capabilities);
  const canAssign = canAssignRegistry(capabilities);

  const vehicle = registry.data?.items.find((item) => item.id === vehicleId);
  const back = <Link href={`/o/${organizationId}/vehicules`} className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline"><ArrowLeft size={16} aria-hidden />Véhicules</Link>;

  if (registry.isLoading) return <main className="flex flex-col gap-4">{back}<p className="text-sm text-muted">Chargement…</p></main>;
  if (registry.error) return <main className="flex flex-col gap-4">{back}<Retry message="Impossible de charger ce véhicule." onRetry={() => registry.refetch()} /></main>;
  if (!vehicle) return <main className="flex flex-col gap-4">{back}<Alert>Ce véhicule n’appartient pas à cette flotte, ou il ne figure pas parmi les {registry.data?.limit ?? 100} plus récents.</Alert></main>;

  const state = registryState(vehicle);
  const history = (contracts.data?.items ?? []).filter((contract) => contract.plate === vehicle.plate);
  const openContract = history.find((contract) => contract.id === vehicle.assignmentId);

  async function run(action: () => Promise<unknown>, success: string) {
    if (lock.current) return;
    lock.current = true;
    setNotice(null);
    try {
      await action();
      setNotice({ tone: 'info', text: success });
    } catch (problem) {
      setNotice({ tone: 'danger', text: serverMessage(problem) });
    } finally {
      lock.current = false;
    }
  }

  return (
    <main className="flex flex-col gap-6">
      {back}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-2">
          <Plate value={vehicle.plate} large />
          <p className="text-muted">{vehicle.brand} {vehicle.model} · {vehicle.color} · {vehicle.seats} places</p>
        </div>
        <RegistryStateChip state={state} />
      </header>
      {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}
      <Steps vehicle={vehicle} />

      <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4 sm:p-5" aria-labelledby="current-contract">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="current-contract" className="text-lg font-semibold">{vehicle.assignmentId ? 'Contrat en cours' : 'Conducteur'}</h2>
            <p className="text-sm text-muted">{REGISTRY_STATE[state].help}</p>
          </div>
          {vehicle.assignmentStatus && <ContractStatusChip status={vehicle.assignmentStatus} />}
        </div>

        {state === 'REVIEW' && (
          <p className="flex gap-3 rounded-xl bg-warning-bg px-3 py-3 text-sm text-warning-ink">
            <ShieldCheck size={18} aria-hidden className="mt-0.5 shrink-0" />
            Zwanga vérifie la carte rose, l’assurance et vos droits sur ce véhicule, puis le rattache au véhicule enregistré par son conducteur dans l’application. Vous pourrez ensuite lui proposer un contrat.
          </p>
        )}

        {vehicle.assignmentId && (
          <dl className="grid gap-4 sm:grid-cols-3">
            <Fact label="Conducteur">{vehicle.driverName ?? (vehicle.assignmentStatus === 'PENDING' ? 'Invité, accord attendu' : 'Conducteur sous contrat')}</Fact>
            <Fact label="Forfait">{openContract ? contractAmount(openContract) : '—'}</Fact>
            <Fact label="Proposé le">{openContract?.requestedAt ? formatDate(openContract.requestedAt) : '—'}</Fact>
          </dl>
        )}
        {vehicle.terms && (
          <details className="rounded-xl bg-canvas px-3 py-2 text-sm">
            <summary className="cursor-pointer font-medium">Conditions proposées</summary>
            <p className="mt-2 whitespace-pre-wrap text-muted">{vehicle.terms}</p>
          </details>
        )}

        <div className="flex flex-wrap gap-2">
          {vehicle.assignmentStatus === 'ACTIVE' && (
            <Link href={`/o/${organizationId}/chauffeurs/${vehicle.assignmentId}`} className={buttonClass('primary')}><FileText size={18} aria-hidden />Versements du contrat</Link>
          )}
          {canAssign && state === 'AVAILABLE' && (
            <Button onClick={() => setAssigning(true)}><UserRoundPlus size={18} aria-hidden />Proposer un contrat</Button>
          )}
          {manage && vehicle.assignmentId && (
            <Button variant="secondary" onClick={() => setConfirmClose(true)}>{vehicle.assignmentStatus === 'PENDING' ? 'Annuler l’invitation' : 'Clôturer le contrat'}</Button>
          )}
          {manage && !vehicle.assignmentId && vehicle.status !== 'SUBMITTED' && (
            <Button variant="ghost" disabled={switching}
              onClick={() => void run(() => setState({ organizationId, vehicleId: vehicle.id, status: vehicle.status === 'PAUSED' ? 'AVAILABLE' : 'PAUSED' }).unwrap(),
                vehicle.status === 'PAUSED' ? 'Le véhicule accepte de nouveau les affectations.' : 'Les nouvelles affectations sont suspendues. Le véhicule reste utilisable dans Zwanga.')}>
              {vehicle.status === 'PAUSED' ? 'Rouvrir aux affectations' : 'Suspendre les affectations'}
            </Button>
          )}
        </div>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="vehicle-history">
        <div className="flex items-end justify-between gap-3">
          <h2 id="vehicle-history" className="text-lg font-semibold">Contrats de ce véhicule</h2>
          <Link href={`/o/${organizationId}/chauffeurs`} className="text-sm font-semibold text-brand-700 hover:underline">Tous les contrats</Link>
        </div>
        {contracts.error && <Retry message="Impossible de charger les contrats." onRetry={() => contracts.refetch()} />}
        {contracts.data && history.length === 0 && <p className="text-sm text-muted">Aucun contrat récent pour ce véhicule.</p>}
        {history.length > 0 && (
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {history.map((contract) => (
              <li key={contract.id}>
                <Link href={`/o/${organizationId}/chauffeurs/${contract.id}`} className="group flex items-center justify-between gap-3 px-4 py-3 hover:bg-canvas">
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-medium">{contract.driverName ?? 'Conducteur invité'}</span>
                    <span className="text-sm text-muted">{contractAmount(contract)} · proposé le {formatDate(contract.requestedAt)}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2"><ContractStatusChip status={contract.status} /><ChevronRight size={18} aria-hidden className="text-muted" /></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <RegistryScope />

      {canAssign && state === 'AVAILABLE' && (
        <AssignSheet key={String(assigning)} open={assigning} organizationId={organizationId} vehicle={vehicle}
          onClose={(sent) => { setAssigning(false); if (sent) setNotice({ tone: 'info', text: 'Invitation envoyée. Le conducteur doit accepter vos conditions dans l’application Zwanga ; le véhicule apparaît « Accord attendu » d’ici là.' }); }} />
      )}
      <Sheet open={confirmClose} onClose={() => setConfirmClose(false)} busy={closing}
        title={vehicle.assignmentStatus === 'PENDING' ? 'Annuler l’invitation ?' : 'Clôturer le contrat ?'}
        description={vehicle.assignmentStatus === 'PENDING'
          ? 'Le conducteur ne pourra plus accepter ces conditions. Vous pourrez proposer un nouveau contrat.'
          : 'Le véhicule redevient disponible. Les versements restent consultables et le conducteur peut encore déclarer un versement en retard. Impossible tant qu’un trajet est prévu ou en cours avec ce véhicule.'}>
        <div className="flex flex-col gap-2 sm:flex-row-reverse">
          <Button disabled={closing} onClick={() => void run(() => close({ organizationId, vehicleId: vehicle.id }).unwrap(),
            vehicle.assignmentStatus === 'PENDING' ? 'Invitation annulée.' : 'Contrat clôturé. Le véhicule est de nouveau disponible.').then(() => setConfirmClose(false))}>
            {closing ? 'Envoi…' : vehicle.assignmentStatus === 'PENDING' ? 'Annuler l’invitation' : 'Clôturer le contrat'}
          </Button>
          <Button variant="secondary" disabled={closing} onClick={() => setConfirmClose(false)}>Garder</Button>
        </div>
      </Sheet>
    </main>
  );
}

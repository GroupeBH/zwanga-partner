'use client';

import Link from 'next/link';
import { useState, type FormEvent, type ReactNode } from 'react';
import clsx from 'clsx';
import { Minus, Plus } from 'lucide-react';
import { Alert, Button, Card, PageHeader, TextField, buttonClass, controlClass } from '@/components/ui';
import { errorCode, useFieldEarningsQuery, useFieldMembersQuery, useFieldOverviewQuery, useFieldReportsQuery, useFieldTeamQuery, useSaveFieldReportMutation, useSessionQuery } from '@/lib/api/api';
import type { Capabilities } from '@/lib/api/types';
import { ReferralShare } from '@/components/referral-share';
import { FieldZonesLive } from '@/components/field-zones-live';

function todayInKinshasa() {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Kinshasa', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${value('year')}-${value('month')}-${value('day')}`;
}

const number = (value: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(value);
const roleLabel: Record<string, string> = { ORG_ADMIN: 'Responsable', FIELD_SUPERVISOR: 'Superviseur', FIELD_AGENT: 'Agent' };

/** En-tête commun aux pages du module terrain. */
export function FieldPageHeader({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <PageHeader eyebrow="Terrain" title={title} description={description} action={action} />;
}

function Retry({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div className="flex flex-wrap items-center gap-3"><Alert>{message}</Alert><Button variant="secondary" onClick={onRetry}>Réessayer</Button></div>;
}

export function FieldZones({ organizationId, capabilities }: { organizationId: string; capabilities: Capabilities }) {
  const teamView = capabilities.permissions.includes('recruits.read_team');
  const { data, error, isLoading, refetch } = useFieldOverviewQuery(organizationId, { refetchOnFocus: true });
  const { data: team, error: teamError, refetch: reloadTeam } = useFieldTeamQuery(organizationId, { skip: !teamView, refetchOnFocus: true });
  const zones = data?.zones ?? [];
  const members = team?.members.filter((member) => member.role !== 'ORG_ADMIN') ?? [];

  return (
    <main className="flex flex-col gap-8">
      <FieldPageHeader title="Zones affectées" description="Votre périmètre de 5 kilomètres et vos conducteurs présents dans la zone." />

      <FieldZonesLive key={organizationId} organizationId={organizationId} />

      <section aria-labelledby="my-zones-title">
        <h2 id="my-zones-title" className="text-lg font-semibold">Mes zones</h2>
        {isLoading && <p className="mt-3 text-sm text-muted">Chargement…</p>}
        {error && <div className="mt-3"><Retry message="Zones indisponibles." onRetry={() => refetch()} /></div>}
        {data && (zones.length
          ? <ul className="mt-3 flex flex-wrap gap-2">{zones.map((name) => <li key={name} className="rounded-full border border-brand-200 bg-brand-50 px-3 py-1.5 text-sm font-medium text-brand-800">{name}</li>)}</ul>
          : <p className="mt-3 border-y border-line py-6 text-sm text-muted">Aucune zone affectée pour le moment. Votre responsable Zwanga peut en définir dans l’administration.</p>)}
      </section>

      {teamView && (
        <section aria-labelledby="team-zones-title">
          <h2 id="team-zones-title" className="text-lg font-semibold">Zones de l’équipe</h2>
          <p className="text-sm text-muted">Répartition du terrain entre les membres.</p>
          {teamError && <div className="mt-3"><Retry message="Équipe indisponible." onRetry={() => reloadTeam()} /></div>}
          {team && (members.length
            ? <ul className="mt-4 divide-y divide-line border-y border-line">{members.map((member) => (
              <li key={member.userId} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,14rem)_1fr] sm:items-center">
                <p className="text-sm"><span className="font-medium">{member.name || 'Sans nom'}</span><span className="ml-2 text-muted">{roleLabel[member.role] ?? member.role}</span></p>
                {member.zones.length
                  ? <ul className="flex flex-wrap gap-1.5">{member.zones.map((name) => <li key={name} className="rounded-full bg-surface px-2.5 py-1 text-xs text-ink">{name}</li>)}</ul>
                  : <p className="text-sm text-muted">Aucune zone</p>}
              </li>
            ))}</ul>
            : <p className="mt-3 text-sm text-muted">Aucun membre terrain dans l’équipe.</p>)}
        </section>
      )}
    </main>
  );
}

export function FieldReferral({ organizationId }: { organizationId: string }) {
  const { data: earnings, error, isLoading, refetch } = useFieldEarningsQuery(organizationId, { pollingInterval: 60_000, refetchOnFocus: true });

  return (
    <main className="flex flex-col gap-8">
      <FieldPageHeader title="Parrainage" description="Votre lien à partager et le solde réel de votre compte dans le programme de parrainage Zwanga." />
      <ReferralShare />
      {isLoading && <p className="text-sm text-muted">Chargement…</p>}
      {error && <Retry message="Revenus indisponibles." onRetry={() => refetch()} />}
      {earnings && (
        <dl className="grid gap-3 sm:grid-cols-3">
          <Card><dt className="text-sm text-muted">Disponible</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{number(earnings.balances.availableAmount)} {earnings.balances.payoutCurrency}</dd><p className="mt-1 text-xs text-muted">{number(earnings.balances.availableTokens)} jetons</p></Card>
          <Card><dt className="text-sm text-muted">En attente</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{number(earnings.balances.pendingTokens)} jetons</dd></Card>
          <Card><dt className="text-sm text-muted">Parrainages directs</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{number(earnings.referralCount)}</dd></Card>
        </dl>
      )}
      <Link href={`/o/${organizationId}/terrain`} className={buttonClass('secondary', 'w-fit')}>Voir ce que rapporte chaque filleul</Link>
      <p className="text-sm text-muted">Vos gains viennent des abonnements payés par vos filleuls et des réservations qu’ils paient comme passagers. Seuls les parrainages enregistrés par le programme Zwanga sont comptés.</p>
    </main>
  );
}

export function FieldReports({ organizationId, capabilities }: { organizationId: string; capabilities: Capabilities }) {
  const [reportDate, setReportDate] = useState(todayInKinshasa);
  const [contactsCount, setContactsCount] = useState('0');
  const [zone, setZone] = useState('');
  const [summary, setSummary] = useState('');
  const [obstacles, setObstacles] = useState('');
  const [saved, setSaved] = useState(false);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const { data: overview } = useFieldOverviewQuery(organizationId);
  const { data: reports, error: reportsError, isLoading, refetch: reloadReports } = useFieldReportsQuery(organizationId, { pollingInterval: 60_000, refetchOnFocus: true });
  const [saveReport, { isLoading: saving, error: saveError }] = useSaveFieldReportMutation();
  const teamView = capabilities.permissions.includes('recruits.read_team');
  const canReport = capabilities.permissions.includes('issues.create');
  const { data: session } = useSessionQuery();
  const { data: members } = useFieldMembersQuery(organizationId, { skip: !teamView });
  const memberNames = new Map((members?.items ?? []).map((member) => [member.userId, member.name || member.phone || member.userId]));
  const zones = overview?.zones ?? [];
  const userId = session?.identity.userId;
  const existing = reports?.items.find((report) => report.agentId === userId && report.reportDate === reportDate);
  const count = Number(contactsCount);
  const today = todayInKinshasa();

  // Un rapport existe déjà pour ce jour : on le reprend pour le corriger plutôt que de repartir de zéro.
  const loadKey = `${reportDate}:${existing?.updatedAt ?? 'new'}`;
  if (reports && userId && loadedFor !== loadKey) {
    setLoadedFor(loadKey);
    setContactsCount(String(existing?.contactsCount ?? 0));
    setZone(existing?.zone ?? '');
    setSummary(existing?.summary ?? '');
    setObstacles(existing?.obstacles ?? '');
  }

  function changeCount(next: number) {
    setContactsCount(String(Math.min(100000, Math.max(0, next))));
    setSaved(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    if (!Number.isInteger(count) || count < 0) return;
    const result = await saveReport({ organizationId, reportDate, contactsCount: count, zone: zone.trim() || undefined, summary: summary.trim(), obstacles: obstacles.trim() || undefined });
    if ('data' in result) setSaved(true);
  }

  const dayLabel = (day: string, options: Intl.DateTimeFormatOptions) => new Date(`${day}T12:00:00Z`).toLocaleDateString('fr-FR', { ...options, timeZone: 'UTC' });

  return (
    <main className="flex flex-col gap-8">
      <FieldPageHeader title="Rapports" description="Décrivez les démarches réalisées et les difficultés rencontrées. Un rapport par jour, modifiable." />

      <section aria-labelledby="new-report-title" className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="new-report-title" className="text-lg font-semibold">{reportDate === today ? 'Rapport du jour' : `Rapport du ${dayLabel(reportDate, { day: 'numeric', month: 'long' })}`}</h2>
          {existing && <span className="rounded-full bg-accent-50 px-2.5 py-1 text-xs font-medium text-accent-800">Déjà envoyé · modifiable</span>}
        </div>
        {canReport ? <Card><form onSubmit={submit} className="grid gap-5 sm:grid-cols-2">
          <TextField label="Date" type="date" value={reportDate} max={today} onChange={(event) => { setReportDate(event.target.value || today); setSaved(false); }} required />
          <div className="flex flex-col gap-1">
            <label htmlFor="contacts-count" className="text-sm font-medium">Personnes contactées</label>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => changeCount(count - 1)} disabled={count <= 0} aria-label="Une personne de moins" className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-line bg-surface disabled:opacity-40"><Minus size={20} aria-hidden /></button>
              <input id="contacts-count" type="text" inputMode="numeric" pattern="[0-9]*" value={contactsCount} required
                onChange={(event) => { setContactsCount(event.target.value.replace(/\D/g, '').slice(0, 6)); setSaved(false); }}
                className="min-h-12 w-full min-w-0 rounded-xl border border-line bg-surface px-3 text-center text-lg font-semibold tabular-nums outline-none focus:border-accent-600" />
              <button type="button" onClick={() => changeCount(count + 1)} aria-label="Une personne de plus" className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white"><Plus size={20} aria-hidden /></button>
            </div>
          </div>
          <fieldset className="flex flex-col gap-2 sm:col-span-2">
            <legend className="mb-1 text-sm font-medium">Zone travaillée</legend>
            {zones.length ? (
              <div className="flex flex-wrap gap-2">
                {['', ...zones].map((name) => (
                  <label key={name || 'none'} className={clsx('flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent-600', zone === name ? 'border-brand-700 bg-brand-700 text-white' : 'border-line bg-surface')}>
                    <input type="radio" name="zone" value={name} checked={zone === name} onChange={() => setZone(name)} className="sr-only" />
                    {name || 'Non précisée'}
                  </label>
                ))}
              </div>
            ) : <input aria-label="Zone travaillée" className={controlClass} value={zone} maxLength={100} onChange={(event) => setZone(event.target.value)} placeholder="Commune ou quartier" />}
          </fieldset>
          <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">Activités du jour
            <textarea className="min-h-32 rounded-xl border border-line bg-surface p-3 text-base font-normal outline-none focus:border-accent-600" value={summary} minLength={10} maxLength={5000} onChange={(event) => { setSummary(event.target.value); setSaved(false); }} required placeholder="Conducteurs rencontrés, inscriptions accompagnées, suivi effectué…" />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2"><span>Difficultés ou besoins <span className="font-normal text-muted">(facultatif)</span></span>
            <textarea className="min-h-24 rounded-xl border border-line bg-surface p-3 text-base font-normal outline-none focus:border-accent-600" value={obstacles} maxLength={5000} onChange={(event) => { setObstacles(event.target.value); setSaved(false); }} />
          </label>
          {saveError && <div className="sm:col-span-2"><Alert>{errorCode(saveError) === 'VALIDATION_FAILED' ? 'Vérifiez la date et le contenu du rapport (10 caractères minimum).' : 'Enregistrement impossible. Vérifiez votre connexion puis réessayez.'}</Alert></div>}
          {saved && <p role="status" className="rounded-xl bg-lime-100 px-4 py-3 text-sm font-medium text-lime-900 sm:col-span-2">Rapport enregistré. Merci !</p>}
          <div className="sm:col-span-2"><Button type="submit" disabled={saving} className="w-full sm:w-auto">{saving ? 'Enregistrement…' : existing ? 'Mettre à jour le rapport' : 'Envoyer le rapport'}</Button></div>
        </form></Card> : <p className="text-sm text-muted">La saisie est indisponible tant que votre espace n’est pas actif.</p>}
      </section>

      <section aria-labelledby="reports-list-title">
        <h2 id="reports-list-title" className="text-lg font-semibold">{teamView ? 'Rapports de l’équipe' : 'Mes rapports récents'}</h2>
        {isLoading && <p className="mt-3 text-sm text-muted">Chargement…</p>}
        {reportsError && <div className="mt-3"><Retry message="Rapports indisponibles." onRetry={() => reloadReports()} /></div>}
        {reports && !reports.items.length && <p className="mt-3 rounded-2xl border border-dashed border-line py-8 text-center text-sm text-muted">Aucun rapport enregistré.</p>}
        {reports && reports.items.length > 0 && (
          <ul className="mt-3 grid gap-3 lg:grid-cols-2">
            {reports.items.map((report) => {
              const mine = report.agentId === userId;
              const body = (
                <>
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">{dayLabel(report.reportDate, { weekday: 'short', day: 'numeric', month: 'short' })}{teamView && !mine ? ` · ${memberNames.get(report.agentId) ?? 'Membre'}` : ''}</span>
                    <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-800">{report.contactsCount} contact{report.contactsCount > 1 ? 's' : ''}</span>
                  </span>
                  {report.zone && <span className="text-xs text-muted">{report.zone}</span>}
                  <span className="line-clamp-3 whitespace-pre-wrap">{report.summary}</span>
                  {report.obstacles && <span className="text-muted">Difficultés : {report.obstacles}</span>}
                </>
              );
              const card = 'flex h-full w-full flex-col gap-1.5 rounded-2xl border border-line bg-surface p-4 text-left text-sm shadow-[0_1px_2px_rgb(31_26_23/0.04)]';
              return (
                <li key={report.id}>
                  {mine && canReport ? (
                    <button type="button" className={clsx(card, 'hover:border-brand-200')} onClick={() => { setReportDate(report.reportDate); setSaved(false); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                      {body}
                      <span className="mt-1 text-xs font-medium text-brand-700">Toucher pour corriger</span>
                    </button>
                  ) : <div className={card}>{body}</div>}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}

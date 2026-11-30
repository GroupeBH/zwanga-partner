'use client';

import clsx from 'clsx';
import { BadgeCheck, CarFront, MapPinned, Phone, ShieldCheck, Target, UserPlus } from 'lucide-react';
import { useT } from '@/components/providers';
import { Alert, Avatar, Button, PageHeader } from '@/components/ui';
import { BarList, ChartCard, StackedBars, SERIES, StatTile, formatCount } from '@/components/charts';
import { useFieldMembersQuery, useFieldOverviewQuery, useFieldReportsQuery, useFieldTeamQuery, useSessionQuery } from '@/lib/api/api';
import type { Capabilities } from '@/lib/api/types';
import { contactsPerAgent, leadsPerAgent, percent } from '@/lib/field-stats';

const ROLE_LABEL: Record<string, string> = { ORG_ADMIN: 'Responsable', FIELD_SUPERVISOR: 'Superviseur', FIELD_AGENT: 'Agent terrain' };
const pct = (value: number | null) => (value === null ? '—' : `${value} %`);

function monthLabel(period: string) {
  const [year, month] = period.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, 15)).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function RoleTag({ role }: { role: string }) {
  return <span className={clsx('inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium', role === 'FIELD_SUPERVISOR' ? 'bg-accent-50 text-accent-800' : 'bg-canvas text-muted')}>{ROLE_LABEL[role] ?? role}</span>;
}

/** « Mon équipe » : identité de l'équipe, objectif collectif, parcours des conducteurs et détail par membre. */
export function FieldTeamPage({ organizationId, capabilities }: { organizationId: string; capabilities: Capabilities }) {
  const { td } = useT();
  const supervisor = capabilities.permissions.includes('recruits.read_team');
  const { data: team, error, isLoading, refetch } = useFieldTeamQuery(organizationId, { pollingInterval: 60_000, refetchOnFocus: true });
  const { data: overview } = useFieldOverviewQuery(organizationId, { refetchOnFocus: true });
  const { data: reports } = useFieldReportsQuery(organizationId, { skip: !supervisor, refetchOnFocus: true });
  const { data: directory } = useFieldMembersQuery(organizationId, { skip: !capabilities.permissions.includes('organization.members.read') });
  const { data: session } = useSessionQuery();

  if (isLoading) return <p className="text-sm text-muted">Chargement de l’équipe…</p>;
  if (error || !team) return <div className="flex flex-wrap items-center gap-3"><Alert>Informations de l’équipe indisponibles.</Alert><Button variant="secondary" onClick={() => refetch()}>Réessayer</Button></div>;

  const perf = team.performance;
  const leads = overview?.leads ?? [];
  const members = team.members.filter((member) => member.role !== 'ORG_ADMIN');
  const phones = new Map((directory?.items ?? []).map((member) => [member.userId, member.phone]));
  const perAgent = supervisor ? overview?.summary
    ? [...new Map([...members.map(member => [member.userId, { agentId: member.userId, inProgress: 0, firstTrip: 0 }] as const),
      ...overview.summary.byAgent.map(row => [row.agentId, row] as const)]).values()]
      .map(row => ({ ...row, name: members.find(member => member.userId === row.agentId)?.name || 'Ancien membre' }))
      .sort((a, b) => b.inProgress + b.firstTrip - (a.inProgress + a.firstTrip) || b.firstTrip - a.firstTrip)
    : leadsPerAgent(leads, members) : [];
  const dossiers = new Map(perAgent.map((row) => [row.agentId, row]));
  const contacts = supervisor ? contactsPerAgent(reports?.items ?? [], new Date(), 14) : new Map<string, number>();
  const zones = new Set(members.flatMap((member) => member.zones));
  const myShare = supervisor ? null : percent(overview?.summary?.mine.stages.contacted ?? leads.filter((lead) => lead.agentId === session?.identity.userId).length, perf.contacted);
  const goal = perf.targetGoal;
  const progress = goal ? Math.min(100, (perf.firstTrips / goal) * 100) : 0;

  return (
    <main className="flex flex-col gap-6">
      <PageHeader eyebrow="Équipe" title="Mon équipe" description="Composition de l’équipe, objectif collectif et avancement des conducteurs démarchés." />

      <section aria-labelledby="team-hero" className="relative overflow-hidden rounded-3xl bg-night p-6 text-night-ink shadow-xl shadow-black/10 sm:p-8">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-24 size-72 rounded-full bg-brand-600/30 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-28 left-1/3 size-64 rounded-full bg-brand-500/10 blur-3xl" />
        <div className="relative grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-white/10 px-2.5 py-1 font-medium">{td(`status.${team.organization.status}`)}</span>
              <span className="rounded-full bg-brand-700 px-2.5 py-1 font-medium capitalize text-white">{monthLabel(perf.period)}</span>
            </div>
            <h2 id="team-hero" className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">{team.organization.displayName}</h2>
            <p className="mt-2 text-sm text-night-muted">{perf.agents} membre{perf.agents > 1 ? 's' : ''} terrain · vous êtes {ROLE_LABEL[team.myRole]?.toLowerCase() ?? team.myRole}</p>
            <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3 text-sm">
              <div><dt className="text-night-muted">Zones couvertes</dt><dd className="mt-0.5 text-lg font-semibold">{zones.size}</dd></div>
              <div><dt className="text-night-muted">Objectifs définis</dt><dd className="mt-0.5 text-lg font-semibold">{perf.targetsDefined} / {perf.agents}</dd></div>
              {myShare !== null && <div><dt className="text-night-muted">Votre contribution</dt><dd className="mt-0.5 text-lg font-semibold">{pct(myShare)}</dd></div>}
            </dl>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur">
            <p className="flex items-center gap-2 text-sm text-night-muted"><Target size={16} aria-hidden />Premiers trajets ce mois</p>
            <p className="mt-2 text-5xl font-semibold tracking-tight">{formatCount(perf.firstTrips)}{goal !== null && <span className="text-2xl font-medium text-night-muted"> / {formatCount(goal)}</span>}</p>
            {goal !== null ? (
              <>
                <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="Progression de l’objectif d’équipe" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={perf.firstTrips}>
                  <div className="h-full rounded-full bg-brand-500" style={{ width: `${progress}%` }} />
                </div>
                <p className="mt-2 text-xs text-night-muted">{Math.round(progress)} % de l’objectif collectif{perf.targetsDefined < perf.agents ? ` · objectif partiel (${perf.targetsDefined}/${perf.agents} membres)` : ''}</p>
              </>
            ) : <p className="mt-3 text-xs text-night-muted">Objectif collectif pas encore défini par Zwanga.</p>}
          </div>
        </div>
      </section>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Démarchés" value={formatCount(perf.contacted)} hint="Depuis le début" icon={<UserPlus size={18} />} />
        <StatTile label="Inscrits" value={formatCount(perf.registered)} hint={`${pct(percent(perf.registered, perf.contacted))} des démarchés`} icon={<BadgeCheck size={18} />} />
        <StatTile label="Identité validée" value={formatCount(perf.kycApproved)} hint={`${pct(percent(perf.kycApproved, perf.contacted))} des démarchés`} icon={<ShieldCheck size={18} />} />
        <StatTile label="Prêts à conduire" value={formatCount(perf.readyToDrive)} hint={`${pct(percent(perf.readyToDrive, perf.contacted))} des démarchés`} icon={<CarFront size={18} />} />
      </dl>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Parcours cumulé de l’équipe" subtitle="Étapes atteintes, en part des démarchés">
          {perf.contacted
            ? <BarList label="Étapes atteintes par l’équipe" max={perf.contacted} bars={[
              { key: 'contacted', label: 'Démarchés', value: perf.contacted },
              { key: 'registered', label: 'Inscrits', value: perf.registered, note: pct(percent(perf.registered, perf.contacted)) },
              { key: 'kycApproved', label: 'Identité validée', value: perf.kycApproved, note: pct(percent(perf.kycApproved, perf.contacted)) },
              { key: 'readyToDrive', label: 'Prêts à conduire', value: perf.readyToDrive, note: pct(percent(perf.readyToDrive, perf.contacted)) },
            ]} />
            : <p className="py-6 text-sm text-muted">L’équipe n’a encore démarché aucun conducteur.</p>}
        </ChartCard>
        {supervisor ? (
          <ChartCard title="Dossiers par membre" subtitle="Conducteurs démarchés par chaque membre">
            {perAgent.length
              ? <StackedBars label="Dossiers par membre" series={[{ name: 'Premier trajet effectué', color: SERIES.outcome }, { name: 'En cours', color: SERIES.progress }]}
                rows={perAgent.map((row) => ({ key: row.agentId, label: row.name, values: [row.firstTrip, row.inProgress] }))} />
              : <p className="py-6 text-sm text-muted">Aucun membre terrain.</p>}
          </ChartCard>
        ) : (
          <ChartCard title="Zones de l’équipe" subtitle={`${zones.size} zone${zones.size > 1 ? 's' : ''} couverte${zones.size > 1 ? 's' : ''}`}>
            {zones.size
              ? <ul className="flex flex-wrap gap-2">{[...zones].map((zone) => <li key={zone} className="flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1.5 text-sm text-brand-800"><MapPinned size={14} aria-hidden />{zone}</li>)}</ul>
              : <p className="py-6 text-sm text-muted">Aucune zone affectée à l’équipe pour le moment.</p>}
          </ChartCard>
        )}
        {supervisor && (
          <ChartCard title="Personnes contactées par membre" subtitle="14 derniers jours, d’après les rapports journaliers" className="lg:col-span-2">
            {members.length
              ? <BarList label="Personnes contactées par membre" bars={[...members].sort((a, b) => (contacts.get(b.userId) ?? 0) - (contacts.get(a.userId) ?? 0)).map((member) => ({ key: member.userId, label: member.name || 'Sans nom', value: contacts.get(member.userId) ?? 0 }))} />
              : <p className="py-6 text-sm text-muted">Aucun membre terrain.</p>}
          </ChartCard>
        )}
      </div>

      <section aria-labelledby="members-title" className="rounded-2xl border border-line bg-surface shadow-[0_1px_2px_rgb(31_26_23/0.04)]">
        <div className="flex flex-wrap items-end justify-between gap-2 px-5 pb-3 pt-5 sm:px-6">
          <div>
            <h2 id="members-title" className="font-semibold">Membres de l’équipe</h2>
            <p className="text-sm text-muted">{members.length} membre{members.length > 1 ? 's' : ''} · accès gérés par un administrateur Zwanga</p>
          </div>
        </div>

        <table className="hidden w-full text-left text-sm md:table">
          <thead className="border-y border-line bg-canvas/60 text-xs text-muted">
            <tr>
              <th scope="col" className="px-6 py-2.5 font-medium">Membre</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Rôle</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Zones</th>
              {supervisor && <>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Dossiers</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">1er trajet</th>
                <th scope="col" className="px-6 py-2.5 text-right font-medium">Contacts 14 j</th>
              </>}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {members.map((member) => {
              const row = dossiers.get(member.userId);
              const phone = phones.get(member.userId);
              const me = member.userId === session?.identity.userId;
              return (
                <tr key={member.userId} className="hover:bg-canvas/50">
                  <td className="px-6 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={member.name} size="sm" />
                      <div className="min-w-0">
                        <p className="font-medium">{member.name || 'Sans nom'}{me && <span className="ml-1.5 text-xs font-normal text-muted">(vous)</span>}</p>
                        {phone && <a href={`tel:${phone}`} className="flex items-center gap-1 text-xs text-muted hover:text-brand-700"><Phone size={12} aria-hidden />{phone}</a>}
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3"><RoleTag role={member.role} /></td>
                  <td className="px-3 py-3 text-muted">{member.zones.length ? member.zones.join(', ') : '—'}</td>
                  {supervisor && <>
                    <td className="px-3 py-3 text-right tabular-nums">{formatCount((row?.inProgress ?? 0) + (row?.firstTrip ?? 0))}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatCount(row?.firstTrip ?? 0)}</td>
                    <td className="px-6 py-3 text-right tabular-nums">{formatCount(contacts.get(member.userId) ?? 0)}</td>
                  </>}
                </tr>
              );
            })}
          </tbody>
        </table>

        <ul className="divide-y divide-line border-t border-line md:hidden">
          {members.map((member) => {
            const row = dossiers.get(member.userId);
            const phone = phones.get(member.userId);
            return (
              <li key={member.userId} className="flex flex-col gap-2 px-5 py-4">
                <div className="flex items-center gap-3">
                  <Avatar name={member.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{member.name || 'Sans nom'}{member.userId === session?.identity.userId && <span className="ml-1.5 text-xs font-normal text-muted">(vous)</span>}</p>
                    {phone && <a href={`tel:${phone}`} className="text-xs text-muted">{phone}</a>}
                  </div>
                  <RoleTag role={member.role} />
                </div>
                <p className="text-xs text-muted">Zones : {member.zones.length ? member.zones.join(', ') : 'aucune'}</p>
                {supervisor && <p className="text-xs text-muted">{formatCount((row?.inProgress ?? 0) + (row?.firstTrip ?? 0))} dossiers · {formatCount(row?.firstTrip ?? 0)} premier trajet · {formatCount(contacts.get(member.userId) ?? 0)} contacts (14 j)</p>}
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}

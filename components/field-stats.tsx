'use client';

import { useMemo } from 'react';
import { CarFront, MessageSquareText, Target, UserPlus } from 'lucide-react';
import { BarList, ChartCard, ColumnChart, Meter, StatTile, formatCount } from '@/components/charts';
import { useFieldReportsQuery, useSessionQuery } from '@/lib/api/api';
import type { Capabilities, FieldLead, FieldOverview } from '@/lib/api/types';
import { addDays, contactsPerDay, funnel, kinshasaDay, leadsPerWeek, percent, shortDay } from '@/lib/field-stats';

const pct = (value: number | null) => (value === null ? '—' : `${value} %`);

function monthLabel(period: string) {
  const [year, month] = period.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, 15)).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function funnelBars(stages: ReturnType<typeof funnel> | { contacted: number; registered: number; kycApproved: number; readyToDrive: number; firstTrip?: number }) {
  const bars = [
    { key: 'contacted', label: 'Démarchés', value: stages.contacted },
    { key: 'registered', label: 'Inscrits', value: stages.registered },
    { key: 'kycApproved', label: 'Identité validée', value: stages.kycApproved },
    { key: 'readyToDrive', label: 'Prêts à conduire', value: stages.readyToDrive },
    ...(stages.firstTrip === undefined ? [] : [{ key: 'firstTrip', label: 'Premier trajet', value: stages.firstTrip }]),
  ];
  return bars.map((bar, index) => ({ ...bar, note: index === 0 ? undefined : pct(percent(bar.value, stages.contacted)) }));
}

/** Les chiffres de l'utilisateur connecté : ses dossiers, son objectif, ses rapports. */
export function MyPerformance({ organizationId, capabilities, leads, target, summary }: { organizationId: string; capabilities: Capabilities; leads: FieldLead[]; target: FieldOverview['target']; summary?: FieldOverview['summary'] }) {
  const teamView = capabilities.permissions.includes('recruits.read_team');
  const { data: session } = useSessionQuery();
  const { data: reports } = useFieldReportsQuery(organizationId, { pollingInterval: 60_000, refetchOnFocus: true });
  const userId = session?.identity.userId;
  const mine = useMemo(() => (teamView ? leads.filter((lead) => lead.agentId === userId) : leads), [teamView, leads, userId]);

  const now = new Date();
  const stages = summary?.mine.stages ?? funnel(mine);
  const weeks = summary?.mine.weeks ?? leadsPerWeek(mine, now, 8);
  const days = contactsPerDay(reports?.items ?? [], now, 14, userId);
  const contacts = days.reduce((sum, day) => sum + day.contacts, 0);
  const thisWeek = weeks.at(-1)?.count ?? 0;
  const conversion = percent(stages.firstTrip, stages.contacted);

  return (
    <section aria-labelledby="my-stats-title" className="flex flex-col gap-4">
      <div>
        <h2 id="my-stats-title" className="text-lg font-semibold">Mes performances</h2>
        <p className="text-sm text-muted">{teamView ? 'Vos propres dossiers, hors ceux de l’équipe.' : 'Vos dossiers, votre objectif et vos rapports.'}</p>
      </div>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Objectif du mois" value={target ? `${formatCount(target.achieved)} / ${formatCount(target.goal)}` : 'À définir'} hint={target ? `Premiers trajets · ${monthLabel(target.period)}` : 'Fixé par votre responsable Zwanga'} icon={<Target size={18} />}>
          {target && <Meter value={target.achieved} max={target.goal} label="Progression de mon objectif" />}
        </StatTile>
        <StatTile label="Conducteurs démarchés" value={formatCount(stages.contacted)} hint={`${formatCount(thisWeek)} cette semaine`} icon={<UserPlus size={18} />} />
        <StatTile label="Arrivés au premier trajet" value={pct(conversion)} hint={`${formatCount(stages.firstTrip)} sur ${formatCount(stages.contacted)} démarchés`} icon={<CarFront size={18} />} />
        <StatTile label="Personnes contactées" value={formatCount(contacts)} hint="14 derniers jours, d’après vos rapports" icon={<MessageSquareText size={18} />} />
      </dl>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Conducteurs démarchés par semaine" subtitle="8 dernières semaines, semaine en cours à droite">
          <ColumnChart unit="démarché(s)" tableHead={['Semaine du', 'Démarchés']} labelEvery={2}
            columns={weeks.map((week) => ({ key: week.start, label: shortDay(week.start), value: week.count, detail: `Semaine du ${shortDay(week.start)}` }))} />
        </ChartCard>
        <ChartCard title="Mon parcours conducteurs" subtitle="Étapes atteintes par vos démarchés (cumul)">
          {stages.contacted
            ? <BarList label="Étapes atteintes par mes conducteurs" bars={funnelBars(stages)} max={stages.contacted} />
            : <p className="py-6 text-sm text-muted">Aucun conducteur démarché pour le moment.</p>}
        </ChartCard>
        <ChartCard title="Personnes contactées par jour" subtitle={`Du ${shortDay(addDays(kinshasaDay(now), -13))} à aujourd’hui · rapports journaliers`} className="lg:col-span-2">
          <ColumnChart unit="contact(s)" tableHead={['Jour', 'Contacts']} labelEvery={2} height={130}
            columns={days.map((day) => ({ key: day.day, label: shortDay(day.day), value: day.contacts, detail: new Date(`${day.day}T12:00:00Z`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }) }))} />
        </ChartCard>
      </div>
    </section>
  );
}

'use client';

import { CarFront, Gift, Hourglass, Target } from 'lucide-react';
import { ChartCard, ColumnChart, Meter, StatTile, formatCount } from '@/components/charts';
import { useFieldEarningsQuery, useFieldReferralsQuery, useFieldReportsQuery, useSessionQuery } from '@/lib/api/api';
import type { FieldOverview } from '@/lib/api/types';
import { formatTokens } from '@/lib/field-referrals';
import { addDays, contactsPerDay, kinshasaDay, shortDay } from '@/lib/field-stats';

function monthLabel(period: string) {
  const [year, month] = period.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, 15)).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** Les chiffres de l'utilisateur connecté : objectif, filleuls conducteurs et gains de parrainage. */
export function MyPerformance({ organizationId, target }: { organizationId: string; target?: FieldOverview['target'] }) {
  const { data: referrals } = useFieldReferralsQuery({ organizationId, page: 1, limit: 20, filter: 'drivers' });
  const { data: earnings } = useFieldEarningsQuery(organizationId, { pollingInterval: 60_000, refetchOnFocus: true });
  const counts = referrals?.counts;
  const balances = earnings?.balances;

  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatTile label="Objectif du mois" value={target ? `${formatCount(target.achieved)} / ${formatCount(target.goal)}` : 'À définir'} hint={target ? `Premiers trajets · ${monthLabel(target.period)}` : 'Fixé par votre responsable Zwanga'} icon={<Target size={18} />}>
        {target && <Meter value={target.achieved} max={target.goal} label="Progression de mon objectif" />}
      </StatTile>
      <StatTile label="Conducteurs confirmés" value={counts ? formatCount(counts.drivers) : '—'} hint={counts ? `Sur ${formatCount(counts.all)} filleul${counts.all > 1 ? 's' : ''}` : undefined} icon={<CarFront size={18} />} />
      <StatTile label="En cours" value={counts ? formatCount(counts.progress) : '—'} hint="Inscription conducteur à terminer" icon={<Hourglass size={18} />} />
      <StatTile label="Gains disponibles" value={balances ? formatTokens(balances.availableTokens) : '—'} hint={balances ? `${formatTokens(balances.pendingTokens)} en attente` : undefined} icon={<Gift size={18} />} />
    </dl>
  );
}

/** Personnes contactées par l'utilisateur, d'après ses rapports journaliers. */
export function MyContacts({ organizationId }: { organizationId: string }) {
  const { data: session } = useSessionQuery();
  const { data: reports } = useFieldReportsQuery(organizationId, { pollingInterval: 60_000, refetchOnFocus: true });
  const now = new Date();
  const days = contactsPerDay(reports?.items ?? [], now, 14, session?.identity.userId);

  return (
    <ChartCard title="Personnes contactées par jour" subtitle={`Du ${shortDay(addDays(kinshasaDay(now), -13))} à aujourd’hui · vos rapports journaliers`}>
      <ColumnChart unit="contact(s)" tableHead={['Jour', 'Contacts']} labelEvery={2} height={130}
        columns={days.map((day) => ({ key: day.day, label: shortDay(day.day), value: day.contacts, detail: new Date(`${day.day}T12:00:00Z`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }) }))} />
    </ChartCard>
  );
}

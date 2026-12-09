'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { Alert, Button, Card, PageHeader, buttonClass } from '@/components/ui';
import { useFieldEarningsQuery, useFieldOverviewQuery, useFieldTeamQuery } from '@/lib/api/api';
import type { Capabilities } from '@/lib/api/types';
import { ReferralShare } from '@/components/referral-share';
import { FieldZonesLive } from '@/components/field-zones-live';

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

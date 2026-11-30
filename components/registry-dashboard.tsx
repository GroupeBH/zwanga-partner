'use client';

import clsx from 'clsx';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowUpRight, Car, ChevronRight, Hourglass, IdCard, Plus, ShieldCheck, UserRoundPlus } from 'lucide-react';
import { buttonClass } from '@/components/ui';
import { StatTile } from '@/components/charts';
import { RegistryScope, Retry, canManageRegistry } from '@/components/registry-ui';
import { useFleetContractsQuery, useFleetPaymentsQuery, type FleetContract } from '@/lib/api/fleet-payments';
import { useFleetRegistryQuery } from '@/lib/api/fleet-registry';
import type { Capabilities } from '@/lib/api/types';
import { contractAmount, formatFc, registryCounts, registryState } from '@/lib/fleet-registry';

/** Le serveur limite chaque lecture à 30 appels par minute : l'accueil ne lit que les contrats en cours les plus récents. */
const CONTRACTS_ON_HOME = 6;

function plural(count: number, one: string, many: string) {
  return `${count} ${count > 1 ? many : one}`;
}

function Todo({ href, icon, title, text, tone = 'neutral' }: { href: string; icon: ReactNode; title: string; text: string; tone?: 'neutral' | 'warning' }) {
  return (
    <li>
      <Link href={href} className="group flex items-center gap-3 px-4 py-3 hover:bg-canvas">
        <span aria-hidden className={clsx('flex size-10 shrink-0 items-center justify-center rounded-xl', tone === 'warning' ? 'bg-warning-bg text-warning-ink' : 'bg-brand-50 text-brand-700')}>{icon}</span>
        <span className="flex min-w-0 flex-1 flex-col"><span className="font-medium">{title}</span><span className="text-sm text-muted">{text}</span></span>
        <ChevronRight size={18} aria-hidden className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
      </Link>
    </li>
  );
}

function ContractPayments({ organizationId, contract }: { organizationId: string; contract: FleetContract }) {
  const { currentData, error } = useFleetPaymentsQuery({ organizationId, id: contract.id });
  const data = currentData?.assignment.id === contract.id ? currentData : undefined;
  const pending = data ? BigInt(data.declaredMinor || '0') : 0n;
  return (
    <li>
      <Link href={`/o/${organizationId}/chauffeurs/${contract.id}`} className="group flex items-center gap-3 px-4 py-3 hover:bg-canvas">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-medium">{contract.driverName ?? 'Conducteur sous contrat'} <span className="font-normal text-muted">· {contract.plate}</span></span>
          <span className="truncate text-sm text-muted">{contractAmount(contract)}</span>
        </span>
        <span className="flex shrink-0 flex-col items-end text-sm">
          {error ? <span className="text-muted">Indisponible</span> : !data ? <span className="text-muted">…</span> : (
            <>
              <span className="tabular-nums"><span className="text-muted">Reçu </span>{formatFc(data.confirmedMinor)}</span>
              {pending > 0n && <span className="font-semibold text-warning-ink tabular-nums">{formatFc(data.declaredMinor)} à confirmer</span>}
            </>
          )}
        </span>
        <ChevronRight size={18} aria-hidden className="shrink-0 text-muted" />
      </Link>
    </li>
  );
}

/** Accueil d'une flotte réelle (capacité fleet.registry) : uniquement des données servies par zwanga-backend. */
export function RegistryDashboard({ organizationId, capabilities }: { organizationId: string; capabilities: Capabilities }) {
  const registry = useFleetRegistryQuery(organizationId, { pollingInterval: 120_000, refetchOnFocus: true });
  const contracts = useFleetContractsQuery({ organizationId }, { pollingInterval: 120_000, refetchOnFocus: true });
  const manage = canManageRegistry(capabilities);
  const vehicles = registry.data?.items ?? [];
  const counts = registryCounts(vehicles);
  const available = vehicles.filter((vehicle) => registryState(vehicle) === 'AVAILABLE');
  const base = `/o/${organizationId}`;
  const active = (contracts.data?.items ?? []).filter((contract) => contract.status === 'ACTIVE' && contract.periodicAmountMinor != null);
  const shown = active.slice(0, CONTRACTS_ON_HOME);

  if (registry.isLoading) return <p className="text-sm text-muted">Chargement de votre flotte…</p>;
  if (registry.error) return <Retry message="Impossible de charger votre flotte." onRetry={() => registry.refetch()} />;

  if (!vehicles.length) {
    return (
      <section aria-labelledby="fleet-start" className="relative overflow-hidden rounded-3xl bg-night p-6 text-night-ink sm:p-8">
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-brand-600/30 blur-3xl" />
        <div className="relative flex flex-col gap-5">
          <div>
            <h2 id="fleet-start" className="text-xl font-semibold">Mettez votre premier véhicule au travail</h2>
            <p className="mt-1 text-sm text-night-muted">Trois étapes, toutes suivies ici.</p>
          </div>
          <ol className="grid gap-3 sm:grid-cols-3">
            {[
              ['Enregistrez le véhicule', 'Plaque, marque, modèle, couleur et places.'],
              ['Zwanga le contrôle', 'Pièces, droits du propriétaire et rattachement au véhicule du conducteur.'],
              ['Le conducteur accepte', 'Votre forfait par jour, semaine ou mois, puis ses versements à confirmer.'],
            ].map(([title, text], index) => (
              <li key={title} className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-white/5 p-4">
                <span className="flex size-8 items-center justify-center rounded-full bg-brand-700 text-sm font-semibold text-white">{index + 1}</span>
                <span className="font-semibold">{title}</span>
                <span className="text-sm text-night-muted">{text}</span>
              </li>
            ))}
          </ol>
          {manage && <Link href={`${base}/vehicules?ajouter=1`} className={buttonClass('primary', 'w-fit')}><Plus size={18} aria-hidden />Ajouter un véhicule</Link>}
        </div>
      </section>
    );
  }

  const todos: ReactNode[] = [];
  if (counts.AVAILABLE && manage) {
    todos.push(<Todo key="available" href={available.length === 1 ? `${base}/vehicules/${available[0].id}` : `${base}/vehicules`} icon={<UserRoundPlus size={19} />}
      title={plural(counts.AVAILABLE, 'véhicule sans conducteur', 'véhicules sans conducteur')} text="Proposez un contrat avec votre forfait." />);
  }
  if (counts.INVITED) {
    todos.push(<Todo key="invited" href={`${base}/chauffeurs`} icon={<Hourglass size={19} />}
      title={plural(counts.INVITED, 'invitation sans réponse', 'invitations sans réponse')} text="Le conducteur doit accepter vos conditions dans l’application Zwanga." />);
  }
  if (counts.REVIEW) {
    todos.push(<Todo key="review" href={`${base}/vehicules`} icon={<ShieldCheck size={19} />} tone="warning"
      title={plural(counts.REVIEW, 'véhicule en contrôle Zwanga', 'véhicules en contrôle Zwanga')} text="Aucune affectation possible avant la fin du contrôle." />);
  }

  return (
    <div className="flex flex-col gap-6">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="En service" value={`${counts.ASSIGNED}/${vehicles.length}`} hint="véhicules avec un conducteur sous contrat" icon={<Car size={18} />} />
        <StatTile label="Disponibles" value={String(counts.AVAILABLE)} hint="vérifiés, à proposer" />
        <StatTile label="Accord attendu" value={String(counts.INVITED)} hint="invitations envoyées" />
        <StatTile label="Contrôle Zwanga" value={String(counts.REVIEW)} hint="en vérification" />
      </dl>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="flex flex-col gap-2" aria-labelledby="fleet-todo">
          <h2 id="fleet-todo" className="text-lg font-semibold">À traiter</h2>
          {todos.length ? <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">{todos}</ul>
            : <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">Rien à traiter côté véhicules. Vérifiez les versements de vos contrats en cours.</p>}
        </section>

        <section className="flex flex-col gap-2" aria-labelledby="fleet-payments">
          <div className="flex items-end justify-between gap-3">
            <h2 id="fleet-payments" className="text-lg font-semibold">Versements des contrats en cours</h2>
            <Link href={`${base}/chauffeurs`} className="text-sm font-semibold text-brand-700 hover:underline">Tous les contrats</Link>
          </div>
          {contracts.error && <Retry message="Impossible de charger les contrats." onRetry={() => contracts.refetch()} />}
          {contracts.data && !active.length && <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">Aucun contrat en cours avec un forfait.</p>}
          {shown.length > 0 && (
            <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
              {shown.map((contract) => <ContractPayments key={contract.id} organizationId={organizationId} contract={contract} />)}
            </ul>
          )}
          {active.length > shown.length && <p className="text-xs text-muted">{`Les ${CONTRACTS_ON_HOME} contrats les plus récents sont affichés : ouvrez « Chauffeurs » pour les ${active.length - shown.length} autres.`}</p>}
        </section>
      </div>

      <nav aria-label="Raccourcis de la flotte" className="grid gap-3 sm:grid-cols-3">
        {[
          ...(manage ? [{ href: `${base}/vehicules?ajouter=1`, icon: Plus, title: 'Ajouter un véhicule', text: 'Zwanga le contrôle avant toute affectation.' }] : []),
          { href: `${base}/vehicules`, icon: Car, title: 'Véhicules', text: 'État, contrat en cours et historique.' },
          { href: `${base}/chauffeurs`, icon: IdCard, title: 'Chauffeurs et versements', text: 'Contrats, invitations, confirmations.' },
        ].map(({ href, icon: Icon, title, text }) => (
          <Link key={title} href={href} className="group flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 hover:border-brand-200">
            <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><Icon size={19} /></span>
            <span className="flex min-w-0 flex-1 flex-col"><span className="font-medium">{title}</span><span className="text-sm text-muted">{text}</span></span>
            <ArrowUpRight size={18} aria-hidden className="shrink-0 text-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
        ))}
      </nav>
      <RegistryScope />
    </div>
  );
}

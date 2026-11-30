'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ChevronRight, IdCard, UserRound, UserRoundPlus } from 'lucide-react';
import { Avatar, Button, buttonClass } from '@/components/ui';
import { StatTile } from '@/components/charts';
import { ContractStatusChip, EmptyState, FleetPageHeader, RegistryScope, Retry, canAssignRegistry } from '@/components/registry-ui';
import { useFleetContractsQuery, type FleetContract } from '@/lib/api/fleet-payments';
import { useFleetRegistryQuery } from '@/lib/api/fleet-registry';
import type { Capabilities } from '@/lib/api/types';
import { contractAmount, formatDate, groupContracts, registryCounts, registryState } from '@/lib/fleet-registry';

function ContractRow({ organizationId, contract }: { organizationId: string; contract: FleetContract }) {
  // Le serveur ne révèle le nom qu'après acceptation du contrat.
  const name = contract.driverName ?? (contract.status === 'PENDING' ? 'Conducteur invité' : contract.status === 'CANCELLED' ? 'Invitation non aboutie' : 'Conducteur');
  return (
    <li>
      <Link href={`/o/${organizationId}/chauffeurs/${contract.id}`} className="group flex items-center gap-3 px-4 py-3 hover:bg-canvas">
        {contract.driverName ? <Avatar name={contract.driverName} /> : <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-canvas text-muted"><UserRound size={18} /></span>}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-medium">{name}</span>
          <span className="truncate text-sm text-muted">{contract.plate} · {contract.brand} {contract.model} · {contractAmount(contract)}</span>
          <span className="text-xs text-muted">Proposé le {formatDate(contract.requestedAt)}</span>
        </span>
        <span className="flex shrink-0 items-center gap-2"><ContractStatusChip status={contract.status} /><ChevronRight size={18} aria-hidden className="text-muted transition-transform group-hover:translate-x-0.5" /></span>
      </Link>
    </li>
  );
}

function Group({ title, hint, items, organizationId }: { title: string; hint: string; items: FleetContract[]; organizationId: string }) {
  if (!items.length) return null;
  return (
    <section className="flex flex-col gap-2" aria-label={title}>
      <div>
        <h2 className="text-lg font-semibold">{title} <span className="text-muted tabular-nums">{items.length}</span></h2>
        <p className="text-sm text-muted">{hint}</p>
      </div>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        {items.map((contract) => <ContractRow key={contract.id} organizationId={organizationId} contract={contract} />)}
      </ul>
    </section>
  );
}

/** §4.1 — conducteurs de la flotte réelle : un contrat accepté par véhicule, jamais deux contrats ouverts. */
export function RegistryDrivers({ organizationId, capabilities }: { organizationId: string; capabilities: Capabilities }) {
  const [before, setBefore] = useState<string>();
  const contracts = useFleetContractsQuery({ organizationId, before }, { refetchOnMountOrArgChange: 30 });
  const registry = useFleetRegistryQuery(organizationId);
  const counts = registryCounts(registry.data?.items ?? []);
  const available = (registry.data?.items ?? []).filter((vehicle) => registryState(vehicle) === 'AVAILABLE');
  const items = contracts.currentData?.items ?? [];
  const groups = groupContracts(items);
  const canAssign = canAssignRegistry(capabilities);

  return (
    <main className="flex flex-col gap-6">
      <FleetPageHeader title="Chauffeurs" description="Les conducteurs sous contrat avec votre flotte, vos invitations en attente et les contrats terminés, avec leurs versements." />

      {registry.data && (
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <StatTile label="Sous contrat" value={String(counts.ASSIGNED)} hint="conducteurs en service" />
          <StatTile label="Accord attendu" value={String(counts.INVITED)} hint="invitations envoyées" />
          <StatTile label="Véhicules à pourvoir" value={String(counts.AVAILABLE)} hint="vérifiés, sans conducteur" />
        </dl>
      )}

      {canAssign && available.length > 0 && (
        <section className="flex flex-col gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-4" aria-label="Inviter un conducteur">
          <p className="flex items-start gap-2 text-sm"><UserRoundPlus size={18} aria-hidden className="mt-0.5 shrink-0 text-brand-700" />
            Pour inviter un conducteur, ouvrez un véhicule disponible et proposez-lui un contrat avec son forfait.</p>
          <div className="flex flex-wrap gap-2">
            {available.slice(0, 4).map((vehicle) => (
              <Link key={vehicle.id} href={`/o/${organizationId}/vehicules/${vehicle.id}`} className={buttonClass('secondary')}>{vehicle.plate} · {vehicle.model}</Link>
            ))}
          </div>
        </section>
      )}

      {contracts.isLoading && <p className="text-sm text-muted">Chargement…</p>}
      {contracts.error && <Retry message="Impossible de charger les contrats." onRetry={() => contracts.refetch()} />}
      {contracts.currentData && !items.length && (
        <EmptyState icon={<IdCard size={22} />} action={<Link href={`/o/${organizationId}/vehicules`} className={buttonClass('primary')}>Voir les véhicules</Link>}>
          {before ? 'Aucun contrat plus ancien.' : 'Aucun contrat pour le moment. Un conducteur apparaît ici dès que vous lui proposez un contrat sur un véhicule contrôlé par Zwanga.'}
        </EmptyState>
      )}

      <Group title="En service" hint="Contrats acceptés : ouvrez-en un pour confirmer les versements déclarés." items={groups.ACTIVE} organizationId={organizationId} />
      <Group title="Invitations envoyées" hint="Le conducteur doit accepter vos conditions dans l’application Zwanga." items={groups.PENDING} organizationId={organizationId} />
      <Group title="Contrats terminés" hint="Les versements restent consultables ; un versement en retard peut encore être déclaré." items={[...groups.ENDED, ...groups.CANCELLED]} organizationId={organizationId} />

      {(contracts.currentData?.nextCursor || before) && (
        <div className="flex flex-wrap gap-2">
          {contracts.currentData?.nextCursor && <Button variant="secondary" onClick={() => setBefore(contracts.currentData?.nextCursor ?? undefined)}>Contrats plus anciens</Button>}
          {before && <Button variant="ghost" onClick={() => setBefore(undefined)}>Plus récents</Button>}
        </div>
      )}
      <RegistryScope />
    </main>
  );
}

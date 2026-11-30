'use client';

import clsx from 'clsx';
import type { ReactNode } from 'react';
import { Alert, Button, PageHeader } from './ui';
import type { Capabilities } from '@/lib/api/types';
import { CONTRACT_STATUS, PAYMENT_STATUS, REGISTRY_STATE, type ContractStatus, type PaymentStatus, type RegistryState } from '@/lib/fleet-registry';

export function FleetPageHeader({ title, description, action }: { title: ReactNode; description: string; action?: ReactNode }) {
  return <PageHeader eyebrow="Flotte" title={title} description={description} action={action} />;
}

/** Plaque d'immatriculation lisible d'un coup d'œil, comme sur le véhicule. */
export function Plate({ value, large = false }: { value: string; large?: boolean }) {
  return <span className={clsx('inline-flex w-fit items-center rounded-lg border-2 border-ink/80 bg-surface px-2 font-semibold uppercase tracking-[0.12em] tabular-nums', large ? 'py-0.5 text-xl' : 'text-sm')}>{value}</span>;
}

export function Retry({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div className="flex flex-wrap items-center gap-3"><Alert>{message}</Alert><Button variant="secondary" onClick={onRetry}>Réessayer</Button></div>;
}

export function Chip({ tone, children }: { tone: string; children: ReactNode }) {
  return <span className={clsx('inline-flex w-fit shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-medium', tone)}>{children}</span>;
}

export function RegistryStateChip({ state }: { state: RegistryState }) {
  return <Chip tone={REGISTRY_STATE[state].tone}>{REGISTRY_STATE[state].label}</Chip>;
}

export function ContractStatusChip({ status }: { status: ContractStatus }) {
  const entry = CONTRACT_STATUS[status] ?? CONTRACT_STATUS.ENDED;
  return <Chip tone={entry.tone}>{entry.label}</Chip>;
}

export function PaymentStatusChip({ status }: { status: PaymentStatus }) {
  return <Chip tone={PAYMENT_STATUS[status].tone}>{PAYMENT_STATUS[status].label}</Chip>;
}

/** Écriture : responsables (ORG_ADMIN, ORG_MANAGER, FLEET_MANAGER) d'une flotte active. Le serveur revérifie. */
export function canManageRegistry(capabilities: Capabilities): boolean {
  return capabilities.organizationStatus === 'ACTIVE' && capabilities.permissions.includes('vehicles.request');
}

export function canAssignRegistry(capabilities: Capabilities): boolean {
  return capabilities.organizationStatus === 'ACTIVE' && capabilities.permissions.includes('vehicles.assign_driver');
}

/** Ce que le registre fait, et surtout ce qu'il ne fait pas. */
export function RegistryScope() {
  return (
    <p className="rounded-2xl bg-canvas px-4 py-3 text-sm text-muted">
      Les versements se font hors Zwanga : le conducteur les déclare dans l’application, vous confirmez ce que vous avez reçu.
      Zwanga ne prélève rien sur son solde et ne partage pas ses revenus. Une affectation ne transfère pas la propriété du véhicule.
    </p>
  );
}

export function EmptyState({ icon, children, action }: { icon: ReactNode; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line px-4 py-10 text-center">
      <span aria-hidden className="flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">{icon}</span>
      <p className="max-w-md text-sm text-muted">{children}</p>
      {action}
    </div>
  );
}

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-sm font-medium">{children}</dd>
    </div>
  );
}

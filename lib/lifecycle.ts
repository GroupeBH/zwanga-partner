import type { OrganizationStatus } from '@/lib/domain/catalog';

/** §3.1 — parcours principal, affiché en étapes numérotées (§10.4). */
export const LIFECYCLE_STEPS = ['PROSPECT', 'IN_REVIEW', 'APPROVED', 'CONTRACTING', 'ACTIVE'] as const;

export type LifecycleStep = (typeof LIFECYCLE_STEPS)[number];

/** Position dans le parcours ; null pour les états hors parcours (refusé, suspendu, clôturé). */
export function lifecycleIndex(status: OrganizationStatus): number | null {
  // « Documents à compléter » est un retour à l'étape de vérification.
  const step = status === 'DOCUMENTS_REQUIRED' ? 'IN_REVIEW' : status;
  const index = (LIFECYCLE_STEPS as readonly string[]).indexOf(step);
  return index === -1 ? null : index;
}

export function isReadOnly(status: OrganizationStatus): boolean {
  return status === 'SUSPENDED' || status === 'CLOSED';
}

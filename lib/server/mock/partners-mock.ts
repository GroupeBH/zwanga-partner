import { randomUUID } from 'crypto';
import { z } from 'zod';
import type {
  ApiErrorBody,
  ApiErrorCode,
  Capabilities,
  MyOrganization,
  PartnerIdentity,
} from '@/lib/api/types';
import { eligibleFeatures } from '@/lib/domain/access';
import {
  FEATURES,
  FeatureCode,
  MVP_PARTNER_TYPES,
  ORGANIZATION_LEGAL_TYPES,
  OrganizationStatus,
  OrgRole,
  PERMISSIONS,
  Permission,
  ROLE_PERMISSIONS,
} from '@/lib/domain/catalog';

/**
 * Simulation des endpoints /partners/* (§14) en attendant leur implémentation dans zwanga-backend.
 * Mêmes formes de réponse, mêmes codes d'erreur et mêmes règles d'accès (§11.2) que la cible,
 * pour que le portail n'ait rien à changer au branchement du vrai backend.
 */

interface MockOrganization {
  id: string;
  displayName: string;
  legalName: string | null;
  legalType: MyOrganization['legalType'];
  status: OrganizationStatus;
  partnerTypes: MyOrganization['partnerTypes'];
  members: { userId: string; status: 'INVITED' | 'ACTIVE'; roles: OrgRole[] }[];
  contractFeatures: FeatureCode[];
}

export interface MockStore {
  organizations: Map<string, MockOrganization>;
}

export interface MockResult {
  readonly status: number;
  readonly body: unknown;
}

const globalStore = globalThis as unknown as { __zpMockStore?: MockStore };

/** Mémoire du processus, conservée entre rechargements à chaud ; perdue au redémarrage. */
export function defaultStore(): MockStore {
  globalStore.__zpMockStore ??= { organizations: new Map() };
  return globalStore.__zpMockStore;
}

function error(status: number, code: ApiErrorCode, message: string, details?: Record<string, unknown>): MockResult {
  const body: ApiErrorBody = { error: { code, message, details } };
  return { status, body };
}

const createSchema = z.object({
  displayName: z.string().trim().min(2).max(160),
  legalName: z.string().trim().min(2).max(200).optional(),
  legalType: z.enum(ORGANIZATION_LEGAL_TYPES),
  partnerTypes: z
    .array(z.enum(MVP_PARTNER_TYPES as [string, ...string[]]))
    .min(1)
    .max(MVP_PARTNER_TYPES.length)
    .refine((list) => new Set(list).size === list.length, 'Catégories en double'),
});

const ONBOARDING: ReadonlySet<OrganizationStatus> = new Set([
  'PROSPECT',
  'IN_REVIEW',
  'DOCUMENTS_REQUIRED',
  'APPROVED',
  'CONTRACTING',
]);

function systemDisabled(): Set<FeatureCode> {
  const disabled = new Set<FeatureCode>();
  if (process.env.PARTNERS_FLEET_MODULE_ENABLED !== 'true') {
    for (const code of Object.keys(FEATURES) as FeatureCode[]) {
      if (FEATURES[code].module === 'FLEET') disabled.add(code);
    }
  }
  return disabled;
}

/** Réplique simplifiée de l'évaluation §11.2 attendue côté backend. */
export function computeCapabilities(org: MockOrganization, roles: readonly OrgRole[]): Capabilities {
  const activeTypes = org.partnerTypes.filter((t) => t.status === 'ACTIVE').map((t) => t.type);
  const eligible = eligibleFeatures(activeTypes);
  const disabled = systemDisabled();
  const features = org.contractFeatures.filter((f) => eligible.has(f) && !disabled.has(f)).sort();
  const open = new Set(features);
  const granted = new Set(roles.flatMap((r) => ROLE_PERMISSIONS[r]));
  const permissions = (Object.keys(PERMISSIONS) as Permission[])
    .filter((p) => {
      const def = PERMISSIONS[p];
      if (!granted.has(p)) return false;
      if (def.feature !== null && !open.has(def.feature)) return false;
      if (org.status === 'ACTIVE') return true;
      if (ONBOARDING.has(org.status)) return def.onboarding;
      if (org.status === 'SUSPENDED' || org.status === 'CLOSED') return def.mode === 'read';
      return def.onboarding && def.mode === 'read';
    })
    .sort();
  return {
    organizationId: org.id,
    organizationStatus: org.status,
    roles: [...roles].sort(),
    activePartnerTypes: activeTypes.sort(),
    features,
    permissions,
  };
}

function toMine(org: MockOrganization, userId: string): MyOrganization {
  const member = org.members.find((m) => m.userId === userId)!;
  return {
    id: org.id,
    displayName: org.displayName,
    legalType: org.legalType,
    status: org.status,
    membershipStatus: member.status,
    roles: [...member.roles].sort(),
    partnerTypes: org.partnerTypes,
  };
}

/**
 * Routeur de la simulation. `path` est relatif au préfixe partners (ex. "me/organizations").
 * Une organisation étrangère et une organisation inexistante reçoivent la même réponse.
 */
export function handlePartnersMock(
  method: string,
  path: string,
  identity: PartnerIdentity,
  body: unknown,
  store: MockStore = defaultStore(),
): MockResult {
  const parts = path.split('/').filter(Boolean);
  const userId = identity.userId;
  const membership = (orgId: string) => {
    const org = store.organizations.get(orgId);
    const member = org?.members.find((m) => m.userId === userId && m.status === 'ACTIVE');
    return org && member ? { org, member } : null;
  };

  if (method === 'GET' && path === 'me') return { status: 200, body: identity };

  if (method === 'GET' && path === 'me/organizations') {
    const items = [...store.organizations.values()]
      .filter((o) => o.members.some((m) => m.userId === userId))
      .map((o) => toMine(o, userId))
      .sort((a, b) => a.displayName.localeCompare(b.displayName, 'fr'));
    return { status: 200, body: { items } };
  }

  if (method === 'POST' && path === 'organizations') {
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return error(400, 'VALIDATION_FAILED', 'Données invalides', {
        fields: parsed.error.issues.map((i) => i.path.join('.')),
      });
    }
    const input = parsed.data;
    const org: MockOrganization = {
      id: randomUUID(),
      displayName: input.displayName,
      legalName: input.legalName ?? null,
      legalType: input.legalType,
      status: 'PROSPECT',
      partnerTypes: input.partnerTypes.map((type) => ({ type: type as MyOrganization['partnerTypes'][number]['type'], status: 'REQUESTED' })),
      members: [{ userId, status: 'ACTIVE', roles: ['ORG_ADMIN'] }],
      contractFeatures: [],
    };
    store.organizations.set(org.id, org);
    return { status: 201, body: toMine(org, userId) };
  }

  if (method === 'GET' && parts[0] === 'organizations' && parts[2] === 'capabilities' && parts.length === 3) {
    const access = membership(parts[1]);
    if (!access) return error(403, 'ACCESS_DENIED', 'Accès refusé', { reason: 'NOT_A_MEMBER' });
    return { status: 200, body: computeCapabilities(access.org, access.member.roles) };
  }

  // Raccourci de démonstration : simule la validation par Zwanga et un contrat accepté.
  if (method === 'POST' && parts[0] === '__mock' && parts[1] === 'organizations' && parts[3] === 'activate') {
    const access = membership(parts[2]);
    if (!access) return error(403, 'ACCESS_DENIED', 'Accès refusé', { reason: 'NOT_A_MEMBER' });
    const { org } = access;
    org.status = 'ACTIVE';
    org.partnerTypes = org.partnerTypes.map((t) => ({ ...t, status: 'ACTIVE' }));
    org.contractFeatures = [...eligibleFeatures(org.partnerTypes.map((t) => t.type))];
    return { status: 200, body: toMine(org, userId) };
  }

  return error(404, 'NOT_FOUND', 'Ressource inconnue');
}

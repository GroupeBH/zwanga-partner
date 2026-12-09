import { randomUUID } from 'crypto';
import { funnel, leadsPerWeek, statusBreakdown, leadsPerAgent } from '@/lib/field-stats';
import { z } from 'zod';
import type {
  ApiErrorBody,
  ApiErrorCode,
  Capabilities,
  MyOrganization,
  PartnerIdentity,
  PublicFieldAgentCard,
  FieldLead,
  FieldTicket,
  FieldRequest,
} from '@/lib/api/types';
import { handleConversation, handleFieldSms, readReferrals, type ReferralStore } from './field-referrals-mock';
import { handleFieldReports, type MockReport } from './field-reports-mock';
import { mockProfile } from './profile-mock';
import { mockFieldPerformance } from './field-performance-mock';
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
  // cardId : identifiant de la carte d'agent (UUID d'adhésion côté backend), créé à la première lecture.
  members: { userId: string; status: 'INVITED' | 'ACTIVE' | 'REMOVED'; roles: OrgRole[]; phone?: string; cardId?: string; joinedAt?: string;
    agentCard?: { firstName: string; lastName: string; photo: string | null; status: 'DRAFT' | 'ACTIVE' | 'REVOKED'; updatedAt: string } }[];
  contractFeatures: FeatureCode[];
}

export interface MockStore {
  organizations: Map<string, MockOrganization>;
  leads?: Map<string, FieldLead[]>;
  tickets?: Map<string, FieldTicket[]>;
  field?: ReferralStore;
  requests?: Map<string, FieldRequest[]>;
  reports?: Map<string, MockReport[]>;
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

const leadSchema = z.object({
  firstName: z.string().trim().min(2).max(80),
  lastName: z.string().trim().min(2).max(80),
  phone: z.string().trim().regex(/^\+?[0-9]{9,15}$/),
  city: z.string().trim().min(2).max(100),
});
const ticketSchema = z.object({
  subject: z.string().trim().min(5).max(120),
  message: z.string().trim().min(10).max(5000),
  category: z.enum(['DRIVER', 'TECHNICAL', 'SAFETY', 'OTHER']),
  leadId: z.uuid().optional(),
});
function createDemoFieldOrg(store: MockStore, userId: string, role: OrgRole = 'FIELD_AGENT'): MockOrganization {
  const org: MockOrganization = {
    id: randomUUID(), displayName: 'Équipe terrain Zwanga', legalName: null, legalType: 'COMPANY', status: 'ACTIVE',
    partnerTypes: [{ type: 'FIELD_MARKETING', status: 'ACTIVE' }],
    members: [{ userId, status: 'ACTIVE', roles: [role] }],
    contractFeatures: ['marketing.campaigns'],
  };
  store.organizations.set(org.id, org);
  return org;
}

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
    membershipStatus: member.status === 'ACTIVE' ? 'ACTIVE' : 'INVITED',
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
  const [pathname, search = ''] = path.split('?');
  const query = new URLSearchParams(search);
  const parts = pathname.split('/').filter(Boolean);
  const userId = identity.userId;
  const membership = (orgId: string) => {
    const org = store.organizations.get(orgId);
    const member = org?.members.find((m) => m.userId === userId && m.status === 'ACTIVE');
    return org && member ? { org, member } : null;
  };
  const fieldAccess = (orgId: string, permission: Permission) => {
    const access = membership(orgId);
    return access && computeCapabilities(access.org, access.member.roles).permissions.includes(permission) ? access : null;
  };

  store.field ??= { referrals: new Map(), conversations: new Map() };
  if (parts[0] === 'conversations') {
    const result = handleConversation(store.field, method, userId, parts.slice(1), body);
    return result ? { status: method === 'POST' ? 201 : 200, body: result } : error(404, 'NOT_FOUND', 'Conversation introuvable');
  }

  if (method === 'GET' && path === 'me') return { status: 200, body: identity };

  if (method === 'GET' && path === 'me/organizations') {
    if (process.env.PARTNERS_AUTH_MOCK === 'true' && ![...store.organizations.values()].some((org) => org.members.some((member) => member.userId === userId))) {
      createDemoFieldOrg(store, userId);
    }
    const items = [...store.organizations.values()]
      .filter((o) => o.members.some((m) => m.userId === userId && m.status !== 'REMOVED'))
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
    if (input.partnerTypes.includes('FIELD_MARKETING')) return error(403, 'ACCESS_DENIED', 'Les espaces terrain sont créés par Zwanga');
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

  if (method === 'GET' && path === 'referrals/me') {
    // Même forme que GET /referrals/me du backend (extrait utilisé par le portail).
    const token = userId.replace(/-/g, '').slice(0, 16);
    return { status: 200, body: {
      code: `ZWG${token.slice(0, 6).toUpperCase()}`,
      shareLink: `https://zwanga.app/register?provider=chottulink&referralToken=demo-${token}`,
      // Les six filleuls de démonstration de field-referrals-mock.
      referralCount: 6,
    } };
  }

  if (method === 'POST' && path === '__mock/identity') {
    const status = (body as { status?: string } | null)?.status;
    if (status !== 'not_started' && status !== 'pending' && status !== 'approved' && status !== 'rejected') return error(400, 'VALIDATION_FAILED', 'Statut inconnu');
    mockProfile(userId).identityStatus = status;
    return { status: 200, body: { status } };
  }

  if (method === 'GET' && parts[0] === 'organizations' && parts[2] === 'field' && parts[3] === 'card' && parts.length === 4) {
    const access = membership(parts[1]);
    if (!access || !access.member.roles.some((role) => ['ORG_ADMIN', 'FIELD_SUPERVISOR', 'FIELD_AGENT'].includes(role)) || !access.org.partnerTypes.some((t) => t.type === 'FIELD_MARKETING' && t.status === 'ACTIVE')) {
      return error(403, 'ACCESS_DENIED', 'Accès terrain refusé');
    }
    const card = evaluateMockCard(access.org, access.member);
    const profile = mockProfile(userId);
    return { status: 200, body: {
      cardId: card.valid ? card.cardId : null, valid: card.valid,
      firstName: access.member.agentCard?.firstName ?? '', lastName: access.member.agentCard?.lastName ?? '', photoUrl: access.member.agentCard?.photo ?? null,
      organization: access.org.displayName, role: access.member.roles[0], memberSince: card.memberSince,
      identityStatus: profile.identityStatus, requirements: card.requirements,
      organizationActive: card.organizationActive, eligibleRole: card.eligibleRole,
      namesLocked: profile.identityStatus === 'approved',
      administrationManaged: true, issuanceStatus: access.member.agentCard?.status ?? 'DRAFT', updatedAt: access.member.agentCard?.updatedAt ?? null,
    } };
  }

  if (parts[0] === 'organizations' && parts[2] === 'field') {
    const orgId = parts[1];
    if (parts[3] === 'requests' || parts[3] === 'referral-candidates') {
      const access = membership(orgId);
      if (!access || !access.member.roles.some(role => ['FIELD_AGENT', 'FIELD_SUPERVISOR'].includes(role))) return error(403, 'ACCESS_DENIED', 'Agent terrain requis.');
      if ((method !== 'GET' || parts[3] === 'referral-candidates') && access.org.status !== 'ACTIVE') return error(403, 'ACCESS_DENIED', 'Votre espace doit être actif.');
      const candidates = [
        { userId: 'c1000000-0000-4000-8000-000000000001', firstName: 'Junior', lastName: 'Kabeya Mbuyi', createdAt: '2026-11-20T12:00:00Z' },
        { userId: 'c1000000-0000-4000-8000-000000000002', firstName: 'Grâce', lastName: 'Mpoyi Kanku', createdAt: '2026-11-21T12:00:00Z' },
      ];
      const page = Math.max(1, Number(query.get('page')) || 1);
      if (parts[3] === 'referral-candidates' && method === 'GET') {
        const words = (query.get('search') ?? '').trim().toLocaleLowerCase('fr').split(/\s+/);
        if (words.length < 2 || words.some(word => word.length < 2)) return error(400, 'VALIDATION_FAILED', 'Saisissez le nom et le postnom.');
        return { status: 200, body: { items: page === 1 ? candidates.filter(candidate => words.every(word => `${candidate.firstName} ${candidate.lastName}`.toLocaleLowerCase('fr').includes(word))) : [], hasMore: false, page } };
      }
      store.requests ??= new Map();
      const key = `${orgId}:${userId}`, items = store.requests.get(key) ?? [];
      if (method === 'GET') {
        const filtered = items.filter(item => !query.get('kind') || item.kind === query.get('kind'));
        return { status: 200, body: { items: filtered.slice((page - 1) * 20, page * 20), hasMore: filtered.length > page * 20, page } };
      }
      if (method === 'POST' && parts[3] === 'requests') {
        const parsed = z.object({ kind: z.enum(['CARD_CHANGE', 'REFERRAL_CLAIM']), targetUserId: z.string().uuid().optional(), message: z.string().trim().min(10).max(1500) }).strict().safeParse(body);
        if (!parsed.success) return error(400, 'VALIDATION_FAILED', 'Demande invalide.');
        const input = parsed.data, target = candidates.find(candidate => candidate.userId === input.targetUserId);
        if ((input.kind === 'REFERRAL_CLAIM' && !target) || (input.kind === 'CARD_CHANGE' && input.targetUserId)) return error(400, 'VALIDATION_FAILED', 'Compte demandé invalide.');
        const existing = items.find(item => item.kind === input.kind && item.targetUserId === (input.targetUserId ?? null) && item.status === 'PENDING');
        if (existing) return { status: 201, body: existing };
        const item: FieldRequest = { id: randomUUID(), kind: input.kind, targetUserId: target?.userId ?? null, targetFirstName: target?.firstName, targetLastName: target?.lastName, message: input.message, status: 'PENDING', createdAt: new Date().toISOString(), reviewNote: null, reviewedAt: null };
        store.requests.set(key, [item, ...items]); return { status: 201, body: item };
      }
      return error(404, 'NOT_FOUND', 'Ressource inconnue');
    }
    store.leads ??= new Map();
    store.tickets ??= new Map();
    const leads = store.leads.get(orgId) ?? [];
    const tickets = store.tickets.get(orgId) ?? [];
    const canSeeTeam = Boolean(fieldAccess(orgId, 'recruits.read_team'));
    if (method === 'GET' && parts[3] === 'zones' && parts[4] === 'live' && parts.length === 5) {
      const access = fieldAccess(orgId, 'recruits.read_own');
      if (!access || access.org.status !== 'ACTIVE') return error(403, 'ACCESS_DENIED', 'Accès refusé');
      // No simulated GPS is presented as live driver data.
      return { status: 200, body: { coverage: null, zones: [], drivers: [], generatedAt: new Date().toISOString(), maxAgeSeconds: 120 } };
    }
    if (method === 'GET' && parts[3] === 'overview' && parts.length === 4) {
      const access = fieldAccess(orgId, 'recruits.read_own');
      if (!access) return error(403, 'ACCESS_DENIED', 'Accès refusé');
      const visible = canSeeTeam ? leads : leads.filter((lead) => lead.agentId === userId);
      const period = new Date().toISOString().slice(0, 7);
      const mine = visible.filter(lead => lead.agentId === userId);
      const done = visible.filter(lead => lead.status === 'FIRST_TRIP').length;
      return { status: 200, body: {
        target: { period, goal: 10, achieved: visible.filter((lead) => lead.status === 'FIRST_TRIP' && lead.updatedAt.startsWith(period)).length },
        zones: [],
        leads: query.get('view') === 'summary' ? [] : visible.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        summary: { total: visible.length, counts: { all: visible.length, done, progress: visible.length - done },
          byStatus: statusBreakdown(visible), byAgent: leadsPerAgent(visible, []), mine: { stages: funnel(mine), weeks: leadsPerWeek(mine, new Date()) } },
      } };
    }
    if (method === 'GET' && parts[3] === 'leads' && parts.length === 4) {
      if (!fieldAccess(orgId, 'recruits.read_own')) return error(403, 'ACCESS_DENIED', 'Accès refusé');
      const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      const terms = normalize(query.get('search') ?? '').split(/\s+/).filter(Boolean);
      const visible = leads.filter(lead => (canSeeTeam || lead.agentId === userId)
        && (!query.get('id') || lead.id === query.get('id'))
        && (query.get('status') ? lead.status === query.get('status') : query.get('filter') === 'done' ? lead.status === 'FIRST_TRIP' : query.get('filter') !== 'progress' || lead.status !== 'FIRST_TRIP')
        && terms.every(term => normalize(`${lead.firstName} ${lead.lastName} ${lead.city}`).includes(term)
          || (Boolean(term.replace(/\D/g, '')) && lead.phone.replace(/\D/g, '').includes(term.replace(/\D/g, '').replace(/^0/, '')))))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
      const page = Math.max(1, Number(query.get('page')) || 1), limit = Math.max(1, Math.min(100, Number(query.get('limit')) || 25));
      return { status: 200, body: { items: visible.slice((page - 1) * limit, page * limit), total: visible.length, page, limit } };
    }
    // SMS d'agent simulés : aucun SMS ne part, aucun numéro n'est renvoyé.
    if (parts[3] === 'sms' && parts.length === 4) {
      const access = fieldAccess(orgId, 'recruits.read_own');
      if (!access) return error(403, 'ACCESS_DENIED', 'Accès refusé');
      return handleFieldSms(store.field, method, userId, identity.firstName, access.org.status === 'ACTIVE', body) ?? error(404, 'NOT_FOUND', 'Ressource inconnue');
    }
    if (method === 'GET' && parts[3] === 'referrals') {
      const access = fieldAccess(orgId, 'recruits.read_own');
      if (!access) return error(403, 'ACCESS_DENIED', 'Accès refusé');
      // Comme le backend : contacter un filleul exige une organisation active.
      if (parts[5] === 'contact' && access.org.status !== 'ACTIVE') return error(403, 'ACCESS_DENIED', 'Accès refusé');
      const result = readReferrals(store.field, userId, parts.slice(4), query);
      return result ? { status: 200, body: result } : error(404, 'NOT_FOUND', 'Filleul introuvable');
    }
    if ((method === 'GET' || method === 'POST') && parts[3] === 'reports' && parts.length === 4) {
      // Lecture : historique consultable ; écriture : espace actif (`issues.create`), comme `fieldMember(write)`.
      if (!fieldAccess(orgId, method === 'GET' ? 'recruits.read_own' : 'issues.create')) return error(403, 'ACCESS_DENIED', 'Accès refusé');
      store.reports ??= new Map();
      const reports = store.reports.get(orgId) ?? [];
      store.reports.set(orgId, reports);
      const result = handleFieldReports(reports, method, orgId, userId, canSeeTeam, body);
      if (!result) return error(404, 'NOT_FOUND', 'Ressource inconnue');
      return 'code' in result ? error(result.status, result.code, result.message) : result;
    }
    if (method === 'GET' && parts[3] === 'performance' && parts.length === 4) {
      const access = fieldAccess(orgId, 'recruits.read_own');
      if (!access || !access.member.roles.some(role => role === 'FIELD_AGENT' || role === 'FIELD_SUPERVISOR')) return error(403, 'ACCESS_DENIED', 'Accès refusé');
      const current = new Date(Date.now() + 3600000).toISOString().slice(0, 7);
      const period = query.get('period') ?? current, page = Number(query.get('page') ?? 1);
      if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(period) || period > current || !Number.isInteger(page) || page < 1 || page > 10000) return error(400, 'VALIDATION_FAILED', 'Mois ou page invalide');
      return { status: 200, body: mockFieldPerformance(store.field, userId, access.org.displayName, period, page) };
    }
    if (method === 'GET' && parts[3] === 'earnings' && parts.length === 4) {
      if (!fieldAccess(orgId, 'recruits.read_own')) return error(403, 'ACCESS_DENIED', 'Accès refusé');
      return { status: 200, body: { referralCount: 6, rewardCount: 5, balances: { pendingTokens: 22, availableTokens: 48.25, withdrawnTokens: 0, availableAmount: 4825, payoutCurrency: 'CDF', currency: 'PTS' } } };
    }
    if (method === 'POST' && parts[3] === 'leads' && parts.length === 4) {
      if (!fieldAccess(orgId, 'leads.create')) return error(403, 'ACCESS_DENIED', 'Accès refusé');
      const parsed = leadSchema.safeParse(body);
      if (!parsed.success) return error(400, 'VALIDATION_FAILED', 'Conducteur invalide');
      if (leads.some((lead) => lead.phone === parsed.data.phone)) return error(409, 'CONFLICT', 'Conducteur déjà démarché');
      const now = new Date().toISOString();
      const lead: FieldLead = { id: randomUUID(), ...parsed.data, status: 'CONTACTED', agentId: userId, createdAt: now, updatedAt: now };
      store.leads.set(orgId, [...leads, lead]);
      return { status: 201, body: lead };
    }
    if (method === 'GET' && parts[3] === 'tickets' && parts.length === 4) {
      if (!fieldAccess(orgId, 'support.tickets.read')) return error(403, 'ACCESS_DENIED', 'Accès refusé');
      return { status: 200, body: { items: (canSeeTeam ? tickets : tickets.filter((ticket) => ticket.authorId === userId)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) } };
    }
    if (method === 'POST' && parts[3] === 'tickets' && parts.length === 4) {
      if (!fieldAccess(orgId, 'support.tickets')) return error(403, 'ACCESS_DENIED', 'Accès refusé');
      const parsed = ticketSchema.safeParse(body);
      if (!parsed.success) return error(400, 'VALIDATION_FAILED', 'Ticket invalide');
      if (parsed.data.leadId && !leads.some((lead) => lead.id === parsed.data.leadId && (canSeeTeam || lead.agentId === userId))) {
        return error(403, 'ACCESS_DENIED', 'Accès refusé');
      }
      const ticket: FieldTicket = { id: randomUUID(), ...parsed.data, status: 'OPEN', createdAt: new Date().toISOString(), authorId: userId };
      store.tickets.set(orgId, [...tickets, ticket]);
      return { status: 201, body: ticket };
    }
    if (method === 'GET' && parts[3] === 'members' && parts.length === 4) {
      const access = membership(orgId);
      if (!access || !access.member.roles.some((role) => role === 'ORG_ADMIN' || role === 'FIELD_SUPERVISOR') || !['ACTIVE', 'SUSPENDED', 'CLOSED'].includes(access.org.status)) return error(403, 'ACCESS_DENIED', 'Accès refusé');
      return { status: 200, body: { items: access.org.members.filter((member) => member.status === 'ACTIVE').map((member) => ({ userId: member.userId, name: member.userId === userId ? 'Vous' : 'Compte Zwanga', phone: member.phone ?? null, role: member.roles[0], status: member.status })) } };
    }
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

type MockMember = MockOrganization['members'][number];

/** Même règle que FieldAgentCardService du backend. */
function evaluateMockCard(org: MockOrganization, member: MockMember) {
  member.cardId ??= randomUUID();
  member.joinedAt ??= new Date(Date.now() - 45 * 86_400_000).toISOString();
  const profile = mockProfile(member.userId);
  const requirements = { photo: Boolean(member.agentCard?.photo), names: Boolean(member.agentCard?.firstName.trim() && member.agentCard?.lastName.trim()), identity: profile.identityStatus === 'approved' };
  const organizationActive = org.status === 'ACTIVE' && org.partnerTypes.some((t) => t.type === 'FIELD_MARKETING' && t.status === 'ACTIVE');
  const eligibleRole = member.roles.some((role) => role === 'FIELD_AGENT' || role === 'FIELD_SUPERVISOR');
  return {
    cardId: member.cardId, memberSince: member.joinedAt, requirements, organizationActive, eligibleRole,
    valid: member.agentCard?.status === 'ACTIVE' && member.status === 'ACTIVE' && organizationActive && eligibleRole && requirements.photo && requirements.names,
  };
}

/** Vérification publique simulée (page /verifier/:cardId) : null = carte inconnue ou plus valide. */
export function verifyMockCard(cardId: string, store: MockStore = defaultStore()): PublicFieldAgentCard | null {
  for (const org of store.organizations.values()) {
    const member = org.members.find((item) => item.cardId === cardId);
    if (!member) continue;
    const card = evaluateMockCard(org, member);
    if (!card.valid) return null;
    const profile = member.agentCard!;
    return {
      firstName: profile.firstName.trim(), lastNameInitial: `${profile.lastName.trim().charAt(0).toUpperCase()}.`, photoUrl: profile.photo,
      organization: org.displayName, role: member.roles.find((role) => role === 'FIELD_AGENT' || role === 'FIELD_SUPERVISOR') ?? member.roles[0], memberSince: card.memberSince,
    };
  }
  return null;
}

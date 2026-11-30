/**
 * Catalogue unique des catégories, rôles, permissions et capacités contractuelles.
 * L'API s'en sert pour décider (§11.2) ; le portail seulement pour construire ses menus.
 */

// §1.2 — catégories de partenaires
export const PARTNER_TYPES = {
  FLEET_OWNER: { phase: 'MVP' },
  FIELD_MARKETING: { phase: 'MVP' },
  AFFILIATE: { phase: 'MVP' },
  CORPORATE: { phase: 'PHASE_2' },
  TRAVEL_OPERATOR: { phase: 'PHASE_3' },
  GOVERNMENT: { phase: 'PHASE_3' },
} as const;

export type PartnerType = keyof typeof PARTNER_TYPES;

export const MVP_PARTNER_TYPES = (Object.keys(PARTNER_TYPES) as PartnerType[]).filter(
  (type) => PARTNER_TYPES[type].phase === 'MVP',
);

// §3.1 — cycle de vie du partenaire
export const ORGANIZATION_STATUSES = [
  'PROSPECT',
  'IN_REVIEW',
  'DOCUMENTS_REQUIRED',
  'APPROVED',
  'CONTRACTING',
  'ACTIVE',
  'REJECTED',
  'SUSPENDED',
  'CLOSED',
] as const;

export type OrganizationStatus = (typeof ORGANIZATION_STATUSES)[number];

export const ORGANIZATION_LEGAL_TYPES = ['COMPANY', 'ASSOCIATION', 'CHURCH', 'INDIVIDUAL'] as const;

export type OrganizationLegalType = (typeof ORGANIZATION_LEGAL_TYPES)[number];

export const MEMBER_STATUSES = ['INVITED', 'ACTIVE', 'SUSPENDED', 'REMOVED'] as const;

export type MemberStatus = (typeof MEMBER_STATUSES)[number];

// §3.3 — rôles côté organisation partenaire
export const ORG_ROLES = {
  ORG_ADMIN: { phase: 'MVP' },
  ORG_MANAGER: { phase: 'MVP' },
  FLEET_MANAGER: { phase: 'MVP' },
  FIELD_SUPERVISOR: { phase: 'MVP' },
  FIELD_AGENT: { phase: 'MVP' },
  COMMUNITY_LEADER: { phase: 'MVP' },
  COMMUNITY_RELAY: { phase: 'MVP' },
  FINANCE_VIEWER: { phase: 'MVP' },
  FINANCE_MANAGER: { phase: 'MVP' },
  APPROVER: { phase: 'MVP' },
  VIEWER: { phase: 'MVP' },
  HR_MANAGER: { phase: 'PHASE_2' },
  TRAVEL_AGENT: { phase: 'PHASE_3' },
} as const;

export type OrgRole = keyof typeof ORG_ROLES;

// §3.3 — rôles de l'administration Zwanga (back-office)
export const ADMIN_ROLES = [
  'SUPER_ADMIN',
  'PARTNERSHIP_MANAGER',
  'FLEET_MANAGER',
  'OPERATIONS_MANAGER',
  'FINANCE_MANAGER',
  'MARKETING_SUPERVISOR',
  'COMPLIANCE_OFFICER',
  'FRAUD_ANALYST',
  'SUPPORT_AGENT',
] as const;

export type AdminRole = (typeof ADMIN_ROLES)[number];

// §3.4 — périmètres auxquels une attribution de rôle peut être limitée
export const SCOPE_TYPES = ['ORGANIZATION', 'FLEET', 'TEAM', 'COMMUNITY', 'COST_CENTER'] as const;

export type ScopeType = (typeof SCOPE_TYPES)[number];

// §11.1 — codes de fonctionnalités activables par contrat
export const FEATURES = {
  'fleet.registry': { module: 'FLEET' },
  'fleet.vehicles': { module: 'FLEET' },
  'fleet.location': { module: 'FLEET' },
  'fleet.earnings': { module: 'FLEET' },
  'marketing.campaigns': { module: 'MARKETING' },
  'marketing.offline_leads': { module: 'MARKETING' },
  'marketing.incentives': { module: 'MARKETING' },
  'affiliation.referrals': { module: 'AFFILIATION' },
  'affiliation.community': { module: 'AFFILIATION' },
  'payouts.on_demand': { module: 'PAYOUTS' },
  'payouts.automatic': { module: 'PAYOUTS' },
  'reports.export': { module: 'REPORTS' },
} as const;

export type FeatureCode = keyof typeof FEATURES;

export type FeatureModule = (typeof FEATURES)[FeatureCode]['module'];

export function isFeatureCode(value: unknown): value is FeatureCode {
  return typeof value === 'string' && Object.hasOwn(FEATURES, value);
}

/** Une organisation ne peut recevoir au contrat que les capacités de ses catégories. */
export const PARTNER_TYPE_ELIGIBLE_FEATURES: Readonly<Record<PartnerType, readonly FeatureCode[]>> = {
  FLEET_OWNER: [
    'fleet.vehicles',
    'fleet.location',
    'fleet.earnings',
    'payouts.on_demand',
    'payouts.automatic',
    'reports.export',
  ],
  FIELD_MARKETING: [
    'marketing.campaigns',
    'marketing.offline_leads',
    'marketing.incentives',
    'payouts.on_demand',
    'payouts.automatic',
    'reports.export',
  ],
  AFFILIATE: [
    'affiliation.referrals',
    'affiliation.community',
    'payouts.on_demand',
    'payouts.automatic',
  ],
  CORPORATE: [],
  TRAVEL_OPERATOR: [],
  GOVERNMENT: [],
};

export interface PermissionDefinition {
  /** Capacité contractuelle exigée en plus du rôle (null = aucune). */
  readonly feature: FeatureCode | null;
  /** `read` reste permis à une organisation suspendue ou clôturée (l'historique ne disparaît pas). */
  readonly mode: 'read' | 'write';
  /** Disponible avant l'activation, pour compléter le dossier et accepter le contrat (§3.1). */
  readonly onboarding: boolean;
}

const read = (feature: FeatureCode | null, onboarding = false): PermissionDefinition => ({
  feature,
  mode: 'read',
  onboarding,
});
const write = (feature: FeatureCode | null, onboarding = false): PermissionDefinition => ({
  feature,
  mode: 'write',
  onboarding,
});

/** §3.4 — permissions partenaires, convention ressource.action. */
export const PERMISSIONS = {
  'organization.read': read(null, true),
  'organization.update': write(null, true),
  'organization.members.read': read(null, true),
  'organization.members.invite': write(null, true),
  'organization.members.manage': write(null, true),
  'contracts.read': read(null, true),
  'contracts.accept': write(null, true),
  'documents.read': read(null, true),
  'documents.upload': write(null, true),
  'support.tickets': write(null, true),
  'support.tickets.read': read(null, true),
  'vehicles.read': read('fleet.vehicles'),
  'vehicles.request': write('fleet.vehicles'),
  'vehicles.assign_driver': write('fleet.vehicles'),
  // Returned by the real registry API; external receipt confirmation is not a payout.
  'fleet.payments.confirm': write('fleet.registry'),
  'fleet.applications.read': read('fleet.registry'),
  'fleet.applications.review': write('fleet.registry'),
  'vehicles.location.read': read('fleet.location'),
  'trips.read': read('fleet.vehicles'),
  'fleet_earnings.read': read('fleet.earnings'),
  'campaigns.read': read('marketing.campaigns'),
  'leads.create': write('marketing.campaigns'),
  'leads.sync_offline': write('marketing.offline_leads'),
  'recruits.read_team': read('marketing.campaigns'),
  'recruits.read_own': read('marketing.campaigns'),
  'targets.read_own': read('marketing.campaigns'),
  'issues.create': write('marketing.campaigns'),
  'incentives.read': read('marketing.incentives'),
  'referrals.read': read('affiliation.referrals'),
  'referrals.read_community': read('affiliation.community'),
  'referral_links.create': write('affiliation.referrals'),
  'community.manage': write('affiliation.community'),
  'earnings.read': read(null),
  'financials.read': read(null),
  'settlements.read': read(null),
  'invoices.download': read(null),
  'payouts.request': write('payouts.on_demand'),
  'payout_accounts.manage': write(null),
  'reports.export': read('reports.export'),
} satisfies Record<string, PermissionDefinition>;

export type Permission = keyof typeof PERMISSIONS;

export function isPermission(value: unknown): value is Permission {
  return typeof value === 'string' && Object.hasOwn(PERMISSIONS, value);
}

const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];

const READ_FINANCE: Permission[] = ['earnings.read', 'financials.read', 'settlements.read', 'invoices.download'];

/** Matrice rôles → permissions (avant contrat). Le contrat restreint, il n'élargit jamais. */
export const ROLE_PERMISSIONS: Readonly<Record<OrgRole, readonly Permission[]>> = {
  ORG_ADMIN: ALL_PERMISSIONS,
  ORG_MANAGER: ALL_PERMISSIONS.filter(
    (p) => !['organization.members.manage', 'payout_accounts.manage', 'payouts.request'].includes(p),
  ),
  FLEET_MANAGER: [
    'organization.read',
    'contracts.read',
    'documents.read',
    'documents.upload',
    'support.tickets',
    'support.tickets.read',
    'vehicles.read',
    'vehicles.request',
    'vehicles.assign_driver',
    'fleet.payments.confirm',
    'fleet.applications.read',
    'fleet.applications.review',
    'vehicles.location.read',
    'trips.read',
    'fleet_earnings.read',
    'reports.export',
  ],
  FIELD_SUPERVISOR: [
    'organization.read',
    'organization.members.read',
    'support.tickets',
    'support.tickets.read',
    'leads.create',
    'recruits.read_team',
    'recruits.read_own',
    'targets.read_own',
    'issues.create',
  ],
  FIELD_AGENT: [
    'organization.read',
    'support.tickets',
    'support.tickets.read',
    'leads.create',
    'recruits.read_own',
    'targets.read_own',
    'issues.create',
  ],
  COMMUNITY_LEADER: [
    'organization.read',
    'organization.members.read',
    'organization.members.invite',
    'contracts.read',
    'contracts.accept',
    'support.tickets',
    'referrals.read',
    'referrals.read_community',
    'referral_links.create',
    'community.manage',
    'earnings.read',
    'payouts.request',
    'payout_accounts.manage',
  ],
  COMMUNITY_RELAY: [
    'organization.read',
    'support.tickets',
    'referrals.read',
    'referral_links.create',
    'earnings.read',
    'payouts.request',
    'payout_accounts.manage',
  ],
  FINANCE_VIEWER: ['organization.read', ...READ_FINANCE],
  FINANCE_MANAGER: [
    'organization.read',
    'contracts.read',
    ...READ_FINANCE,
    'fleet_earnings.read',
    'payouts.request',
    'payout_accounts.manage',
    'reports.export',
  ],
  APPROVER: ['organization.read', 'contracts.read', ...READ_FINANCE],
  VIEWER: ['organization.read', 'contracts.read', 'documents.read'],
  HR_MANAGER: [],
  TRAVEL_AGENT: [],
};

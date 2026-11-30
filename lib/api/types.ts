import type {
  FeatureCode,
  OrganizationLegalType,
  OrganizationStatus,
  OrgRole,
  PartnerType,
  Permission,
} from '@/lib/domain/catalog';

/**
 * Contrats d'API du §14 (préfixe /api/v1/partners de zwanga-backend). Tant que le backend ne les
 * implémente pas, le relais serveur les simule à l'identique (lib/server/mock/partners-mock.ts).
 */

export interface PartnerIdentity {
  readonly userId: string;
  readonly firstName: string | null;
  readonly lastName: string | null;
  readonly isPhoneVerified: boolean;
}

export interface MyOrganization {
  readonly id: string;
  readonly displayName: string;
  readonly legalType: OrganizationLegalType;
  readonly status: OrganizationStatus;
  readonly membershipStatus: 'INVITED' | 'ACTIVE';
  readonly roles: OrgRole[];
  readonly partnerTypes: { type: PartnerType; status: 'REQUESTED' | 'ACTIVE' | 'SUSPENDED' }[];
}

export interface Capabilities {
  readonly organizationId: string;
  readonly organizationStatus: OrganizationStatus;
  readonly roles: OrgRole[];
  readonly activePartnerTypes: PartnerType[];
  readonly features: FeatureCode[];
  readonly permissions: Permission[];
}

export interface CreateOrganizationInput {
  readonly displayName: string;
  readonly legalName?: string;
  readonly legalType: OrganizationLegalType;
  readonly partnerTypes: PartnerType[];
}

export type FieldLeadStatus = 'CONTACTED' | 'REGISTERED' | 'ONBOARDING' | 'KYC_PENDING' | 'KYC_REJECTED' | 'KYC_APPROVED' | 'READY_TO_DRIVE' | 'FIRST_TRIP';

export interface FieldLead {
  readonly id: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly phone: string;
  readonly city: string;
  readonly status: FieldLeadStatus;
  readonly agentId: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface FieldOverview {
  readonly target: { readonly period: string; readonly goal: number; readonly achieved: number } | null;
  readonly zones: string[];
  readonly leads: FieldLead[];
  readonly summary?: {
    total: number;
    counts: { all: number; progress: number; done: number };
    byStatus: { status: FieldLeadStatus; count: number }[];
    byAgent: { agentId: string; inProgress: number; firstTrip: number }[];
    mine: { stages: { contacted: number; registered: number; kycApproved: number; readyToDrive: number; firstTrip: number }; weeks: { start: string; count: number }[] };
  };
}

export interface FieldTeam {
  readonly organization: { readonly id: string; readonly displayName: string; readonly status: OrganizationStatus };
  readonly myRole: OrgRole;
  readonly members: { readonly userId: string; readonly name: string; readonly role: OrgRole; readonly zones: string[] }[];
  readonly performance: {
    readonly period: string;
    readonly agents: number;
    readonly contacted: number;
    readonly registered: number;
    readonly kycApproved: number;
    readonly readyToDrive: number;
    readonly firstTrips: number;
    readonly targetGoal: number | null;
    readonly targetsDefined: number;
  };
}

export interface FieldEarnings {
  readonly referralCount: number;
  readonly rewardCount: number;
  readonly balances: {
    readonly pendingTokens: number;
    readonly availableTokens: number;
    readonly withdrawnTokens: number;
    readonly availableAmount: number;
    readonly payoutCurrency: string;
    readonly currency: string;
  };
}

export interface FieldDailyReport {
  readonly id: string;
  readonly organizationId: string;
  readonly agentId: string;
  readonly reportDate: string;
  readonly contactsCount: number;
  readonly zone: string | null;
  readonly summary: string;
  readonly obstacles: string | null;
  readonly updatedAt: string;
}

export interface SaveFieldDailyReportInput {
  readonly organizationId: string;
  readonly reportDate: string;
  readonly contactsCount: number;
  readonly zone?: string;
  readonly summary: string;
  readonly obstacles?: string;
}

export interface CreateFieldLeadInput {
  readonly organizationId: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly phone: string;
  readonly city: string;
}

export type FieldTicketStatus = 'OPEN' | 'IN_PROGRESS' | 'WAITING_USER' | 'RESOLVED' | 'CLOSED';
export interface FieldTicket {
  readonly id: string;
  readonly subject: string;
  readonly message: string;
  readonly category: 'DRIVER' | 'TECHNICAL' | 'SAFETY' | 'OTHER';
  readonly status: FieldTicketStatus;
  readonly createdAt: string;
  readonly authorId: string;
}

export interface CreateFieldTicketInput {
  readonly organizationId: string;
  readonly subject: string;
  readonly message: string;
  readonly category: FieldTicket['category'];
  readonly leadId?: string;
}

export interface FieldMember {
  readonly userId: string;
  readonly name: string;
  readonly phone: string | null;
  readonly role: 'ORG_ADMIN' | 'FIELD_AGENT' | 'FIELD_SUPERVISOR';
  readonly status: 'ACTIVE' | 'REMOVED';
}

export const API_ERROR_CODES = [
  'VALIDATION_FAILED',
  'UNAUTHENTICATED',
  'INVALID_CREDENTIALS',
  'TOO_MANY_ATTEMPTS',
  'ACCESS_DENIED',
  'NOT_FOUND',
  'CONFLICT',
  'CSRF_REJECTED',
  'BACKEND_UNAVAILABLE',
  'INTERNAL_ERROR',
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

/** Le portail se fie à `code`, jamais au texte du message. */
export interface ApiErrorBody {
  readonly error: {
    readonly code: ApiErrorCode;
    readonly message: string;
    readonly requestId?: string;
    readonly details?: Record<string, unknown>;
  };
}

export interface SessionInfo {
  readonly identity: PartnerIdentity;
  /** Affiché en bandeau : les données partenaires sont simulées. */
  readonly mock: { readonly partnersApi: boolean; readonly auth: boolean };
}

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

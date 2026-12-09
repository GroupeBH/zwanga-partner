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

export interface FieldZoneLive {
  readonly coverage: { latitude: number; longitude: number; radiusMeters: 5000 } | null;
  readonly zones: string[];
  readonly drivers: { userId: string; firstName: string; lastNameInitial: string; latitude: number; longitude: number; recordedAt: string }[];
  readonly generatedAt: string;
  readonly maxAgeSeconds: number;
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

export interface FieldMonthlyEarnings {
  readonly earnedTokens: number;
  readonly pendingTokens: number;
  readonly releasedTokens: number;
  readonly reversedTokens: number;
  readonly rewardCount: number;
  readonly amounts: { currency: string; amount: number }[];
}
export interface FieldRank {
  readonly name: string;
  readonly team: string;
  readonly rank: number | null;
  readonly registered: number;
  readonly activeDrivers: number;
  readonly isMe: boolean;
}
export interface FieldPerformance {
  readonly period: string;
  readonly currentPeriod: string;
  readonly earliestPeriod: string;
  readonly timezone: string;
  readonly generatedAt: string;
  readonly earnings: FieldMonthlyEarnings;
  readonly bonus: { tokens: number; note: string; awardedAt: string } | null;
  readonly stats: { newReferrals: number; completedTrips: number; contacts: number; registeredDrivers: number; driversWithTrips: number };
  readonly history: (FieldMonthlyEarnings & { period: string; bonusTokens: number })[];
  readonly ranking: { total: number; page: number; hasMore: boolean; me: FieldRank | null; items: FieldRank[] };
  readonly monthlyWinner: { name: string; registered: number; isMe: boolean; awardedAt: string } | null;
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
  /** Premier envoi. Absent avec un backend antérieur à l'historique des rapports. */
  readonly createdAt?: string;
  /** Date de la dernière modification, `null` si le rapport n'a jamais été modifié. */
  readonly modifiedAt?: string | null;
  /** Dernier jour (heure de Kinshasa) où l'agent peut encore le modifier. */
  readonly editableUntil?: string;
}

export interface SaveFieldDailyReportInput {
  readonly organizationId: string;
  readonly reportDate: string;
  readonly contactsCount: number;
  readonly zone?: string;
  readonly summary: string;
  readonly obstacles?: string;
}

/** État du parcours conducteur, calculé par le backend (users/profile-state). */
export type FieldReferralDriverStatus = 'not_requested' | 'identity_required' | 'identity_pending' | 'vehicle_required' | 'ready_to_activate' | 'active' | 'restricted';

/** Filleul direct de l'agent connecté. Nom complet et téléphone ne sont jamais transmis (§2.2). */
export interface FieldReferral {
  readonly userId: string;
  readonly firstName: string;
  readonly lastNameInitial: string;
  readonly driverStatus: FieldReferralDriverStatus;
  readonly identityStatus: 'not_started' | 'pending' | 'approved' | 'rejected';
  readonly confirmedDriver: boolean;
  readonly referredAt: string;
  readonly completedTrips: number;
  readonly firstTripAt: string | null;
  readonly lastTripAt: string | null;
  readonly earnings: {
    readonly rewardCount: number;
    readonly earnedTokens: number;
    readonly pendingTokens: number;
    readonly releasedTokens: number;
    readonly reversedTokens: number;
    readonly earnedAmount: number;
    readonly currency: string | null;
  };
}

export type FieldReferralFilter = 'all' | 'drivers' | 'progress';

export interface FieldReferralPage {
  readonly items: FieldReferral[];
  readonly total: number;
  readonly page: number;
  readonly limit: number;
  readonly counts: Record<FieldReferralFilter, number>;
}

export interface FieldReferralReward {
  readonly id: string;
  readonly sourceType: 'subscription_payment' | 'booking_payment';
  readonly rewardTokens: number;
  readonly status: 'pending' | 'available' | 'reversed';
  readonly createdAt: string;
  readonly holdUntil: string;
}

export interface FieldReferralDetail extends FieldReferral {
  readonly driverCategory: 'private' | 'transport' | 'intercity' | null;
  readonly memberSince: string;
  readonly averageRating: number | null;
  readonly totalRatings: number;
  readonly vehicles: { readonly type: string; readonly brand: string; readonly model: string; readonly color: string; readonly licensePlate: string }[];
  readonly rewardWindowEndsAt: string | null;
  readonly rewards: FieldReferralReward[];
}

export interface FieldReferralTrip {
  readonly id: string;
  /** Trajet privé : le backend masque le départ et l'arrivée. */
  readonly isPrivate: boolean;
  readonly departureLocation: string | null;
  readonly arrivalLocation: string | null;
  readonly departureDate: string;
  readonly completedAt: string | null;
  readonly passengers: number;
}

export type IdentityStatus = 'not_started' | 'pending' | 'approved' | 'rejected';

/** Carte d'agent terrain (§ décision du 4 décembre 2026) : cardId seulement une fois la carte valide. */
export interface FieldAgentCard {
  readonly cardId: string | null;
  readonly valid: boolean;
  readonly firstName: string;
  readonly lastName: string;
  readonly photoUrl: string | null;
  readonly organization: string;
  readonly role: string;
  readonly memberSince: string;
  readonly identityStatus: IdentityStatus;
  readonly requirements: { readonly photo: boolean; readonly names: boolean; readonly identity: boolean };
  readonly organizationActive: boolean;
  readonly eligibleRole: boolean;
  /** Noms vérifiés avec la pièce d'identité : seul le support peut les corriger. */
  readonly namesLocked: boolean;
  readonly administrationManaged: true;
  readonly issuanceStatus: 'DRAFT' | 'ACTIVE' | 'REVOKED';
  readonly updatedAt: string | null;
}

export interface FieldRequest {
  readonly id: string;
  readonly kind: 'CARD_CHANGE' | 'REFERRAL_CLAIM';
  readonly targetUserId: string | null;
  readonly targetFirstName?: string | null;
  readonly targetLastName?: string | null;
  readonly message: string;
  readonly status: 'PENDING' | 'APPROVED' | 'REJECTED';
  readonly createdAt: string;
  readonly reviewNote: string | null;
  readonly reviewedAt: string | null;
}
export interface ReferralCandidate {
  readonly userId: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly createdAt: string;
}
export interface FieldRequestPage { readonly items: FieldRequest[]; readonly hasMore: boolean; readonly page: number }

/** Page publique ouverte par le QR : prénom et initiale seulement. */
export interface PublicFieldAgentCard {
  readonly firstName: string;
  readonly lastNameInitial: string;
  readonly photoUrl: string | null;
  readonly organization: string;
  readonly role: string;
  readonly memberSince: string;
}

/** Extrait de GET /referrals/me : le portail n'utilise que le code et le lien de partage. */
export interface ReferralSummary {
  readonly code: string;
  readonly shareLink: string;
  readonly referralCount: number;
}

/** Lu au clic sur WhatsApp seulement : chiffres au format wa.me (indicatif pays, sans +). */
export interface FieldReferralContact {
  readonly whatsappNumber: string;
}

/** Tous les filleuls de l'agent, lus par pages de 100 pour trier et filtrer sur l'appareil. */
export interface FieldReferralList {
  readonly items: FieldReferral[];
  readonly total: number;
  readonly counts: Record<FieldReferralFilter, number>;
  /** Au-delà de la limite de lecture du portail : la liste affichée est incomplète. */
  readonly truncated: boolean;
}

/** Pourquoi un filleul choisi ne reçoit pas le SMS (calculé par le serveur, numéros jamais transmis). */
export type FieldSmsExclusion = 'notReferral' | 'inactiveAccount' | 'noPhone' | 'invalidPhone' | 'unverifiedPhone' | 'optedOut' | 'frequencyCap' | 'duplicates';

export interface FieldSmsRecent {
  readonly id: string;
  /** Texte envoyé, préfixe de l'agent compris, sans le lien de désinscription. */
  readonly message: string;
  readonly status: 'sending' | 'paused' | 'completed' | 'cancelled' | 'failed' | 'scheduled' | 'draft';
  readonly createdAt: string;
  readonly recipients: number;
  readonly queued: number;
  readonly sent: number;
  readonly failed: number;
  readonly skipped: number;
}

/** GET partners/organizations/:id/field/sms */
export interface FieldSmsStatus {
  readonly enabled: boolean;
  readonly unavailableReason: 'SMS_DISABLED' | 'SMS_NOT_CONFIGURED' | null;
  readonly organizationActive: boolean;
  readonly sendingWindow: { readonly start: string; readonly end: string; readonly timezone: string } | null;
  readonly windowOpen: boolean;
  readonly dailyLimit: number;
  readonly usedToday: number;
  readonly remainingToday: number;
  readonly maxRecipients: number;
  readonly maxSegments: number;
  readonly frequencyCapDays: number | null;
  /** « Grace (agent Zwanga) : », ajouté par le serveur devant le message. */
  readonly prefix: string;
  /** « Stop SMS: https://… », ajouté par le serveur à la fin (lien de désinscription). */
  readonly suffixExample: string | null;
  readonly recent: FieldSmsRecent[];
}

export interface SendFieldSmsInput {
  readonly organizationId: string;
  /** Même identifiant si l'envoi est rejoué après une coupure : le SMS ne part qu'une fois. */
  readonly requestId: string;
  readonly referralIds: string[];
  readonly message: string;
}

export interface FieldSmsResult {
  readonly campaignId: string | null;
  readonly recipients: number;
  readonly segments: number;
  readonly excluded: Record<FieldSmsExclusion, number>;
  readonly replayed: boolean;
  readonly sendingWindow: FieldSmsStatus['sendingWindow'];
  readonly windowOpen: boolean;
}

export interface ConversationMessage {
  readonly id: string;
  readonly senderId: string;
  readonly content: string;
  readonly createdAt: string;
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

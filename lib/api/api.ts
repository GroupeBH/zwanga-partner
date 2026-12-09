import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { BaseQueryFn, FetchArgs, FetchBaseQueryError } from '@reduxjs/toolkit/query';
import type {
  ApiErrorBody,
  ApiErrorCode,
  Capabilities,
  CreateOrganizationInput,
  CreateFieldTicketInput,
  ConversationMessage,
  FieldAgentCard,
  FieldRequest,
  FieldRequestPage,
  ReferralCandidate,
  FieldOverview,
  FieldZoneLive,
  FieldReferralContact,
  FieldReferralDetail,
  FieldReferralFilter,
  FieldReferralList,
  FieldReferralPage,
  FieldSmsResult,
  FieldSmsStatus,
  SendFieldSmsInput,
  FieldReferralTrip,
  FieldTeam,
  FieldEarnings,
  FieldPerformance,
  FieldDailyReport,
  SaveFieldDailyReportInput,
  FieldTicket,
  FieldMember,
  MyOrganization,
  ReferralSummary,
  SessionInfo,
} from './types';
import { API_ERROR_CODES } from './types';

/** Mêmes origine et cookies : le navigateur ne parle qu'aux route handlers du portail. */
const rawBaseQuery = fetchBaseQuery({
  baseUrl: '/api/',
  credentials: 'same-origin',
  prepareHeaders: (headers) => {
    headers.set('x-zp-csrf', '1');
    return headers;
  },
});

const baseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (args, context, extra) => {
  const result = await rawBaseQuery(args, context, extra);
  const url = typeof args === 'string' ? args : args.url;
  // Une API peut répondre 401 pendant que la page est ouverte. Revalider la session dans
  // le layout, qui décidera de la navigation, évite plusieurs rechargements concurrents.
  if (result.error?.status === 401 && !url.startsWith('auth/')) {
    context.dispatch(api.util.invalidateTags(['Session']));
  }
  return result;
};

/** Lecture de toute la liste : 100 par page (maximum du backend), 2 000 filleuls au plus. */
const REFERRAL_PAGE = 100;
const REFERRAL_MAX_PAGES = 20;

/** Code métier du backend (ex. SMS_FIELD_DAILY_LIMIT), hors codes génériques du portail. */
export function backendCode(error: unknown): string | null {
  if (!error || typeof error !== 'object' || !('data' in error)) return null;
  const data = (error as FetchBaseQueryError).data as { code?: unknown; error?: { code?: unknown } } | undefined;
  const code = data?.code ?? data?.error?.code;
  return typeof code === 'string' ? code : null;
}

export function errorCode(error: unknown): ApiErrorCode | 'NETWORK' | null {
  if (!error || typeof error !== 'object' || !('status' in error)) return null;
  const { status, data } = error as FetchBaseQueryError;
  if (status === 'FETCH_ERROR' || status === 'TIMEOUT_ERROR') return 'NETWORK';
  const body = data as (ApiErrorBody & { code?: string }) | undefined;
  const code = typeof body?.error === 'object' ? body.error?.code : body?.code;
  if (code && API_ERROR_CODES.includes(code as ApiErrorCode)) return code as ApiErrorCode;
  if (status === 400) return 'VALIDATION_FAILED';
  if (status === 401) return 'UNAUTHENTICATED';
  if (status === 403) return 'ACCESS_DENIED';
  if (status === 404) return 'NOT_FOUND';
  if (status === 409) return 'CONFLICT';
  if (status === 503) return 'BACKEND_UNAVAILABLE';
  return 'INTERNAL_ERROR';
}

export const api = createApi({
  reducerPath: 'api',
  baseQuery,
  // Réseau mobile instable : les écrans affichés se mettent à jour dès que la connexion revient.
  refetchOnReconnect: true,
  // Fleet : registre réel, contrats et versements (lib/api/fleet-registry.ts, fleet-payments.ts) ; AssetCredits : lib/api/asset-credit.ts.
  tagTypes: ['Session', 'Organizations', 'Capabilities', 'Field', 'Tickets', 'FieldReports', 'FieldEarnings', 'Messages', 'Fleet', 'AssetCredits', 'FieldCard', 'Referral', 'FieldSms'],
  endpoints: (builder) => ({
    session: builder.query<SessionInfo, void>({ query: () => 'auth/session', providesTags: ['Session'] }),
    login: builder.mutation<{ ok: true; nextPath: string }, { phone: string; pin: string }>({
      query: (body) => ({ url: 'auth/login', method: 'POST', body }),
      invalidatesTags: ['Session', 'Organizations', 'Capabilities'],
    }),
    logout: builder.mutation<{ ok: true }, void>({ query: () => ({ url: 'auth/logout', method: 'POST' }) }),

    // §14 — préfixe /api/v1/partners de zwanga-backend, relayé par /api/backend/partners.
    myOrganizations: builder.query<{ items: MyOrganization[] }, void>({
      query: () => 'backend/partners/me/organizations',
      providesTags: ['Organizations'],
    }),
    createOrganization: builder.mutation<MyOrganization, CreateOrganizationInput>({
      query: (body) => ({ url: 'backend/partners/organizations', method: 'POST', body }),
      // L'espace créé est inséré tout de suite : la page suivante l'affiche sans attendre un rechargement.
      async onQueryStarted(_input, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(
            api.util.updateQueryData('myOrganizations', undefined, (draft) => {
              if (!draft.items.some((org) => org.id === data.id)) draft.items.push(data);
            }),
          );
          dispatch(api.util.invalidateTags(['Organizations']));
        } catch {
          // L'erreur est déjà exposée par le hook de la mutation.
        }
      },
    }),
    capabilities: builder.query<Capabilities, string>({
      query: (organizationId) => `backend/partners/organizations/${encodeURIComponent(organizationId)}/capabilities`,
      providesTags: (_result, _error, id) => [{ type: 'Capabilities', id }],
    }),
    fieldOverview: builder.query<FieldOverview, string>({
      query: (id) => `backend/partners/organizations/${encodeURIComponent(id)}/field/overview?view=summary`,
      providesTags: (_result, _error, id) => [{ type: 'Field', id }],
    }),
    fieldLeads: builder.query<{ items: FieldOverview['leads']; total: number; page: number; limit: number }, { organizationId: string; page?: number; search?: string; filter?: 'all' | 'progress' | 'done'; status?: string; id?: string }>({
      query: ({ organizationId, ...params }) => ({ url: `backend/partners/organizations/${encodeURIComponent(organizationId)}/field/leads`, params: { ...params, limit: 25 } }),
      providesTags: (_result, _error, { organizationId }) => [{ type: 'Field', id: organizationId }],
      keepUnusedDataFor: 30,
    }),
    fieldZonesLive: builder.query<FieldZoneLive, string>({
      query: (id) => `backend/partners/organizations/${encodeURIComponent(id)}/field/zones/live`,
      keepUnusedDataFor: 0,
      providesTags: (_result, _error, id) => [{ type: 'Field', id }],
    }),
    fieldTeam: builder.query<FieldTeam, string>({
      query: (id) => `backend/partners/organizations/${encodeURIComponent(id)}/field/team`,
      providesTags: (_result, _error, id) => [{ type: 'Field', id }],
    }),
    fieldPerformance: builder.query<FieldPerformance, { organizationId: string; period?: string; page?: number }>({
      query: ({ organizationId, ...params }) => ({ url: `backend/partners/organizations/${encodeURIComponent(organizationId)}/field/performance`, params }),
      providesTags: (_result, _error, { organizationId }) => [{ type: 'Field', id: organizationId }, { type: 'FieldReports', id: organizationId }],
      keepUnusedDataFor: 30,
    }),
    fieldEarnings: builder.query<FieldEarnings, string>({
      query: (id) => `backend/partners/organizations/${encodeURIComponent(id)}/field/earnings`,
      providesTags: (_result, _error, id) => [{ type: 'FieldEarnings', id }],
    }),
    fieldReports: builder.query<{ items: FieldDailyReport[] }, string>({
      query: (id) => `backend/partners/organizations/${encodeURIComponent(id)}/field/reports`,
      providesTags: (_result, _error, id) => [{ type: 'FieldReports', id }],
    }),
    saveFieldReport: builder.mutation<FieldDailyReport, SaveFieldDailyReportInput>({
      query: ({ organizationId, ...body }) => ({ url: `backend/partners/organizations/${encodeURIComponent(organizationId)}/field/reports`, method: 'POST', body }),
      // La réponse est la dernière version : elle remplace aussitôt l'ancienne à l'écran, avant le rechargement.
      async onQueryStarted({ organizationId }, { dispatch, queryFulfilled }) {
        try {
          const { data: saved } = await queryFulfilled;
          dispatch(api.util.updateQueryData('fieldReports', organizationId, (draft) => {
            const index = draft.items.findIndex((report) => report.id === saved.id);
            if (index >= 0) draft.items[index] = saved;
            else draft.items.push(saved);
            // Même ordre que le serveur : jour le plus récent d'abord.
            draft.items.sort((a, b) => b.reportDate.localeCompare(a.reportDate) || b.updatedAt.localeCompare(a.updatedAt));
          }));
        } catch {
          // Échec : l'écran garde l'état connu, l'erreur est affichée par le formulaire.
        }
      },
      invalidatesTags: (_result, _error, input) => [{ type: 'FieldReports', id: input.organizationId }],
    }),
    // Filleuls de l'agent connecté : jamais ceux d'un collègue, même pour un superviseur.
    fieldReferrals: builder.query<FieldReferralPage, { organizationId: string; page?: number; limit?: number; search?: string; filter?: FieldReferralFilter }>({
      query: ({ organizationId, ...params }) => ({ url: `backend/partners/organizations/${encodeURIComponent(organizationId)}/field/referrals`, params }),
      providesTags: (_result, _error, { organizationId }) => [{ type: 'Field', id: organizationId }],
      keepUnusedDataFor: 30,
    }),
    // Toute la liste, par pages de 100 : tri, filtres et sélection se font sur le téléphone.
    allFieldReferrals: builder.query<FieldReferralList, string>({
      async queryFn(organizationId, _api, _extra, fetchWithBaseQuery) {
        const items: FieldReferralPage['items'][number][] = [];
        for (let page = 1; ; page++) {
          const result = await fetchWithBaseQuery({ url: `backend/partners/organizations/${encodeURIComponent(organizationId)}/field/referrals`, params: { page, limit: REFERRAL_PAGE, filter: 'all' } });
          if (result.error) return { error: result.error };
          const data = result.data as FieldReferralPage;
          items.push(...data.items);
          const done = items.length >= data.total || data.items.length < REFERRAL_PAGE;
          if (done || page >= REFERRAL_MAX_PAGES) return { data: { items, total: data.total, counts: data.counts, truncated: !done } };
        }
      },
      providesTags: (_result, _error, organizationId) => [{ type: 'Field', id: organizationId }],
      keepUnusedDataFor: 60,
    }),
    fieldReferral: builder.query<FieldReferralDetail, { organizationId: string; userId: string }>({
      query: ({ organizationId, userId }) => `backend/partners/organizations/${encodeURIComponent(organizationId)}/field/referrals/${encodeURIComponent(userId)}`,
      providesTags: (_result, _error, { organizationId }) => [{ type: 'Field', id: organizationId }],
    }),
    fieldReferralTrips: builder.query<{ items: FieldReferralTrip[]; total: number; page: number; limit: number }, { organizationId: string; userId: string; page: number; limit: number }>({
      query: ({ organizationId, userId, ...params }) => ({ url: `backend/partners/organizations/${encodeURIComponent(organizationId)}/field/referrals/${encodeURIComponent(userId)}/trips`, params }),
      providesTags: (_result, _error, { organizationId }) => [{ type: 'Field', id: organizationId }],
      keepUnusedDataFor: 30,
    }),
    fieldCard: builder.query<FieldAgentCard, string>({
      query: (id) => `backend/partners/organizations/${encodeURIComponent(id)}/field/card`,
      providesTags: (_result, _error, id) => [{ type: 'FieldCard', id }],
    }),
    // Code et lien du programme de parrainage Zwanga : les mêmes que dans l'application mobile.
    referralSummary: builder.query<ReferralSummary, void>({
      query: () => 'backend/referrals/me',
      providesTags: ['Referral'],
    }),
    // Photo et noms du compte Zwanga (PUT /users/me), par la route dédiée du portail (envoi multipart).
    updateProfile: builder.mutation<{ ok: true }, FormData>({
      query: (body) => ({ url: 'profile', method: 'PUT', body }),
      invalidatesTags: ['FieldCard', 'Session'],
    }),
    // Le numéro sort du store dès la fermeture du panneau WhatsApp (dérogation au §2.2 demandée par l'utilisateur).
    fieldReferralContact: builder.query<FieldReferralContact, { organizationId: string; userId: string }>({
      query: ({ organizationId, userId }) => `backend/partners/organizations/${encodeURIComponent(organizationId)}/field/referrals/${encodeURIComponent(userId)}/contact`,
      keepUnusedDataFor: 0,
    }),
    // SMS envoyés par Zwanga : l'agent choisit des filleuls, le serveur résout les numéros sans les renvoyer.
    fieldSmsStatus: builder.query<FieldSmsStatus, string>({
      query: (id) => `backend/partners/organizations/${encodeURIComponent(id)}/field/sms`,
      providesTags: (_result, _error, id) => [{ type: 'FieldSms', id }],
    }),
    sendFieldSms: builder.mutation<FieldSmsResult, SendFieldSmsInput>({
      query: ({ organizationId, ...body }) => ({ url: `backend/partners/organizations/${encodeURIComponent(organizationId)}/field/sms`, method: 'POST', body }),
      invalidatesTags: (_result, _error, { organizationId }) => [{ type: 'FieldSms', id: organizationId }],
    }),
    // Messagerie Zwanga existante : le filleul reçoit le message dans l'application mobile.
    openConversation: builder.mutation<{ id: string }, string>({
      query: (userId) => ({ url: 'backend/conversations/direct', method: 'POST', body: { userId } }),
    }),
    conversationMessages: builder.query<{ data: ConversationMessage[] }, string>({
      query: (id) => ({ url: `backend/conversations/${encodeURIComponent(id)}/messages/page`, params: { limit: 50 } }),
      providesTags: (_result, _error, id) => [{ type: 'Messages', id }],
    }),
    sendMessage: builder.mutation<ConversationMessage, { conversationId: string; content: string }>({
      query: ({ conversationId, content }) => ({ url: `backend/conversations/${encodeURIComponent(conversationId)}/messages`, method: 'POST', body: { content } }),
      invalidatesTags: (_result, _error, { conversationId }) => [{ type: 'Messages', id: conversationId }],
    }),
    fieldTickets: builder.query<{ items: FieldTicket[] }, string>({
      query: (id) => `backend/partners/organizations/${encodeURIComponent(id)}/field/tickets`,
      providesTags: (_result, _error, id) => [{ type: 'Tickets', id }],
    }),
    fieldRequests: builder.query<FieldRequestPage, { organizationId: string; kind: FieldRequest['kind']; page?: number }>({
      query: ({ organizationId, ...params }) => ({ url: `backend/partners/organizations/${encodeURIComponent(organizationId)}/field/requests`, params }),
      providesTags: (_result, _error, { organizationId }) => [{ type: 'Tickets', id: `requests:${organizationId}` }],
    }),
    createFieldRequest: builder.mutation<FieldRequest, { organizationId: string; kind: FieldRequest['kind']; message: string; targetUserId?: string }>({
      query: ({ organizationId, ...body }) => ({ url: `backend/partners/organizations/${encodeURIComponent(organizationId)}/field/requests`, method: 'POST', body }),
      invalidatesTags: (_result, _error, { organizationId }) => [{ type: 'Tickets', id: `requests:${organizationId}` }],
    }),
    referralCandidates: builder.query<{ items: ReferralCandidate[]; hasMore: boolean; page: number }, { organizationId: string; search: string; page: number }>({
      query: ({ organizationId, ...params }) => ({ url: `backend/partners/organizations/${encodeURIComponent(organizationId)}/field/referral-candidates`, params }),
      keepUnusedDataFor: 0,
    }),
    createFieldTicket: builder.mutation<FieldTicket, CreateFieldTicketInput>({
      query: ({ organizationId, ...body }) => ({
        url: `backend/partners/organizations/${encodeURIComponent(organizationId)}/field/tickets`, method: 'POST', body,
      }),
      invalidatesTags: (_result, _error, input) => [{ type: 'Tickets', id: input.organizationId }],
    }),
    fieldMembers: builder.query<{ items: FieldMember[] }, string>({
      query: (id) => `backend/partners/organizations/${encodeURIComponent(id)}/field/members`,
      providesTags: (_result, _error, id) => [{ type: 'Field', id }],
    }),
    mockActivateOrganization: builder.mutation<MyOrganization, string>({
      query: (organizationId) => ({
        url: `backend/partners/__mock/organizations/${encodeURIComponent(organizationId)}/activate`,
        method: 'POST',
      }),
      invalidatesTags: (_result, _error, id) => ['Organizations', { type: 'Capabilities', id }],
    }),
  }),
});

export const {
  useSessionQuery,
  useLoginMutation,
  useLogoutMutation,
  useMyOrganizationsQuery,
  useCreateOrganizationMutation,
  useCapabilitiesQuery,
  useMockActivateOrganizationMutation,
  useFieldOverviewQuery,
  useFieldLeadsQuery,
  useFieldTeamQuery,
  useFieldZonesLiveQuery,
  useFieldEarningsQuery,
  useFieldPerformanceQuery,
  useFieldReportsQuery,
  useSaveFieldReportMutation,
  useFieldReferralsQuery,
  useAllFieldReferralsQuery,
  useFieldSmsStatusQuery,
  useSendFieldSmsMutation,
  useFieldReferralQuery,
  useFieldReferralTripsQuery,
  useFieldReferralContactQuery,
  useFieldCardQuery,
  useReferralSummaryQuery,
  useUpdateProfileMutation,
  useOpenConversationMutation,
  useConversationMessagesQuery,
  useSendMessageMutation,
  useFieldTicketsQuery,
  useFieldRequestsQuery,
  useCreateFieldRequestMutation,
  useReferralCandidatesQuery,
  useCreateFieldTicketMutation,
  useFieldMembersQuery,
} = api;

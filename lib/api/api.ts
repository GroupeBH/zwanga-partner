import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { BaseQueryFn, FetchArgs, FetchBaseQueryError } from '@reduxjs/toolkit/query';
import type {
  ApiErrorBody,
  ApiErrorCode,
  Capabilities,
  CreateOrganizationInput,
  CreateFieldLeadInput,
  CreateFieldTicketInput,
  FieldOverview,
  FieldTeam,
  FieldEarnings,
  FieldDailyReport,
  SaveFieldDailyReportInput,
  FieldTicket,
  FieldMember,
  MyOrganization,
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
  // Fleet : registre réel, contrats et versements (lib/api/fleet-registry.ts, fleet-payments.ts) ; AssetCredits : lib/api/asset-credit.ts.
  tagTypes: ['Session', 'Organizations', 'Capabilities', 'Field', 'Tickets', 'FieldReports', 'FieldEarnings', 'Fleet', 'AssetCredits'],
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
    fieldTeam: builder.query<FieldTeam, string>({
      query: (id) => `backend/partners/organizations/${encodeURIComponent(id)}/field/team`,
      providesTags: (_result, _error, id) => [{ type: 'Field', id }],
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
      invalidatesTags: (_result, _error, input) => [{ type: 'FieldReports', id: input.organizationId }],
    }),
    createFieldLead: builder.mutation<FieldOverview['leads'][number], CreateFieldLeadInput>({
      query: ({ organizationId, ...body }) => ({
        url: `backend/partners/organizations/${encodeURIComponent(organizationId)}/field/leads`, method: 'POST', body,
      }),
      invalidatesTags: (_result, _error, input) => [{ type: 'Field', id: input.organizationId }],
    }),
    fieldTickets: builder.query<{ items: FieldTicket[] }, string>({
      query: (id) => `backend/partners/organizations/${encodeURIComponent(id)}/field/tickets`,
      providesTags: (_result, _error, id) => [{ type: 'Tickets', id }],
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
  useFieldEarningsQuery,
  useFieldReportsQuery,
  useSaveFieldReportMutation,
  useCreateFieldLeadMutation,
  useFieldTicketsQuery,
  useCreateFieldTicketMutation,
  useFieldMembersQuery,
} = api;

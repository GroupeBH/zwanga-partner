import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { BaseQueryFn, FetchArgs, FetchBaseQueryError } from '@reduxjs/toolkit/query';
import type {
  ApiErrorBody,
  ApiErrorCode,
  Capabilities,
  CreateOrganizationInput,
  MyOrganization,
  SessionInfo,
} from './types';

/** Mêmes origine et cookies : le navigateur ne parle qu'aux route handlers du portail. */
const rawBaseQuery = fetchBaseQuery({
  baseUrl: '/api/',
  credentials: 'same-origin',
  prepareHeaders: (headers) => {
    headers.set('x-zp-csrf', '1');
    return headers;
  },
});

const baseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (args, api, extra) => {
  const result = await rawBaseQuery(args, api, extra);
  const url = typeof args === 'string' ? args : args.url;
  // Session perdue ailleurs que sur l'écran de connexion : retour à la connexion.
  if (result.error?.status === 401 && !url.startsWith('auth/') && typeof window !== 'undefined') {
    window.location.assign('/connexion?expiree=1');
  }
  return result;
};

export function errorCode(error: unknown): ApiErrorCode | 'NETWORK' | null {
  if (!error || typeof error !== 'object' || !('status' in error)) return null;
  const { status, data } = error as FetchBaseQueryError;
  if (status === 'FETCH_ERROR' || status === 'TIMEOUT_ERROR') return 'NETWORK';
  return (data as ApiErrorBody | undefined)?.error?.code ?? 'INTERNAL_ERROR';
}

export const api = createApi({
  reducerPath: 'api',
  baseQuery,
  tagTypes: ['Session', 'Organizations', 'Capabilities'],
  endpoints: (builder) => ({
    session: builder.query<SessionInfo, void>({ query: () => 'auth/session', providesTags: ['Session'] }),
    login: builder.mutation<{ ok: true }, { phone: string; pin: string }>({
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
} = api;

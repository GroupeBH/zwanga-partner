import { api } from './api';
export type ApplicationStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';
export interface FleetApplication {
  id: string; userId: string; organizationId: string; firstName: string; lastName: string;
  phone: string; isDriver: boolean; applicantActive: boolean; message: string;
  status: ApplicationStatus; decisionNote: string | null; createdAt: string;
}
const path = (org: string) => `backend/partners/organizations/${encodeURIComponent(org)}/fleet-applications`;
export const applicationsApi = api.injectEndpoints({
  endpoints: b => ({
    fleetApplications: b.query<{ items: FleetApplication[]; total: number; page: number; limit: number }, { organizationId: string; page?: number; status?: ApplicationStatus }>({
      query: ({ organizationId, ...params }) => ({ url: path(organizationId), params: { ...params, limit: 20 } }),
      providesTags: ['Fleet'],
    }),
    reviewFleetApplication: b.mutation<{ id: string; status: ApplicationStatus }, { organizationId: string; id: string; status: 'ACCEPTED' | 'REJECTED'; note?: string }>({
      query: ({ organizationId, id, ...body }) => ({ url: `${path(organizationId)}/${encodeURIComponent(id)}/review`, method: 'POST', body }),
      invalidatesTags: ['Fleet'],
    }),
  }),
});
export const { useFleetApplicationsQuery, useReviewFleetApplicationMutation } = applicationsApi;

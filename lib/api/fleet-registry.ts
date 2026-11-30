import { api } from './api';
import type { RegistryVehicleStatus } from '@/lib/fleet-registry';
export interface RegistryVehicle {
  id: string;
  plate: string;
  brand: string;
  model: string;
  color: string;
  seats: number;
  status: RegistryVehicleStatus;
  createdAt: string;
  verifiedAt: string | null;
  assignmentId: string | null;
  /** Seule une affectation ouverte est jointe : PENDING (accord attendu) ou ACTIVE. */
  assignmentStatus: 'PENDING' | 'ACTIVE' | null;
  driverId: string | null;
  /** Renseigné seulement pour une affectation acceptée. */
  driverName: string | null;
  terms: string | null;
}
const path = (org: string) =>
  `backend/partners/organizations/${encodeURIComponent(org)}/fleet-registry`;
export const registryApi = api.injectEndpoints({
  endpoints: (b) => ({
    pendingFleetReview: b.query<
      {
        items: {
          id: string;
          plate: string;
          brand: string;
          model: string;
          organizationName: string;
        }[];
      },
      void
    >({
      query: () => 'backend/partners/fleet-registry/review',
      providesTags: ['Fleet'],
    }),
    fleetRegistry: b.query<
      { items: RegistryVehicle[]; total: number; limit: number },
      string
    >({ query: path, providesTags: (_r, _e, id) => [{ type: 'Fleet', id }] }),
    registerFleetVehicle: b.mutation<
      { id: string },
      {
        organizationId: string;
        plate: string;
        brand: string;
        model: string;
        color: string;
        seats: number;
      }
    >({
      query: ({ organizationId, ...body }) => ({
        url: path(organizationId),
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Fleet'],
    }),
    registryAssignment: b.mutation<
      { id: string },
      {
        organizationId: string;
        vehicleId: string;
        driverId: string;
        terms: string;
        periodicAmountMinor?: number;
        paymentPeriod?: 'DAILY' | 'WEEKLY' | 'MONTHLY';
      }
    >({
      query: ({ organizationId, vehicleId, ...body }) => ({
        url: `${path(organizationId)}/${encodeURIComponent(vehicleId)}/assign`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Fleet'],
    }),
    closeRegistryAssignment: b.mutation<
      { id: string },
      { organizationId: string; vehicleId: string }
    >({
      query: ({ organizationId, vehicleId }) => ({
        url: `${path(organizationId)}/${encodeURIComponent(vehicleId)}/close`,
        method: 'POST',
      }),
      invalidatesTags: ['Fleet'],
    }),
    registryState: b.mutation<
      { id: string },
      {
        organizationId: string;
        vehicleId: string;
        status: 'AVAILABLE' | 'PAUSED';
      }
    >({
      query: ({ organizationId, vehicleId, ...body }) => ({
        url: `${path(organizationId)}/${encodeURIComponent(vehicleId)}/state`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Fleet'],
    }),
    reviewRegistryVehicle: b.mutation<
      { id: string },
      { vehicleId: string; appVehicleId: string; verificationReference: string }
    >({
      query: ({ vehicleId, ...body }) => ({
        url: `backend/partners/fleet-registry/${encodeURIComponent(vehicleId)}/review`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Fleet'],
    }),
  }),
});
export const {
  usePendingFleetReviewQuery,
  useFleetRegistryQuery,
  useRegisterFleetVehicleMutation,
  useRegistryAssignmentMutation,
  useCloseRegistryAssignmentMutation,
  useRegistryStateMutation,
  useReviewRegistryVehicleMutation,
} = registryApi;

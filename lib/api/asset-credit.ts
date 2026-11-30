import { api } from './api';
export type AssetKind = 'phone' | 'helmet' | 'gps_tracker' | 'delivery_equipment' | 'equipment' | 'vehicle';
export interface AssetProduct { kind: AssetKind; label: string; enabled: boolean }
export interface Credit {
  id: string;
  driverId: string;
  label: string;
  principalMinor: string;
  cashPriceMinor?: string | null;
  creditFeeMinor?: string | null;
  costDisclosureVersion?: string | null;
  installmentCount?: number | null;
  installmentPeriod?: 'week' | 'month' | null;
  minimumDueMinor?: number;
  installments?: { ordinal: number; dueAt: string | null; amountMinor: number; remainingMinor: number }[];
  paidMinor: string;
  dueMinor: string;
  status: string;
  terms: string;
  assetKind: string;
  policyVersion: string;
  repaymentBps: number;
  commissionBps?: number;
  totalRepaymentBps?: number;
  policyText?: string;
  entries?: {
    id: string;
    kind: string;
    amountMinor: string;
    dueDeltaMinor: string;
    createdAt: string;
  }[];
}
const base = 'backend/partners/asset-credits';
export const creditApi = api.injectEndpoints({
  endpoints: (b) => ({
    assetProducts: b.query<{ items: AssetProduct[] }, void>({
      query: () => `${base}/products`,
      providesTags: ['AssetCredits'],
    }),
    assetAccess: b.query<{ canRead: boolean; canManage: boolean }, void>({
      query: () => `${base}/access`,
    }),
    assetCreditAdmin: b.query<{ items: Credit[]; policyText: string }, void>({
      query: () => `${base}/admin`,
      providesTags: ['AssetCredits'],
    }),
    assetCreditAdminDetail: b.query<Credit, string>({
      query: (id) => `${base}/admin/${encodeURIComponent(id)}`,
      providesTags: ['AssetCredits'],
    }),
    assetCreditApplications: b.query<
      {
        items: {
          id: string;
          driverId: string;
          assetKind: AssetKind;
          notes: string;
          status: string;
          createdAt: string;
        }[];
      },
      void
    >({
      query: () => `${base}/admin-requests`,
      providesTags: ['AssetCredits'],
    }),
    offerAssetCredit: b.mutation<
      { id: string },
      {
        mutationId: string;
        driverId: string;
        label: string;
        principalMinor: number;
        cashPriceMinor: number;
        creditFeeMinor: number;
        installmentCount?: number;
        installmentPeriod?: 'week' | 'month';
        repaymentBps: number;
        terms: string;
        validationReference: string;
        assetKind: AssetKind;
      }
    >({
      query: (body) => ({ url: `${base}/admin`, method: 'POST', body }),
      invalidatesTags: ['AssetCredits'],
    }),
    deliverAssetCredit: b.mutation<
      { id: string },
      { id: string; deliveryReference: string; assetReference: string }
    >({
      query: ({ id, ...body }) => ({
        url: `${base}/admin/${encodeURIComponent(id)}/activate`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['AssetCredits'],
    }),
  }),
});
export const {
  useAssetProductsQuery,
  useAssetAccessQuery,
  useAssetCreditAdminQuery,
  useAssetCreditApplicationsQuery,
  useAssetCreditAdminDetailQuery,
  useOfferAssetCreditMutation,
  useDeliverAssetCreditMutation,
} = creditApi;

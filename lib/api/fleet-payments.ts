import { api } from './api';
import type { ContractStatus, PaymentPeriod, PaymentStatus } from '@/lib/fleet-registry';
export interface FleetContract {
  id: string; status: ContractStatus; plate: string; brand: string; model: string;
  /** Nom connu seulement après acceptation par le conducteur. */
  driverName?: string | null; requestedAt?: string; organizationName?: string;
  terms: string; periodicAmountMinor: string | null; paymentPeriod: PaymentPeriod | null;
}
export interface FleetPayment {
  id: string; amountMinor: string; paidOn: string; reference: string; periodLabel: string;
  status: PaymentStatus; decisionNote: string | null; createdAt?: string; decidedAt?: string | null;
}
const path = (organizationId: string) => 'backend/partners/organizations/'+encodeURIComponent(organizationId)+'/fleet-assignments';
export const paymentsApi=api.injectEndpoints({
  endpoints: b=>({
    fleetContracts: b.query<{items:FleetContract[];nextCursor:string|null},{organizationId:string;before?:string}>({
      query:({organizationId,...params})=>({url:path(organizationId),params}),
      providesTags:['Fleet'],
    }),
    fleetPayments: b.query<{assignment:FleetContract;items:FleetPayment[];nextCursor:string|null;confirmedMinor:string;declaredMinor:string},{organizationId:string;id:string;before?:string}>({
      query:({organizationId,id,...params})=>({url:path(organizationId)+'/'+encodeURIComponent(id)+'/payments',params}),
      providesTags:['Fleet'],
    }),
    decideFleetPayment: b.mutation<{id:string;status:string},{organizationId:string;id:string;paymentId:string;confirm:boolean;note?:string}>({
      query:({organizationId,id,paymentId,...body})=>({url:path(organizationId)+'/'+encodeURIComponent(id)+'/payments/'+encodeURIComponent(paymentId)+'/decide',method:'POST',body}),
      invalidatesTags:['Fleet'],
    }),
  }),
});
export const {useFleetContractsQuery,useFleetPaymentsQuery,useDecideFleetPaymentMutation}=paymentsApi;

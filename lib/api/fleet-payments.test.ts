import { describe, expect, it, vi } from 'vitest';
const capture=vi.hoisted(()=>({endpoints:{} as Record<string,any>}));
vi.mock('./api',()=>({api:{injectEndpoints:({endpoints}:any)=>{
  capture.endpoints=endpoints({query:(v:any)=>v,mutation:(v:any)=>v});return {};
}}}));
import './fleet-payments';
describe('fleet external payment API',()=>{
  it('uses real organization-scoped API routes, never mock or wallet endpoints',()=>{
    expect(capture.endpoints.fleetPayments.query({organizationId:'o/a',id:'a/b',before:'31'})).toEqual({
      url:'backend/partners/organizations/o%2Fa/fleet-assignments/a%2Fb/payments',params:{before:'31'},
    });
    expect(capture.endpoints.decideFleetPayment.query({organizationId:'org',id:'assignment',paymentId:'payment',confirm:false,note:'Non reçu'})).toEqual({
      url:'backend/partners/organizations/org/fleet-assignments/assignment/payments/payment/decide',
      method:'POST',body:{confirm:false,note:'Non reçu'},
    });
    expect(capture.endpoints.decideFleetPayment.invalidatesTags).toEqual(['Fleet']);
  });
});

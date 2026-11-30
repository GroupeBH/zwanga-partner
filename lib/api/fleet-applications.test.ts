import { describe, expect, it, vi } from 'vitest';
const capture = vi.hoisted(() => ({ endpoints: {} as Record<string, any> }));
vi.mock('./api', () => ({ api: { injectEndpoints: ({ endpoints }: any) => {
  capture.endpoints = endpoints({ query: (v: any) => v, mutation: (v: any) => v }); return {};
} } }));
import './fleet-applications';
describe('fleet application API', () => {
  it('pages and filters on the actual fleet-scoped backend', () => {
    expect(capture.endpoints.fleetApplications.query({ organizationId: 'o/a', page: 2, status: 'ACCEPTED' })).toEqual({
      url: 'backend/partners/organizations/o%2Fa/fleet-applications', params: { page: 2, status: 'ACCEPTED', limit: 20 },
    });
  });
  it('sends no reviewer identity and invalidates the fleet on review', () => {
    expect(capture.endpoints.reviewFleetApplication.query({ organizationId: 'org', id: 'a/b', status: 'ACCEPTED', note: 'Bienvenue' })).toEqual({
      url: 'backend/partners/organizations/org/fleet-applications/a%2Fb/review', method: 'POST', body: { status: 'ACCEPTED', note: 'Bienvenue' },
    });
    expect(capture.endpoints.reviewFleetApplication.invalidatesTags).toEqual(['Fleet']);
  });
});

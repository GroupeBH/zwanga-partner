import { describe, expect, it } from 'vitest';
import { fieldLandingPath, isFieldOnlyAccount, loginLandingPath } from './field-routing';
import type { MyOrganization } from './api/types';

const field = {
  id: '11111111-1111-4111-8111-111111111111', status: 'ACTIVE', membershipStatus: 'ACTIVE',
  roles: ['FIELD_AGENT'], partnerTypes: [{ type: 'FIELD_MARKETING', status: 'ACTIVE' }],
} as MyOrganization;

describe('field agent landing', () => {
  it('opens an assigned active field space directly and removes company creation', () => {
    expect(fieldLandingPath([field])).toBe(`/o/${field.id}/terrain`);
    expect(isFieldOnlyAccount([field])).toBe(true);
  });

  it('does not route an inactive team or a non-field partner to the agent workspace', () => {
    expect(fieldLandingPath([{ ...field, status: 'SUSPENDED' }])).toBeNull();
    expect(fieldLandingPath([{ ...field, partnerTypes: [{ type: 'AFFILIATE', status: 'ACTIVE' }] }])).toBeNull();
  });

  it('keeps organization creation available to a user who administers another space', () => {
    const community = { ...field, id: '22222222-2222-4222-8222-222222222222', roles: ['ORG_ADMIN'], partnerTypes: [{ type: 'AFFILIATE', status: 'ACTIVE' }] } as MyOrganization;
    expect(isFieldOnlyAccount([field, community])).toBe(false);
    expect(fieldLandingPath([field, community])).toBe(`/o/${field.id}/terrain`);
  });
});

describe('landing after login', () => {
  const fleet = { ...field, id: '33333333-3333-4333-8333-333333333333', roles: ['ORG_MANAGER'], partnerTypes: [{ type: 'FLEET_OWNER', status: 'ACTIVE' }] } as MyOrganization;

  it('opens the only active space directly: field workspace for an agent, dashboard otherwise', () => {
    expect(loginLandingPath([field])).toBe(`/o/${field.id}/terrain`);
    expect(loginLandingPath([fleet])).toBe(`/o/${fleet.id}`);
    expect(loginLandingPath([{ ...fleet, status: 'PROSPECT', roles: ['ORG_ADMIN'] }])).toBe(`/o/${fleet.id}`);
  });

  it('lets a fleet manager who is also a field agent choose instead of forcing the field workspace', () => {
    expect(loginLandingPath([field, fleet])).toBe('/organisations');
    expect(loginLandingPath([fleet, field])).toBe('/organisations');
  });

  it('shows the space list when nothing is active yet', () => {
    expect(loginLandingPath([])).toBe('/organisations');
    expect(loginLandingPath([{ ...fleet, membershipStatus: 'INVITED' }])).toBe('/organisations');
    expect(loginLandingPath([{ ...fleet, membershipStatus: 'INVITED' }, field])).toBe(`/o/${field.id}/terrain`);
  });
});

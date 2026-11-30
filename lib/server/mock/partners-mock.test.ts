import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Capabilities, MyOrganization, PartnerIdentity } from '@/lib/api/types';
import { handlePartnersMock, MockStore } from './partners-mock';

const alice: PartnerIdentity = { userId: '11111111-1111-4111-8111-111111111111', firstName: 'Alice', lastName: null, isPhoneVerified: true };
const bob: PartnerIdentity = { userId: '22222222-2222-4222-8222-222222222222', firstName: 'Bob', lastName: null, isPhoneVerified: true };

describe('partners API simulation', () => {
  let store: MockStore;
  const call = (who: PartnerIdentity, method: string, path: string, body?: unknown) =>
    handlePartnersMock(method, path, who, body, store);
  const create = (who: PartnerIdentity, partnerTypes: string[]) =>
    call(who, 'POST', 'organizations', { displayName: 'Église Béthel', legalType: 'CHURCH', partnerTypes })
      .body as MyOrganization;
  const createField = () => {
    process.env.PARTNERS_AUTH_MOCK = 'true';
    const org = (call(alice, 'GET', 'me/organizations').body as { items: MyOrganization[] }).items[0];
    delete process.env.PARTNERS_AUTH_MOCK;
    store.organizations.get(org.id)!.members[0].roles = ['FIELD_SUPERVISOR'];
    return org;
  };

  beforeEach(() => {
    store = { organizations: new Map() };
  });
  afterEach(() => {
    delete process.env.PARTNERS_FLEET_MODULE_ENABLED;
  });

  it('creates a PROSPECT organization whose creator is ORG_ADMIN', () => {
    const org = create(alice, ['AFFILIATE']);
    expect(org).toMatchObject({ status: 'PROSPECT', roles: ['ORG_ADMIN'], partnerTypes: [{ type: 'AFFILIATE', status: 'REQUESTED' }] });
    expect(call(alice, 'GET', 'me/organizations').body).toEqual({ items: [org] });
  });

  it('refuses categories outside the MVP and duplicates', () => {
    expect(call(alice, 'POST', 'organizations', { displayName: 'X Corp', legalType: 'COMPANY', partnerTypes: ['CORPORATE'] }).status).toBe(400);
    expect(call(alice, 'POST', 'organizations', { displayName: 'X', legalType: 'CHURCH', partnerTypes: ['AFFILIATE'] }).status).toBe(400);
    expect(
      call(alice, 'POST', 'organizations', { displayName: 'Béthel', legalType: 'CHURCH', partnerTypes: ['AFFILIATE', 'AFFILIATE'] }).status,
    ).toBe(400);
  });

  it('isolates organizations and hides whether one exists', () => {
    const org = create(alice, ['AFFILIATE']);
    expect(call(bob, 'GET', 'me/organizations').body).toEqual({ items: [] });
    const foreign = call(bob, 'GET', `organizations/${org.id}/capabilities`);
    const missing = call(bob, 'GET', 'organizations/33333333-3333-4333-8333-333333333333/capabilities');
    expect(foreign).toEqual(missing);
    expect(foreign.status).toBe(403);
    expect(call(bob, 'POST', `__mock/organizations/${org.id}/activate`).status).toBe(403);
  });

  it('only opens onboarding permissions before validation', () => {
    const org = create(alice, ['AFFILIATE']);
    const caps = call(alice, 'GET', `organizations/${org.id}/capabilities`).body as Capabilities;
    expect(caps.features).toEqual([]);
    expect(caps.permissions).toContain('contracts.accept');
    expect(caps.permissions).not.toContain('referral_links.create');
  });

  it('opens category features once validated, but keeps the fleet module off by default', () => {
    const affiliate = create(alice, ['AFFILIATE']);
    call(alice, 'POST', `__mock/organizations/${affiliate.id}/activate`);
    const caps = call(alice, 'GET', `organizations/${affiliate.id}/capabilities`).body as Capabilities;
    expect(caps.permissions).toEqual(expect.arrayContaining(['referral_links.create', 'payouts.request']));
    expect(caps.permissions).not.toContain('vehicles.read');

    const owner = create(alice, ['FLEET_OWNER']);
    call(alice, 'POST', `__mock/organizations/${owner.id}/activate`);
    expect((call(alice, 'GET', `organizations/${owner.id}/capabilities`).body as Capabilities).permissions).not.toContain('vehicles.read');
    process.env.PARTNERS_FLEET_MODULE_ENABLED = 'true';
    expect((call(alice, 'GET', `organizations/${owner.id}/capabilities`).body as Capabilities).permissions).toContain('vehicles.read');
  });

  it('keeps history readable but blocks operations when suspended', () => {
    const org = create(alice, ['AFFILIATE']);
    call(alice, 'POST', `__mock/organizations/${org.id}/activate`);
    store.organizations.get(org.id)!.status = 'SUSPENDED';
    const caps = call(alice, 'GET', `organizations/${org.id}/capabilities`).body as Capabilities;
    expect(caps.permissions).toContain('earnings.read');
    expect(caps.permissions).not.toContain('payouts.request');
  });

  it('answers unknown routes with a stable error code', () => {
    expect(call(alice, 'GET', 'nope')).toEqual({ status: 404, body: { error: { code: 'NOT_FOUND', message: 'Ressource inconnue', details: undefined } } });
  });

  it('keeps an agent on their own drivers and tickets while a supervisor can see the team', () => {
    const org = createField();
    const base = `organizations/${org.id}/field`;
    store.organizations.get(org.id)!.members.push({ userId: bob.userId, status: 'ACTIVE', roles: ['FIELD_AGENT'] });
    const aliceLead = call(alice, 'POST', `${base}/leads`, { firstName: 'Jean', lastName: 'Kabuya', phone: '0812345678', city: 'Kinshasa' });
    const bobLead = call(bob, 'POST', `${base}/leads`, { firstName: 'Paul', lastName: 'Ilunga', phone: '0898765432', city: 'Goma' });
    expect(aliceLead.status).toBe(201);
    expect(bobLead.status).toBe(201);
    expect((call(bob, 'GET', `${base}/overview`).body as { leads: unknown[] }).leads).toHaveLength(1);
    expect(call(bob, 'GET', `${base}/overview?view=summary`).body).toMatchObject({ leads: [], summary: { total: 1, mine: { stages: { contacted: 1 } } } });
    expect(call(alice, 'GET', `${base}/leads?page=2&limit=1`).body).toMatchObject({ total: 2, page: 2, limit: 1 });
    expect(call(bob, 'GET', `${base}/leads?search=Jean`).body).toMatchObject({ total: 0, items: [] });
    expect(call(bob, 'GET', `${base}/leads?search=Paul`).body).toMatchObject({ total: 1 });
    expect(call(bob, 'POST', `${base}/tickets`, { subject: 'Panne application', message: 'Le conducteur ne peut pas continuer.', category: 'TECHNICAL', leadId: (aliceLead.body as { id: string }).id }).status).toBe(403);
    expect(call(bob, 'POST', `${base}/tickets`, { subject: 'Panne application', message: 'Le conducteur ne peut pas continuer.', category: 'TECHNICAL', leadId: (bobLead.body as { id: string }).id }).status).toBe(201);
    expect((call(bob, 'GET', `${base}/tickets`).body as { items: unknown[] }).items).toHaveLength(1);
    expect((call(alice, 'GET', `${base}/overview`).body as { leads: unknown[] }).leads).toHaveLength(2);
    expect((call(alice, 'GET', `${base}/tickets`).body as { items: unknown[] }).items).toHaveLength(1);
  });

  it('does not let partner members create or remove agents', () => {
    const org = createField();
    const base = `organizations/${org.id}/field`;
    expect(call(alice, 'POST', `${base}/members`, { phone: '0811111111', role: 'FIELD_AGENT' }).status).toBe(404);
    expect(call(alice, 'DELETE', `${base}/members/${bob.userId}`).status).toBe(404);
    expect(call(alice, 'POST', 'organizations', { displayName: 'Terrain', legalType: 'COMPANY', partnerTypes: ['FIELD_MARKETING'] }).status).toBe(403);
  });

  it('keeps field history readable while a suspended organization cannot write', () => {
    const org = createField();
    const base = `organizations/${org.id}/field`;
    call(alice, 'POST', `${base}/leads`, { firstName: 'Jean', lastName: 'Kabuya', phone: '0812345678', city: 'Kinshasa' });
    store.organizations.get(org.id)!.status = 'SUSPENDED';
    expect(call(alice, 'GET', `${base}/overview`).status).toBe(200);
    expect(call(alice, 'GET', `${base}/tickets`).status).toBe(200);
    expect(call(alice, 'POST', `${base}/leads`, { firstName: 'Paul', lastName: 'Ilunga', phone: '0898765432', city: 'Goma' }).status).toBe(403);
    expect(call(alice, 'POST', `${base}/tickets`, { subject: 'Problème conducteur', message: 'Le dossier ne progresse pas.', category: 'DRIVER' }).status).toBe(403);
  });
});

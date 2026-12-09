import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Capabilities, FieldAgentCard, MyOrganization, PartnerIdentity } from '@/lib/api/types';
import { handlePartnersMock, MockStore, verifyMockCard } from './partners-mock';
import { mockProfile } from './profile-mock';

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

  it('serves monthly performance only to field members and validates periods', () => {
    const org = createField();
    const path = `organizations/${org.id}/field/performance`;
    const response = call(alice, 'GET', path);
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ timezone: 'Africa/Kinshasa', bonus: null, ranking: { total: 1, page: 1 } });
    expect(call(bob, 'GET', path).status).toBe(403);
    expect(call(alice, 'GET', `${path}?period=2026-13`).status).toBe(400);
    expect(call(alice, 'GET', `${path}?period=2099-12`).status).toBe(400);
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

  it('shows each agent their own referrals, trips and conversation only', () => {
    const org = createField();
    const base = `organizations/${org.id}/field/referrals`;
    store.organizations.get(org.id)!.members.push({ userId: bob.userId, status: 'ACTIVE', roles: ['FIELD_AGENT'] });
    const drivers = call(alice, 'GET', `${base}?filter=drivers&limit=2`).body as { items: { userId: string; confirmedDriver: boolean }[]; total: number; counts: object };
    expect(drivers.items).toHaveLength(2);
    expect(drivers.items.every((item) => item.confirmedDriver)).toBe(true);
    expect(drivers).toMatchObject({ total: 3, counts: { all: 6, drivers: 3, progress: 2 } });
    const [first] = drivers.items;
    expect(call(alice, 'GET', `${base}/${first.userId}/trips?page=2&limit=10`).body).toMatchObject({ total: 14, page: 2 });
    expect(JSON.stringify(call(alice, 'GET', `${base}/${first.userId}`).body)).not.toContain('phone');
    expect(call(bob, 'GET', `${base}/${first.userId}`).status).toBe(404);
    expect(call(alice, 'GET', `${base}/${first.userId}/contact`).body).toEqual({ whatsappNumber: expect.stringMatching(/^2430{6}\d{3}$/) });
    expect(call(bob, 'GET', `${base}/${first.userId}/contact`).status).toBe(404);
    const passenger = (call(alice, 'GET', `${base}?search=christian`).body as { items: { userId: string }[] }).items[0];
    expect(call(alice, 'GET', `${base}/${passenger.userId}/contact`).status).toBe(404);

    const { id } = call(alice, 'POST', 'conversations/direct', { userId: first.userId }).body as { id: string };
    expect(call(alice, 'POST', 'conversations/direct', { userId: first.userId }).body).toEqual({ id });
    expect(call(alice, 'POST', `conversations/${id}/messages`, { content: 'Bonjour' }).status).toBe(201);
    expect(call(alice, 'GET', `conversations/${id}/messages/page?limit=50`).body).toMatchObject({ data: [{ content: 'Bonjour', senderId: alice.userId }] });
    expect(call(bob, 'GET', `conversations/${id}/messages/page`).status).toBe(404);
  });

  it('sends simulated SMS to own referrals only, once per request, and explains exclusions', () => {
    const org = createField();
    const base = `organizations/${org.id}/field`;
    store.organizations.get(org.id)!.members.push({ userId: bob.userId, status: 'ACTIVE', roles: ['FIELD_AGENT'] });
    const all = (call(alice, 'GET', `${base}/referrals?limit=100`).body as { items: { userId: string; firstName: string }[] }).items;
    const id = (name: string) => all.find((item) => item.firstName === name)!.userId;
    const status = call(alice, 'GET', `${base}/sms`).body as { enabled: boolean; remainingToday: number; prefix: string; recent: unknown[] };
    expect(status).toMatchObject({ enabled: true, remainingToday: 100, maxRecipients: 100, maxSegments: 2, recent: [] });

    const requestId = '6f1c2b8e-3d4a-4b5c-9d6e-7f8091a2b3c4';
    const body = { requestId, referralIds: [id('Grâce'), id('Papy'), id('Ruth'), id('Christian'), '00000000-0000-4000-8000-000000000000'], message: 'Bonjour {prenom} !' };
    const sent = call(alice, 'POST', `${base}/sms`, body);
    expect(sent).toMatchObject({ status: 201, body: { recipients: 2, excluded: { optedOut: 1, noPhone: 1, notReferral: 1 }, replayed: false } });
    expect(JSON.stringify(sent.body)).not.toMatch(/243/);
    expect(call(alice, 'POST', `${base}/sms`, body).body).toMatchObject({ recipients: 2, replayed: true });
    expect(call(alice, 'POST', `${base}/sms`, { ...body, message: 'Autre' })).toMatchObject({ status: 409, body: { code: 'SMS_IDEMPOTENCY_CONFLICT' } });
    expect(call(alice, 'GET', `${base}/sms`).body).toMatchObject({ usedToday: 2, remainingToday: 98, recent: [{ recipients: 2 }] });
    // Déjà contactés : pas de second SMS dans les trois jours.
    expect(call(alice, 'POST', `${base}/sms`, { ...body, requestId: '7f1c2b8e-3d4a-4b5c-9d6e-7f8091a2b3c4' }).body).toMatchObject({ recipients: 0, campaignId: null, excluded: { frequencyCap: 2 } });

    expect(call(alice, 'POST', `${base}/sms`, { ...body, requestId: '8f1c2b8e-3d4a-4b5c-9d6e-7f8091a2b3c4', message: 'Voir www.site.cd' }).body).toMatchObject({ code: 'SMS_LINKS_FORBIDDEN' });
    expect(call(alice, 'POST', `${base}/sms`, { ...body, referralIds: [] }).status).toBe(400);
    expect(call(bob, 'POST', `${base}/sms`, { ...body, requestId: '9f1c2b8e-3d4a-4b5c-9d6e-7f8091a2b3c4' }).body).toMatchObject({ recipients: 0, excluded: { notReferral: 5 } });
    store.organizations.get(org.id)!.status = 'SUSPENDED';
    expect(call(alice, 'GET', `${base}/sms`).body).toMatchObject({ organizationActive: false });
    expect(call(alice, 'POST', `${base}/sms`, { ...body, requestId: 'af1c2b8e-3d4a-4b5c-9d6e-7f8091a2b3c4' })).toMatchObject({ status: 403, body: { code: 'SMS_FORBIDDEN' } });
  });

  it('keeps only the latest report version for agents and enforces the 7-day window', () => {
    const org = createField();
    store.organizations.get(org.id)!.members[0].roles = ['FIELD_AGENT'];
    store.organizations.get(org.id)!.members.push({ userId: bob.userId, status: 'ACTIVE', roles: ['FIELD_AGENT'] });
    const base = `organizations/${org.id}/field/reports`;
    type Item = { id: string; agentId: string; reportDate: string; contactsCount: number; modifiedAt: string | null; editableUntil: string };
    const items = (who = alice) => (call(who, 'GET', base).body as { items: Item[] }).items;
    // Démonstration : un rapport modifié, un envoyé, un clôturé ; jamais le nombre de versions.
    expect(items()).toHaveLength(3);
    expect(JSON.stringify(items())).not.toContain('revisionCount');

    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Kinshasa' }).format(new Date());
    const report = { reportDate: today, contactsCount: 3, zone: 'Gombe', summary: 'Trois conducteurs rencontrés.' };
    const first = call(alice, 'POST', base, report);
    expect(first).toMatchObject({ status: 201, body: { reportDate: today, modifiedAt: null } });
    expect(call(alice, 'POST', base, report).body).toMatchObject({ modifiedAt: null });
    expect(call(alice, 'POST', base, { ...report, contactsCount: 5 }).body).toMatchObject({ contactsCount: 5, modifiedAt: expect.any(String) });
    expect(items().filter((item) => item.reportDate === today)).toHaveLength(1);

    const closed = items().find((item) => item.editableUntil < today)!;
    expect(call(alice, 'POST', base, { ...report, reportDate: closed.reportDate })).toMatchObject({ status: 409, body: { error: { code: 'CONFLICT' } } });
    expect(call(alice, 'POST', base, { ...report, summary: 'court' }).status).toBe(400);
    expect(call(alice, 'POST', base, { ...report, agentId: bob.userId }).status).toBe(400);
    expect(items(bob).every((item) => item.agentId === bob.userId)).toBe(true);
    store.organizations.get(org.id)!.status = 'SUSPENDED';
    expect(call(alice, 'POST', base, report).status).toBe(403);
    expect(items()).not.toHaveLength(0);
  });

  it('issues only an admin-prepared card, independently from personal profile changes', () => {
    const org = createField();
    store.organizations.get(org.id)!.members[0].roles = ['FIELD_AGENT'];
    Object.assign(mockProfile(alice.userId), { firstName: 'Alice', lastName: 'Kanku', photo: null, identityStatus: 'pending' });
    const card = () => call(alice, 'GET', `organizations/${org.id}/field/card`).body as FieldAgentCard;
    expect(card()).toMatchObject({ valid: false, cardId: null, issuanceStatus: 'DRAFT', requirements: { photo: false, names: false, identity: false }, namesLocked: false, role: 'FIELD_AGENT' });

    mockProfile(alice.userId).photo = 'data:image/jpeg;base64,AAAA';
    expect(call(alice, 'POST', '__mock/identity', { status: 'approved' }).status).toBe(200);
    expect(card().valid).toBe(false);
    store.organizations.get(org.id)!.members[0].agentCard = { firstName: 'Alice', lastName: 'Kanku', photo: 'data:image/jpeg;base64,AAAA', status: 'ACTIVE', updatedAt: new Date().toISOString() };
    Object.assign(mockProfile(alice.userId), { firstName: 'Profil personnel', photo: null });
    const issued = card();
    expect(issued).toMatchObject({ valid: true, namesLocked: true, organization: 'Équipe terrain Zwanga' });
    expect(issued.cardId).toMatch(/^[0-9a-f-]{36}$/);
    expect(verifyMockCard(issued.cardId!, store)).toEqual({ firstName: 'Alice', lastNameInitial: 'K.', photoUrl: 'data:image/jpeg;base64,AAAA', organization: 'Équipe terrain Zwanga', role: 'FIELD_AGENT', memberSince: expect.any(String) });
    expect(JSON.stringify(verifyMockCard(issued.cardId!, store))).not.toContain('Kanku');
    expect(call(bob, 'GET', `organizations/${org.id}/field/card`).status).toBe(403);

    for (const status of ['not_started', 'pending', 'rejected'] as const) {
      mockProfile(alice.userId).identityStatus = status;
      expect(card().valid).toBe(true);
      expect(verifyMockCard(issued.cardId!, store)).not.toBeNull();
    }

    store.organizations.get(org.id)!.status = 'SUSPENDED';
    expect(verifyMockCard(issued.cardId!, store)).toBeNull();
    expect(card()).toMatchObject({ valid: false, cardId: null, organizationActive: false });
    store.organizations.get(org.id)!.status = 'ACTIVE';
    store.organizations.get(org.id)!.members[0].status = 'REMOVED';
    expect(verifyMockCard(issued.cardId!, store)).toBeNull();
    expect(verifyMockCard('00000000-0000-4000-8000-000000000000', store)).toBeNull();
    expect(call(alice, 'POST', '__mock/identity', { status: 'unknown' }).status).toBe(400);
  });

  it('gives each user a stable referral code and share link', () => {
    const first = call(alice, 'GET', 'referrals/me').body as { code: string; shareLink: string };
    expect(first.code).toMatch(/^ZWG[0-9A-F]{6}$/);
    expect(first.shareLink).toMatch(/^https:\/\/zwanga\.app\/register\?/);
    expect(call(alice, 'GET', 'referrals/me').body).toEqual(first);
    expect((call(bob, 'GET', 'referrals/me').body as { code: string }).code).not.toBe(first.code);
  });

  it('keeps correction requests pending and deduplicates a repeated submission', () => {
    const org = createField();
    const path = `organizations/${org.id}/field/requests`;
    const input = { kind: 'CARD_CHANGE', message: 'Merci de corriger mon nom sur la carte.' };
    const first = call(alice, 'POST', path, input);
    expect(first.status).toBe(201);
    expect(call(alice, 'POST', path, input).body).toEqual(first.body);
    expect(call(alice, 'GET', `${path}?kind=CARD_CHANGE`).body).toMatchObject({ items: [{ status: 'PENDING', message: input.message }] });
    expect(call(bob, 'GET', path).status).toBe(403);
    expect(call(alice, 'PUT', path, { status: 'APPROVED' }).status).toBe(404);
  });

  it('searches by name and postnom, then submits a claim without attaching it', () => {
    const org = createField();
    const path = `organizations/${org.id}/field`;
    expect(call(alice, 'GET', `${path}/referral-candidates?search=Kabeya`).status).toBe(400);
    const result = call(alice, 'GET', `${path}/referral-candidates?search=kabeya%20mbuyi`).body as { items: { userId: string }[] };
    expect(result.items).toHaveLength(1);
    const input = { kind: 'REFERRAL_CLAIM', targetUserId: result.items[0].userId, message: 'J’ai accompagné cette personne à Gombe.' };
    expect(call(alice, 'POST', `${path}/requests`, input).body).toMatchObject({ status: 'PENDING', targetLastName: 'Kabeya Mbuyi' });
    expect(call(alice, 'POST', `${path}/requests`, { ...input, targetUserId: alice.userId }).status).toBe(400);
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
    const [referral] = (call(alice, 'GET', `${base}/referrals`).body as { items: { userId: string }[] }).items;
    expect(call(alice, 'GET', `${base}/referrals/${referral.userId}`).status).toBe(200);
    expect(call(alice, 'GET', `${base}/referrals/${referral.userId}/contact`).status).toBe(403);
  });
});

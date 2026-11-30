import { beforeEach, describe, expect, it, vi } from 'vitest';

const backend = vi.hoisted(() => ({
  login: vi.fn(),
  forward: vi.fn(),
}));

vi.mock('@/lib/server/zwanga-client', () => backend);

import { POST } from './route';

function request() {
  return new Request('https://partners.zwanga.cd/api/auth/login', {
    method: 'POST',
    headers: { origin: 'https://partners.zwanga.cd', 'x-zp-csrf': '1', 'content-type': 'application/json' },
    body: JSON.stringify({ phone: '0812345678', pin: '1234' }),
  });
}

describe('agent login destination', () => {
  beforeEach(() => {
    vi.stubEnv('PARTNERS_API_MOCK', 'false');
    backend.login.mockReset().mockResolvedValue({ accessToken: 'test-token', refreshToken: 'test-refresh' });
    backend.forward.mockReset();
  });

  it('routes an agent with an active team directly to the field workspace', async () => {
    backend.forward.mockResolvedValue(Response.json({ items: [{
      id: '11111111-1111-4111-8111-111111111111', status: 'ACTIVE', membershipStatus: 'ACTIVE',
      roles: ['FIELD_AGENT'], partnerTypes: [{ type: 'FIELD_MARKETING', status: 'ACTIVE' }],
    }] }));

    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, nextPath: '/o/11111111-1111-4111-8111-111111111111/terrain' });
    expect(backend.forward).toHaveBeenCalledWith('partners/me/organizations', expect.objectContaining({ headers: { Authorization: 'Bearer test-token' } }));
  });

  it('does not force a fleet manager who is also a field agent into the field workspace', async () => {
    backend.forward.mockResolvedValue(Response.json({ items: [
      { id: '11111111-1111-4111-8111-111111111111', status: 'ACTIVE', membershipStatus: 'ACTIVE', roles: ['FIELD_AGENT'], partnerTypes: [{ type: 'FIELD_MARKETING', status: 'ACTIVE' }] },
      { id: '22222222-2222-4222-8222-222222222222', status: 'ACTIVE', membershipStatus: 'ACTIVE', roles: ['ORG_MANAGER'], partnerTypes: [{ type: 'FLEET_OWNER', status: 'ACTIVE' }] },
    ] }));
    const response = await POST(request());
    expect(await response.json()).toEqual({ ok: true, nextPath: '/organisations' });
  });

  it('opens the dashboard of a fleet manager’s only space', async () => {
    backend.forward.mockResolvedValue(Response.json({ items: [
      { id: '22222222-2222-4222-8222-222222222222', status: 'ACTIVE', membershipStatus: 'ACTIVE', roles: ['ORG_ADMIN'], partnerTypes: [{ type: 'FLEET_OWNER', status: 'ACTIVE' }] },
    ] }));
    const response = await POST(request());
    expect(await response.json()).toEqual({ ok: true, nextPath: '/o/22222222-2222-4222-8222-222222222222' });
  });

  it('keeps the normal organization selection when no team is assigned', async () => {
    backend.forward.mockResolvedValue(Response.json({ items: [] }));
    const response = await POST(request());
    expect(await response.json()).toEqual({ ok: true, nextPath: '/organisations' });
  });
});

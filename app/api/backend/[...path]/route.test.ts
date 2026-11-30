import { beforeEach, describe, expect, it, vi } from 'vitest';

const backend = vi.hoisted(() => ({ forward: vi.fn(), refresh: vi.fn() }));
vi.mock('@/lib/server/zwanga-client', async (importOriginal) => ({ ...(await importOriginal<object>()), forward: backend.forward, refresh: backend.refresh }));
vi.mock('@/lib/server/http', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  resolveSession: vi.fn(async () => ({ identity: { userId: 'a0000000-0000-4000-8000-000000000001', firstName: 'Fabrice', lastName: null, isPhoneVerified: true }, tokens: { accessToken: 'at', refreshToken: 'rt' }, rotated: false })),
}));

import { GET, POST } from './route';

const ORG = '22222222-2222-4222-8222-222222222222';
const registryCaps = { organizationId: ORG, organizationStatus: 'ACTIVE', roles: ['ORG_MANAGER'], activePartnerTypes: ['FLEET_OWNER'], features: ['fleet.registry'], permissions: ['organization.read', 'vehicles.read'] };

function call(method: 'GET' | 'POST', path: string, body?: unknown) {
  const request = new Request(`https://partners.zwanga.cd/api/backend/${path}`, {
    method,
    headers: { origin: 'https://partners.zwanga.cd', 'x-zp-csrf': '1', 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return (method === 'GET' ? GET : POST)(request, { params: Promise.resolve({ path: path.split('/') }) });
}

describe('backend relay for the fleet', () => {
  beforeEach(() => {
    vi.stubEnv('PARTNERS_API_MOCK', 'false');
    backend.forward.mockReset();
  });

  it('returns the backend capabilities unchanged: no simulated rights are ever added', async () => {
    backend.forward.mockResolvedValue(Response.json(registryCaps));
    expect(await (await call('GET', `partners/organizations/${ORG}/capabilities`)).json()).toEqual(registryCaps);
    expect(backend.forward).toHaveBeenCalledWith(`partners/organizations/${ORG}/capabilities`, expect.objectContaining({ method: 'GET' }));
  });

  it('relays real registry, payment and credit operations to the backend', async () => {
    backend.forward.mockResolvedValue(Response.json({ id: 'fixture' }));
    await call('POST', `partners/organizations/${ORG}/fleet-registry`, { plate: 'TEST' });
    expect(backend.forward).toHaveBeenLastCalledWith(`partners/organizations/${ORG}/fleet-registry`, expect.objectContaining({ method: 'POST' }));
    await call('POST', 'partners/asset-credits/admin', { mutationId: 'fixture' });
    expect(backend.forward).toHaveBeenLastCalledWith('partners/asset-credits/admin', expect.objectContaining({ method: 'POST' }));
    await call('POST', `partners/organizations/${ORG}/fleet-assignments/assignment/payments/payment/decide`, { confirm: true });
    expect(backend.forward).toHaveBeenLastCalledWith(`partners/organizations/${ORG}/fleet-assignments/assignment/payments/payment/decide`, expect.objectContaining({ method: 'POST' }));
  });

  it('never simulates the former fleet preview routes: the backend answer is passed through', async () => {
    backend.forward.mockResolvedValue(Response.json({ message: `Cannot GET /api/v1/partners/organizations/${ORG}/fleet/vehicles` }, { status: 404 }));
    expect((await call('GET', `partners/organizations/${ORG}/fleet/vehicles`)).status).toBe(404);
    expect(backend.forward).toHaveBeenLastCalledWith(`partners/organizations/${ORG}/fleet/vehicles`, expect.anything());
  });
});

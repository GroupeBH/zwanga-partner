import { randomUUID } from 'crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PUT } from '@/app/api/profile/route';
import { mockProfile } from './mock/profile-mock';
import { fetchIdentity } from './zwanga-client';

const userId = randomUUID();
const token = `demo-at.${userId}`;

function put(fields: Record<string, string | Blob>, headers: Record<string, string> = { 'x-zp-csrf': '1', cookie: `zp_at=${token}` }) {
  const body = new FormData();
  for (const [key, value] of Object.entries(fields)) body.append(key, value);
  return PUT(new Request('http://localhost/api/profile', { method: 'PUT', body, headers }));
}

const jpeg = () => new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])], { type: 'image/jpeg' });

describe('PUT /api/profile (mode démonstration)', () => {
  beforeEach(() => {
    vi.stubEnv('PARTNERS_AUTH_MOCK', 'true');
    vi.stubEnv('PARTNERS_API_MOCK', 'true');
  });
  afterEach(() => vi.unstubAllEnvs());

  it('refuse une écriture sans en-tête anti-CSRF ou sans session', async () => {
    expect((await put({ firstName: 'Aline' }, { cookie: `zp_at=${token}` })).status).toBe(403);
    expect((await put({ firstName: 'Aline' }, { 'x-zp-csrf': '1' })).status).toBe(401);
  });

  it('enregistre la photo et ignore tout autre champ du profil', async () => {
    const response = await put({ photo: new File([jpeg()], 'selfie.jpg', { type: 'image/jpeg' }), phone: '+243899999999', role: 'admin' });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(mockProfile(userId).photo).toMatch(/^data:image\/jpeg;base64,/);
    expect(JSON.stringify(mockProfile(userId))).not.toContain('899999999');
  });

  it('refuse une image d’un autre type et un nom vide', async () => {
    expect((await put({ photo: new File(['<svg/>'], 'a.svg', { type: 'image/svg+xml' }) })).status).toBe(400);
    expect((await put({ firstName: '   ' })).status).toBe(400);
    expect((await put({})).status).toBe(400);
  });

  it('protège les noms vérifiés, mais met à jour la session tant que l’identité n’est pas validée', async () => {
    mockProfile(userId).identityStatus = 'approved';
    const locked = await put({ firstName: 'Autre', lastName: 'Nom' });
    expect(locked.status).toBe(400);
    expect((await locked.json()).error.message).toMatch(/protégés/);

    mockProfile(userId).identityStatus = 'pending';
    expect((await put({ firstName: 'Aline', lastName: 'Mbuyi' })).status).toBe(200);
    expect(await fetchIdentity(token)).toMatchObject({ firstName: 'Aline', lastName: 'Mbuyi' });
  });
});

import 'server-only';
import { createHash, randomUUID } from 'crypto';
import type { PartnerIdentity, PublicFieldAgentCard } from '@/lib/api/types';
import { serverConfig } from './config';
import { mockProfile } from './mock/profile-mock';
import type { SessionTokens } from './session';

export type LoginFailure = 'INVALID_CREDENTIALS' | 'TOO_MANY_ATTEMPTS' | 'BACKEND_UNAVAILABLE';

export class BackendUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackendUnavailableError';
  }
}

const TIMEOUT_MS = 8000;
const IDENTITY_TTL_MS = 30_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fingerprint(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

async function call(path: string, init: RequestInit = {}): Promise<Response> {
  try {
    return await fetch(`${serverConfig.zwangaApiUrl}${path}`, {
      ...init,
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      // Un FormData fixe lui-même son Content-Type (multipart avec sa frontière).
      headers: { Accept: 'application/json', ...(init.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), ...init.headers },
    });
  } catch {
    throw new BackendUnavailableError('zwanga-backend injoignable');
  }
}

function isTokens(value: unknown): value is SessionTokens {
  const v = value as SessionTokens | null;
  return typeof v?.accessToken === 'string' && typeof v?.refreshToken === 'string';
}

// --- Mode démo (PARTNERS_AUTH_MOCK, jamais en production) -----------------------------------

const DEMO_PIN = '0000';

/** Identifiant stable dérivé du numéro, pour retrouver ses données simulées d'une session à l'autre. */
function demoUserId(phone: string): string {
  const h = createHash('sha256').update(`demo:${phone.trim()}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

function demoIdentity(token: string): PartnerIdentity | null {
  const userId = token.startsWith('demo-at.') ? token.slice('demo-at.'.length) : '';
  if (!UUID.test(userId)) return null;
  const { firstName, lastName } = mockProfile(userId);
  return { userId, firstName, lastName, isPhoneVerified: true };
}

// --- Connexion ---------------------------------------------------------------------------

/** POST /auth/login de zwanga-backend : téléphone + PIN, le même compte que l'application mobile. */
export async function login(phone: string, pin: string): Promise<SessionTokens | LoginFailure> {
  if (serverConfig.authMock) {
    if (pin !== DEMO_PIN) return 'INVALID_CREDENTIALS';
    const userId = demoUserId(phone);
    return { accessToken: `demo-at.${userId}`, refreshToken: `demo-rt.${userId}` };
  }
  const response = await call('/auth/login', { method: 'POST', body: JSON.stringify({ phone: phone.trim(), pin }) });
  if (response.status === 401 || response.status === 400) return 'INVALID_CREDENTIALS';
  if (response.status === 429) return 'TOO_MANY_ATTEMPTS';
  if (!response.ok) return 'BACKEND_UNAVAILABLE';
  const body: unknown = await response.json();
  return isTokens(body) ? { accessToken: body.accessToken, refreshToken: body.refreshToken } : 'BACKEND_UNAVAILABLE';
}

const pendingRefreshes = new Map<string, Promise<SessionTokens | null>>();

/**
 * POST /auth/refresh. Le backend fait tourner le jeton de rafraîchissement à chaque appel : des
 * requêtes parallèles partagent donc un seul renouvellement, et le requestId permet au backend de
 * rejouer sans risque une tentative interrompue (refresh-recovery).
 */
export function refresh(refreshToken: string): Promise<SessionTokens | null> {
  if (serverConfig.authMock) {
    const userId = refreshToken.startsWith('demo-rt.') ? refreshToken.slice('demo-rt.'.length) : '';
    return Promise.resolve(UUID.test(userId) ? { accessToken: `demo-at.${userId}`, refreshToken } : null);
  }
  const key = fingerprint(refreshToken);
  const existing = pendingRefreshes.get(key);
  if (existing) return existing;

  const attempt = (async () => {
    const response = await call('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken, requestId: randomUUID() }),
    });
    if (response.status === 401 || response.status === 403) return null;
    if (!response.ok) throw new BackendUnavailableError(`Renouvellement refusé (${response.status})`);
    const body: unknown = await response.json();
    return isTokens(body) ? body : null;
  })().finally(() => setTimeout(() => pendingRefreshes.delete(key), 2000));

  pendingRefreshes.set(key, attempt);
  return attempt;
}

export async function logout(accessToken: string): Promise<void> {
  identityCache.delete(fingerprint(accessToken));
  if (serverConfig.authMock) return;
  try {
    await call('/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` } });
  } catch {
    // La session locale est effacée de toute façon.
  }
}

// --- Identité ------------------------------------------------------------------------------

const identityCache = new Map<string, { identity: PartnerIdentity; expiresAt: number }>();

/**
 * GET /users/me : le backend vérifie la signature, le jeton stocké (déconnexion, rotation) et la
 * suspension. null = session invalide ; BackendUnavailableError = panne (ne pas déconnecter).
 */
export async function fetchIdentity(accessToken: string): Promise<PartnerIdentity | null> {
  if (serverConfig.authMock) return demoIdentity(accessToken);

  const key = fingerprint(accessToken);
  const cached = identityCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.identity;
  identityCache.delete(key);

  const response = await call('/users/me', { headers: { Authorization: `Bearer ${accessToken}` } });
  if (response.status === 401 || response.status === 403) return null;
  if (!response.ok) throw new BackendUnavailableError(`/users/me a répondu ${response.status}`);

  const body = (await response.json()) as { user?: Record<string, unknown> };
  const user = body?.user;
  if (!user || typeof user.id !== 'string' || !UUID.test(user.id)) {
    throw new BackendUnavailableError('Réponse /users/me inattendue');
  }
  if (user.isActive === false || user.status === 'suspended' || user.status === 'inactive') return null;

  const identity: PartnerIdentity = {
    userId: user.id,
    firstName: typeof user.firstName === 'string' ? user.firstName : null,
    lastName: typeof user.lastName === 'string' ? user.lastName : null,
    isPhoneVerified: user.isPhoneVerified === true,
  };
  if (identityCache.size > 5000) identityCache.clear();
  identityCache.set(key, { identity, expiresAt: Date.now() + IDENTITY_TTL_MS });
  return identity;
}

/** Appel brut vers zwanga-backend pour le relais (chemins déjà filtrés par proxy-rules). */
export function forward(path: string, init: RequestInit): Promise<Response> {
  return call(`/${path}`, init);
}

/** Après une modification du profil : la prochaine requête relit /users/me au lieu du cache. */
export function forgetIdentity(accessToken: string): void {
  identityCache.delete(fingerprint(accessToken));
}

/** PUT /users/me en multipart (photo, prénom, nom). Le corps est déjà filtré par la route du portail. */
export function updateProfile(accessToken: string, form: FormData): Promise<Response> {
  return call('/users/me', { method: 'PUT', body: form, headers: { Authorization: `Bearer ${accessToken}` } });
}

/** Vérification publique d'une carte d'agent : null = carte inconnue ou plus valide. */
export async function fetchPublicFieldAgent(cardId: string): Promise<PublicFieldAgentCard | null> {
  if (!UUID.test(cardId)) return null;
  const response = await call(`/public/field-agents/${cardId}`);
  if (response.status === 404 || response.status === 400) return null;
  if (!response.ok) throw new BackendUnavailableError(`/public/field-agents a répondu ${response.status}`);
  return (await response.json()) as PublicFieldAgentCard;
}

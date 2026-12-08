import { NextResponse } from 'next/server';
import { serverConfig } from '@/lib/server/config';
import { isTrustedMutation } from '@/lib/server/csrf';
import { apiError, resolveSession } from '@/lib/server/http';
import { mockProfile } from '@/lib/server/mock/profile-mock';
import { writeSession } from '@/lib/server/session';
import { BackendUnavailableError, forgetIdentity, refresh, updateProfile } from '@/lib/server/zwanga-client';

/** Limite du backend pour une photo ; le navigateur envoie déjà une image réduite (quelques centaines de Ko). */
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const NAMES_LOCKED = 'Vos noms sont protégés après validation de votre identité. Contactez le support pour une correction.';

type ProfileInput = { firstName?: string; lastName?: string; photo?: File };

/** Seuls la photo et les noms passent : ni téléphone, ni rôle, ni autre champ du profil Zwanga. */
function readInput(form: FormData): ProfileInput | string {
  const input: ProfileInput = {};
  for (const key of ['firstName', 'lastName'] as const) {
    const value = form.get(key);
    if (value === null) continue;
    if (typeof value !== 'string' || !value.trim() || value.trim().length > 60) return 'Prénom et nom : de 1 à 60 caractères.';
    input[key] = value.trim();
  }
  const photo = form.get('photo');
  if (photo !== null) {
    if (!(photo instanceof File) || !PHOTO_TYPES.has(photo.type) || photo.size === 0) return 'Choisissez une photo JPEG, PNG ou WebP.';
    if (photo.size > MAX_PHOTO_BYTES) return 'Choisissez une photo de moins de 5 Mo.';
    input.photo = photo;
  }
  return Object.keys(input).length ? input : 'Rien à enregistrer.';
}

async function backendMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { message?: unknown };
    const message = Array.isArray(body.message) ? body.message[0] : body.message;
    if (typeof message === 'string' && message.length <= 300) return message;
  } catch {
    // Corps non JSON : message générique.
  }
  return 'Profil non enregistré.';
}

/** PUT /api/profile : photo et noms du compte Zwanga, pour la carte d'agent. */
export async function PUT(request: Request): Promise<Response> {
  if (!isTrustedMutation(request)) return apiError(403, 'CSRF_REJECTED', 'Requête refusée');
  if (Number(request.headers.get('content-length') ?? 0) > MAX_PHOTO_BYTES + 64 * 1024) {
    return apiError(413, 'VALIDATION_FAILED', 'Choisissez une photo de moins de 5 Mo.');
  }
  try {
    let session = await resolveSession(request);
    if (!session) return apiError(401, 'UNAUTHENTICATED', 'Connexion requise');

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return apiError(400, 'VALIDATION_FAILED', 'Envoi invalide.');
    }
    const input = readInput(form);
    if (typeof input === 'string') return apiError(400, 'VALIDATION_FAILED', input);

    if (serverConfig.authMock) {
      // Même règle que le backend : des noms vérifiés ne changent plus depuis le profil.
      const profile = mockProfile(session.identity.userId);
      const renames = (input.firstName !== undefined && input.firstName !== profile.firstName) || (input.lastName !== undefined && input.lastName !== profile.lastName);
      if (renames && profile.identityStatus === 'approved') return apiError(400, 'VALIDATION_FAILED', NAMES_LOCKED);
      if (input.firstName !== undefined) profile.firstName = input.firstName;
      if (input.lastName !== undefined) profile.lastName = input.lastName;
      if (input.photo) profile.photo = `data:${input.photo.type};base64,${Buffer.from(await input.photo.arrayBuffer()).toString('base64')}`;
    } else {
      const upstream = new FormData();
      if (input.firstName !== undefined) upstream.append('firstName', input.firstName);
      if (input.lastName !== undefined) upstream.append('lastName', input.lastName);
      if (input.photo) upstream.append('profilePicture', input.photo, 'photo-profil.jpg');
      let response = await updateProfile(session.tokens.accessToken, upstream);
      if (response.status === 401 && !session.rotated && session.tokens.refreshToken) {
        const tokens = await refresh(session.tokens.refreshToken);
        if (tokens) {
          session = { ...session, tokens, rotated: true };
          response = await updateProfile(tokens.accessToken, upstream);
        }
      }
      if (response.status === 401) return apiError(401, 'UNAUTHENTICATED', 'Connexion requise');
      if (response.status === 413) return apiError(413, 'VALIDATION_FAILED', 'Choisissez une photo de moins de 5 Mo.');
      if (response.status >= 500) throw new BackendUnavailableError(`/users/me a répondu ${response.status}`);
      if (!response.ok) return apiError(response.status === 403 ? 403 : 400, 'VALIDATION_FAILED', await backendMessage(response));
    }

    // Le nom affiché dans le portail vient de la session : elle relit le profil à la prochaine requête.
    forgetIdentity(session.tokens.accessToken);
    const result = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
    if (session.rotated) writeSession(result, session.tokens);
    return result;
  } catch (error) {
    if (error instanceof BackendUnavailableError) return apiError(503, 'BACKEND_UNAVAILABLE', 'Service Zwanga indisponible');
    throw error;
  }
}

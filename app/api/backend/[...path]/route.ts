import { NextResponse } from 'next/server';
import { serverConfig } from '@/lib/server/config';
import { isTrustedMutation } from '@/lib/server/csrf';
import { apiError, resolveSession, ResolvedSession } from '@/lib/server/http';
import { handlePartnersMock } from '@/lib/server/mock/partners-mock';
import { FORWARDED_RESPONSE_HEADERS, normalizeBackendPath } from '@/lib/server/proxy-rules';
import { clearSession, writeSession } from '@/lib/server/session';
import { BackendUnavailableError, forward, refresh } from '@/lib/server/zwanga-client';

type Context = { params: Promise<{ path: string[] }> };

const MAX_BODY_BYTES = 1_000_000;

/**
 * Relais navigateur → zwanga-backend. Le navigateur ne voit jamais le jeton : il est lu dans le
 * cookie httpOnly et ajouté ici. Seuls les chemins /partners/* passent (proxy-rules).
 */
async function handle(request: Request, context: Context): Promise<Response> {
  if (!isTrustedMutation(request)) return apiError(403, 'CSRF_REJECTED', 'Requête refusée');

  const path = normalizeBackendPath((await context.params).path);
  if (!path) return apiError(404, 'NOT_FOUND', 'Ressource inconnue');

  const method = request.method.toUpperCase();
  const rawBody = method === 'GET' || method === 'HEAD' ? undefined : await request.text();
  if (rawBody && rawBody.length > MAX_BODY_BYTES) return apiError(413, 'VALIDATION_FAILED', 'Requête trop volumineuse');

  try {
    let session = await resolveSession(request);
    if (!session) {
      const response = apiError(401, 'UNAUTHENTICATED', 'Connexion requise');
      clearSession(response);
      return response;
    }

    let response: NextResponse;
    if (serverConfig.partnersApiMock && path.startsWith('partners')) {
      let body: unknown;
      try {
        body = rawBody ? JSON.parse(rawBody) : undefined;
      } catch {
        return apiError(400, 'VALIDATION_FAILED', 'JSON invalide');
      }
      const result = handlePartnersMock(method, path.slice('partners'.length).replace(/^\//, '') + new URL(request.url).search, session.identity, body);
      response = NextResponse.json(result.body, { status: result.status });
    } else {
      const search = new URL(request.url).search;
      const send = (s: ResolvedSession) =>
        forward(`${path}${search}`, {
          method,
          body: rawBody,
          headers: {
            Authorization: `Bearer ${s.tokens.accessToken}`,
            ...(request.headers.get('x-organization-id') ? { 'X-Organization-Id': request.headers.get('x-organization-id')! } : {}),
            ...(request.headers.get('idempotency-key') ? { 'Idempotency-Key': request.headers.get('idempotency-key')! } : {}),
          },
        });
      let upstream = await send(session);
      // Jeton révoqué entre la vérification et l'appel : un seul renouvellement, puis abandon.
      if (upstream.status === 401 && !session.rotated && session.tokens.refreshToken) {
        const tokens = await refresh(session.tokens.refreshToken);
        if (tokens) {
          session = { ...session, tokens, rotated: true };
          upstream = await send(session);
        }
      }
      const headers = new Headers();
      for (const name of FORWARDED_RESPONSE_HEADERS) {
        const value = upstream.headers.get(name);
        if (value) headers.set(name, value);
      }
      response = new NextResponse(upstream.body, { status: upstream.status, headers });
    }

    response.headers.set('Cache-Control', 'no-store');
    if (session.rotated) writeSession(response, session.tokens);
    return response;
  } catch (error) {
    if (error instanceof BackendUnavailableError) {
      return apiError(503, 'BACKEND_UNAVAILABLE', 'Service Zwanga indisponible');
    }
    throw error;
  }
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;

import 'server-only';
import { NextResponse } from 'next/server';
import type { ApiErrorBody, ApiErrorCode, PartnerIdentity } from '@/lib/api/types';
import { ACCESS_COOKIE, REFRESH_COOKIE, SessionTokens } from './session';
import { fetchIdentity, refresh } from './zwanga-client';

export function apiError(
  status: number,
  code: ApiErrorCode,
  message: string,
  details?: Record<string, unknown>,
): NextResponse<ApiErrorBody> {
  return NextResponse.json({ error: { code, message, details } }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export interface ResolvedSession {
  readonly identity: PartnerIdentity;
  readonly tokens: SessionTokens;
  /** true : les jetons ont été renouvelés, il faut réécrire les cookies dans la réponse. */
  readonly rotated: boolean;
}

function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get('cookie') ?? '';
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

/**
 * Identité de la requête : jeton d'accès vérifié par zwanga-backend, renouvelé une fois si besoin.
 * null = non connecté. Une panne du backend lève BackendUnavailableError (pas de déconnexion).
 */
export async function resolveSession(request: Request): Promise<ResolvedSession | null> {
  const accessToken = readCookie(request, ACCESS_COOKIE);
  const refreshToken = readCookie(request, REFRESH_COOKIE);

  if (accessToken) {
    const identity = await fetchIdentity(accessToken);
    if (identity) return { identity, tokens: { accessToken, refreshToken: refreshToken ?? '' }, rotated: false };
  }
  if (!refreshToken) return null;

  const tokens = await refresh(refreshToken);
  if (!tokens) return null;
  const identity = await fetchIdentity(tokens.accessToken);
  return identity ? { identity, tokens, rotated: true } : null;
}

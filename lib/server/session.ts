import 'server-only';
import type { NextResponse } from 'next/server';
import { serverConfig } from './config';

/**
 * Jetons Zwanga en cookies httpOnly : le JavaScript du navigateur n'y a jamais accès (XSS).
 * SameSite=Strict + en-tête anti-CSRF sur toute requête modifiante (voir csrf.ts).
 */
export const ACCESS_COOKIE = 'zp_at';
export const REFRESH_COOKIE = 'zp_rt';

export interface SessionTokens {
  readonly accessToken: string;
  readonly refreshToken: string;
}

const DEFAULT_ACCESS_SECONDS = 24 * 3600;
const REFRESH_SECONDS = 30 * 24 * 3600;

/** Durée de vie lue dans le JWT (champ exp) sans le vérifier : la vérification reste au backend. */
export function jwtLifetimeSeconds(token: string, now = Date.now()): number {
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8'));
    if (typeof payload.exp === 'number') return Math.max(0, Math.floor(payload.exp - now / 1000));
  } catch {
    // Jeton opaque (simulation) : durée par défaut.
  }
  return DEFAULT_ACCESS_SECONDS;
}

export function writeSession(response: NextResponse, tokens: SessionTokens): void {
  const common = { httpOnly: true, secure: serverConfig.secureCookies, sameSite: 'strict' as const };
  response.cookies.set(ACCESS_COOKIE, tokens.accessToken, {
    ...common,
    path: '/',
    maxAge: jwtLifetimeSeconds(tokens.accessToken),
  });
  // Limité aux routes serveur : jamais envoyé avec les pages ni les ressources statiques.
  response.cookies.set(REFRESH_COOKIE, tokens.refreshToken, { ...common, path: '/api', maxAge: REFRESH_SECONDS });
}

export function clearSession(response: NextResponse): void {
  response.cookies.set(ACCESS_COOKIE, '', { path: '/', maxAge: 0 });
  response.cookies.set(REFRESH_COOKIE, '', { path: '/api', maxAge: 0 });
}

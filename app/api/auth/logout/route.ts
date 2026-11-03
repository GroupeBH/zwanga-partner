import { NextResponse } from 'next/server';
import { isTrustedMutation } from '@/lib/server/csrf';
import { apiError } from '@/lib/server/http';
import { ACCESS_COOKIE, clearSession } from '@/lib/server/session';
import { logout } from '@/lib/server/zwanga-client';

export async function POST(request: Request) {
  if (!isTrustedMutation(request)) return apiError(403, 'CSRF_REJECTED', 'Requête refusée');
  const token = request.headers
    .get('cookie')
    ?.split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${ACCESS_COOKIE}=`))
    ?.slice(ACCESS_COOKIE.length + 1);
  if (token) await logout(decodeURIComponent(token));
  const response = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  clearSession(response);
  return response;
}

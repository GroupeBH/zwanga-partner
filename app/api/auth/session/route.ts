import { NextResponse } from 'next/server';
import type { SessionInfo } from '@/lib/api/types';
import { serverConfig } from '@/lib/server/config';
import { apiError, resolveSession } from '@/lib/server/http';
import { clearSession, writeSession } from '@/lib/server/session';
import { BackendUnavailableError } from '@/lib/server/zwanga-client';

export async function GET(request: Request) {
  try {
    const session = await resolveSession(request);
    if (!session) {
      const response = apiError(401, 'UNAUTHENTICATED', 'Connexion requise');
      clearSession(response);
      return response;
    }
    const body: SessionInfo = {
      identity: session.identity,
      mock: { partnersApi: serverConfig.partnersApiMock, auth: serverConfig.authMock },
    };
    const response = NextResponse.json(body, { headers: { 'Cache-Control': 'no-store' } });
    if (session.rotated) writeSession(response, session.tokens);
    return response;
  } catch (error) {
    if (error instanceof BackendUnavailableError) {
      return apiError(503, 'BACKEND_UNAVAILABLE', 'Service Zwanga indisponible');
    }
    throw error;
  }
}

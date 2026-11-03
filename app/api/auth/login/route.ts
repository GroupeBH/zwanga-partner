import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isAuthPhoneValid, isPinValid } from '@/lib/auth/phone';
import { isTrustedMutation } from '@/lib/server/csrf';
import { apiError } from '@/lib/server/http';
import { writeSession } from '@/lib/server/session';
import { login } from '@/lib/server/zwanga-client';

const schema = z.object({
  phone: z.string().max(32).refine(isAuthPhoneValid),
  pin: z.string().refine(isPinValid),
});

export async function POST(request: Request) {
  if (!isTrustedMutation(request)) return apiError(403, 'CSRF_REJECTED', 'Requête refusée');

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError(400, 'VALIDATION_FAILED', 'Numéro ou code PIN invalide');

  const result = await login(parsed.data.phone, parsed.data.pin);
  if (result === 'INVALID_CREDENTIALS') return apiError(401, 'INVALID_CREDENTIALS', 'Numéro ou code PIN incorrect');
  if (result === 'TOO_MANY_ATTEMPTS') return apiError(429, 'TOO_MANY_ATTEMPTS', 'Trop de tentatives, patientez une minute');
  if (result === 'BACKEND_UNAVAILABLE') return apiError(503, 'BACKEND_UNAVAILABLE', 'Service Zwanga indisponible');

  const response = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  writeSession(response, result);
  return response;
}

/**
 * Le relais /api/backend/* n'est pas un proxy ouvert vers zwanga-backend : seuls ces chemins passent.
 * `partners/` correspond au préfixe /api/v1/partners du §14 ; le reste du backend reste hors d'atteinte.
 */
const ALLOWED = [/^partners(\/[A-Za-z0-9._~-]+)*$/];

export function normalizeBackendPath(segments: readonly string[]): string | null {
  if (segments.length === 0) return null;
  if (segments.some((s) => s === '' || s === '.' || s === '..' || /[\\/%?#]/.test(s))) return null;
  const path = segments.join('/');
  return ALLOWED.some((rule) => rule.test(path)) ? path : null;
}

/** En-têtes de réponse du backend recopiés vers le navigateur (jamais Set-Cookie). */
export const FORWARDED_RESPONSE_HEADERS = ['content-type', 'x-request-id', 'content-disposition'] as const;

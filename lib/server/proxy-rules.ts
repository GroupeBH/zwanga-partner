const UUID = '[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}';

/**
 * Le relais /api/backend/* n'est pas un proxy ouvert vers zwanga-backend : seuls ces chemins passent.
 * `partners/` correspond au préfixe /api/v1/partners du §14. De la messagerie, seules les routes utiles pour
 * écrire à un filleul sont ouvertes, avec leur méthode ; le reste du backend reste hors d'atteinte.
 */
const ALLOWED: readonly { path: RegExp; method?: string }[] = [
  { path: /^partners(\/[A-Za-z0-9._~-]+)*$/ },
  { path: /^conversations\/direct$/, method: 'POST' },
  // Code et lien de parrainage de l'utilisateur connecté (lecture seule).
  { path: /^referrals\/me$/, method: 'GET' },
  { path: new RegExp(`^conversations/${UUID}/messages/page$`), method: 'GET' },
  { path: new RegExp(`^conversations/${UUID}/messages$`), method: 'POST' },
];

export function normalizeBackendPath(segments: readonly string[], method = 'GET'): string | null {
  if (segments.length === 0) return null;
  if (segments.some((s) => s === '' || s === '.' || s === '..' || /[\\/%?#]/.test(s))) return null;
  const path = segments.join('/');
  return ALLOWED.some((rule) => rule.path.test(path) && (!rule.method || rule.method === method)) ? path : null;
}

/** En-têtes de réponse du backend recopiés vers le navigateur (jamais Set-Cookie). */
export const FORWARDED_RESPONSE_HEADERS = ['content-type', 'x-request-id', 'content-disposition'] as const;

/** En-tête posé par le client RTK Query ; un site tiers ne peut pas l'envoyer sans pré-vol CORS. */
export const CSRF_HEADER = 'x-zp-csrf';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Défense en profondeur avec SameSite=Strict (§12.4 « CSRF si cookies ») : toute requête modifiante
 * doit porter l'en-tête dédié et, si le navigateur fournit une origine, venir du même hôte.
 */
export function isTrustedMutation(request: Request): boolean {
  if (SAFE_METHODS.has(request.method.toUpperCase())) return true;
  if (request.headers.get(CSRF_HEADER) !== '1') return false;
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

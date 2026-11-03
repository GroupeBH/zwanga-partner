const ALLOWED_PREFIXES = ['/organisations', '/o/'];

/**
 * Destination après connexion (?suite=…). Seulement des chemins internes connus : jamais d'URL
 * absolue, de « //hôte » ni de barre oblique inverse, qui permettraient une redirection ouverte.
 */
export function safeNextPath(value: string | null | undefined, fallback = '/organisations'): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return fallback;
  return ALLOWED_PREFIXES.some((prefix) => value === prefix || value.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`))
    ? value
    : fallback;
}

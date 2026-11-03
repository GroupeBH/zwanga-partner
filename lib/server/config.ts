import 'server-only';

/** Configuration serveur, lue à la demande (jamais exposée au navigateur). */
export const serverConfig = {
  get zwangaApiUrl(): string {
    return (process.env.ZWANGA_API_URL ?? 'http://localhost:3000/api/v1').replace(/\/+$/, '');
  },
  get partnersApiMock(): boolean {
    return process.env.PARTNERS_API_MOCK === 'true';
  },
  /** Jamais en production, quelle que soit la variable. */
  get authMock(): boolean {
    return process.env.NODE_ENV !== 'production' && process.env.PARTNERS_AUTH_MOCK === 'true';
  },
  get secureCookies(): boolean {
    return process.env.NODE_ENV === 'production';
  },
};

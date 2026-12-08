import type { IdentityStatus } from '@/lib/api/types';

/**
 * Profil simulé du compte de démonstration (PARTNERS_AUTH_MOCK) : photo et noms modifiés depuis le
 * portail, et statut d'identité. Mémoire du processus, perdue au redémarrage comme le reste du mock.
 */
export interface MockProfile {
  firstName: string;
  lastName: string;
  /** data: URL redimensionnée par le navigateur ; jamais envoyée ailleurs que dans ce processus. */
  photo: string | null;
  identityStatus: IdentityStatus;
}

const store = globalThis as unknown as { __zpMockProfiles?: Map<string, MockProfile> };

export function mockProfile(userId: string): MockProfile {
  store.__zpMockProfiles ??= new Map();
  let profile = store.__zpMockProfiles.get(userId);
  if (!profile) {
    // Identité déjà vérifiée par défaut : la démonstration montre la carte dès l'ajout de la photo.
    profile = { firstName: 'Compte', lastName: 'Démo', photo: null, identityStatus: 'approved' };
    store.__zpMockProfiles.set(userId, profile);
  }
  return profile;
}

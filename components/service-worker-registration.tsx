'use client';

import { useEffect } from 'react';
import { captureInstallPrompt } from '@/lib/install-prompt';

// Au chargement du module, avant l'hydratation : l'invite d'installation peut arriver très tôt.
if (typeof window !== 'undefined') captureInstallPrompt();

/** Un ancien worker de production peut encore contrôler localhost après un retour en mode dev. */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    if (process.env.NODE_ENV !== 'production') {
      void navigator.serviceWorker.getRegistrations().then(async (registrations) => {
        const scope = `${window.location.origin}/`;
        const wasControlled = Boolean(navigator.serviceWorker.controller);
        await Promise.all(registrations.filter((registration) => registration.scope === scope).map((registration) => registration.unregister()));
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.filter((key) => key.startsWith('zp-')).map((key) => caches.delete(key)));
        }
        // Le contrôleur reste attaché à l'onglet courant jusqu'à la navigation suivante.
        // Un seul rechargement libère cet onglet, même si React rejoue l'effet en développement.
        if (!wasControlled) {
          sessionStorage.removeItem('zp-dev-worker-cleared');
        } else if (sessionStorage.getItem('zp-dev-worker-cleared') !== '1') {
          sessionStorage.setItem('zp-dev-worker-cleared', '1');
          window.location.reload();
        }
      }).catch(() => {
        // Le navigateur peut interdire l'accès au stockage ; le portail reste utilisable.
      });
      return;
    }
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Sans service worker, le portail fonctionne normalement en ligne.
    });
  }, []);
  return null;
}

'use client';

import { useEffect } from 'react';

/** Enregistré en production seulement : en développement il gênerait le rechargement à chaud. */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Sans service worker, le portail fonctionne normalement en ligne.
    });
  }, []);
  return null;
}

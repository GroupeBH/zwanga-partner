import type { MetadataRoute } from 'next';

/** §10.2 — PWA installable depuis le navigateur, sans passer par un store. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    // Identité stable de l'application installée, même si start_url change un jour.
    id: '/',
    name: 'Zwanga Hub Partner',
    short_name: 'Zwanga Hub',
    description: "L'espace des partenaires Zwanga",
    lang: 'fr',
    start_url: '/organisations',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#faf8f6',
    theme_color: '#f34b02',
    categories: ['business', 'productivity'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}

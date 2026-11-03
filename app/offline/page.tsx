import type { Metadata } from 'next';
import { BrandMark } from '@/components/brand';

export const metadata: Metadata = { title: 'Hors ligne' };

/** Servie par le service worker quand le réseau manque ; statique, sans données. */
export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-4 text-center">
      <BrandMark size={72} />
      <h1 className="text-xl font-semibold">Pas de connexion</h1>
      <p className="text-sm text-muted">
        Vérifiez votre réseau puis rouvrez Zwanga Hub Partner. Vos données sont conservées sur nos serveurs.
      </p>
    </main>
  );
}

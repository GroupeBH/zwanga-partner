import type { Metadata } from 'next';
import { CircleAlert, CloudOff, ShieldCheck } from 'lucide-react';
import { BrandMark } from '@/components/brand';
import type { PublicFieldAgentCard } from '@/lib/api/types';
import { cardRoleLabel } from '@/lib/field-card';
import { serverConfig } from '@/lib/server/config';
import { verifyMockCard } from '@/lib/server/mock/partners-mock';
import { BackendUnavailableError, fetchPublicFieldAgent } from '@/lib/server/zwanga-client';

export const metadata: Metadata = {
  title: 'Vérification d’un agent Zwanga',
  robots: { index: false, follow: false },
};

const day = (value: string) => new Date(value).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Kinshasa' });

/**
 * Page ouverte en scannant la carte d'un agent terrain, par n'importe quel téléphone et sans compte.
 * Lecture à chaque visite : une carte retirée cesse d'être valide immédiatement.
 */
export default async function VerifyAgentPage({ params }: { params: Promise<{ cardId: string }> }) {
  const { cardId } = await params;
  let card: PublicFieldAgentCard | null = null;
  let unavailable = false;
  try {
    card = serverConfig.partnersApiMock ? verifyMockCard(cardId) : await fetchPublicFieldAgent(cardId);
  } catch (error) {
    if (!(error instanceof BackendUnavailableError)) throw error;
    unavailable = true;
  }
  const checkedAt = new Date().toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Kinshasa' });

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-4 pb-10 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <p className="inline-flex items-center gap-2 font-semibold"><BrandMark size={30} />Zwanga · Vérification d’agent</p>

      {card ? (
        <section aria-labelledby="verdict" className="overflow-hidden rounded-3xl bg-surface shadow-xl ring-1 ring-line">
          <div className="flex items-center gap-3 bg-lime-100 px-5 py-4 text-lime-900">
            <ShieldCheck size={28} aria-hidden className="shrink-0" />
            <div>
              <h1 id="verdict" className="text-lg font-semibold">Agent Zwanga vérifié</h1>
              <p className="text-sm">Carte valide le {checkedAt}</p>
            </div>
          </div>
          <div className="flex flex-col items-center gap-3 px-6 py-6 text-center">
            {card.photoUrl
              ? <img src={card.photoUrl} alt={`Photo de ${card.firstName} ${card.lastNameInitial}`} className="size-40 rounded-3xl object-cover ring-4 ring-lime-50" />
              : <p className="rounded-2xl bg-warning-bg px-4 py-3 text-sm text-warning-ink">Photo momentanément indisponible : vérifiez le prénom avec la personne.</p>}
            <div>
              <p className="text-2xl font-semibold">{card.firstName} {card.lastNameInitial}</p>
              <p className="mt-1 font-semibold text-brand-700">{cardRoleLabel(card.role)}</p>
              <p className="text-muted">{card.organization}</p>
            </div>
            <p className="text-sm text-muted">Agent depuis le {day(card.memberSince)}</p>
          </div>
          <p className="border-t border-line bg-canvas px-5 py-4 text-sm text-muted">Comparez cette photo avec la personne qui vous présente la carte. Si elle ne correspond pas, ne donnez aucune information personnelle.</p>
        </section>
      ) : unavailable ? (
        <section aria-labelledby="verdict" className="rounded-3xl bg-surface p-6 shadow-xl ring-1 ring-line">
          <CloudOff size={32} aria-hidden className="text-muted" />
          <h1 id="verdict" className="mt-3 text-lg font-semibold">Vérification impossible pour le moment</h1>
          <p className="mt-1 text-sm text-muted">Le service Zwanga ne répond pas. Réessayez dans quelques minutes en scannant de nouveau la carte.</p>
        </section>
      ) : (
        <section aria-labelledby="verdict" className="overflow-hidden rounded-3xl bg-surface shadow-xl ring-1 ring-line">
          <div className="flex items-center gap-3 bg-red-50 px-5 py-4 text-danger">
            <CircleAlert size={28} aria-hidden className="shrink-0" />
            <h1 id="verdict" className="text-lg font-semibold">Carte non valide</h1>
          </div>
          <p className="px-5 py-5 text-sm text-muted">Cette carte n’est pas, ou plus, celle d’un agent Zwanga en activité. Ne donnez aucune information personnelle à la personne qui la présente.</p>
        </section>
      )}

      <p className="text-center text-xs text-muted">Cette page est générée par Zwanga à chaque lecture du QR.</p>
    </main>
  );
}

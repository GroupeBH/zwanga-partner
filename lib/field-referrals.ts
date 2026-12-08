import type { FieldReferral, FieldReferralReward } from './api/types';

const NEUTRAL = 'bg-canvas text-muted';
const PROGRESS = 'bg-brand-50 text-brand-800';
const DANGER = 'bg-red-50 text-danger';

/** Statut lisible d'un filleul. « Confirmé » = identité approuvée, véhicule actif et compte conducteur actif. */
export function referralStatus(referral: Pick<FieldReferral, 'driverStatus' | 'identityStatus' | 'completedTrips'>): { label: string; tone: string; hint: string } {
  switch (referral.driverStatus) {
    case 'active':
      return referral.completedTrips > 0
        ? { label: 'Conducteur actif', tone: 'bg-lime-100 text-lime-900', hint: 'Conducteur confirmé qui a déjà effectué des trajets.' }
        : { label: 'Conducteur confirmé', tone: 'bg-accent-50 text-accent-800', hint: 'Tout est en règle : il reste à publier un premier trajet.' };
    case 'ready_to_activate': return { label: 'Prêt à activer', tone: 'bg-accent-50 text-accent-800', hint: 'Profil conducteur à activer dans l’application.' };
    case 'vehicle_required': return { label: 'Véhicule à ajouter', tone: PROGRESS, hint: 'Véhicule à ajouter dans l’application.' };
    case 'identity_pending': return { label: 'Identité en vérification', tone: PROGRESS, hint: 'Documents en cours de vérification par Zwanga.' };
    case 'identity_required':
      return referral.identityStatus === 'rejected'
        ? { label: 'Identité refusée', tone: DANGER, hint: 'Vérification d’identité à refaire dans l’application.' }
        : { label: 'Identité à vérifier', tone: PROGRESS, hint: 'Vérification d’identité à faire dans l’application.' };
    case 'restricted': return { label: 'Compte indisponible', tone: DANGER, hint: 'Ce compte est suspendu ou fermé.' };
    default: return { label: 'Passager', tone: NEUTRAL, hint: 'Pas encore de demande pour devenir conducteur.' };
  }
}

export const referralName = (referral: Pick<FieldReferral, 'firstName' | 'lastNameInitial'>) =>
  [referral.firstName, referral.lastNameInitial].filter(Boolean).join(' ') || 'Filleul Zwanga';

export const REWARD_SOURCE: Record<FieldReferralReward['sourceType'], string> = {
  booking_payment: 'Réservation payée',
  subscription_payment: 'Abonnement payé',
};

export const REWARD_STATUS: Record<FieldReferralReward['status'], string> = {
  pending: 'En attente', available: 'Disponible', reversed: 'Annulé',
};

const amount = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
export const formatTokens = (tokens: number) => `${amount.format(tokens)} jeton${Math.abs(tokens) >= 2 ? 's' : ''}`;
export const formatEarned = (earnings: FieldReferral['earnings']) => (earnings.currency ? `${amount.format(earnings.earnedAmount)} ${earnings.currency}` : null);

/** Jour à Kinshasa : « 3 déc. 2026 ». */
export const longDay = (value: string) => new Date(value).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Kinshasa' });

/** Lien wa.me : la page WhatsApp ouvre l'application si elle est installée, sinon WhatsApp Web. */
export function whatsappLink(number: string, text: string): string | null {
  if (!/^[1-9][0-9]{7,14}$/.test(number)) return null;
  const message = text.trim();
  return `https://wa.me/${number}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}

export const whatsappGreeting = (referralFirstName: string | null, agentFirstName: string | null | undefined) =>
  `Bonjour${referralFirstName ? ` ${referralFirstName}` : ''}, c’est ${agentFirstName?.trim() || 'votre agent'}, de l’équipe terrain Zwanga.`;

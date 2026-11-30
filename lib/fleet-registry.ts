/**
 * Registre de flotte réel (zwanga-backend `partners/fleet-registry` et `fleet-assignments`).
 * Règles retenues par le backend : forfait fixe par jour, semaine ou mois, versé hors Zwanga,
 * déclaré par le conducteur puis confirmé par la flotte. Aucun impayé, pourcentage ou pénalité calculé.
 */
import { formatMoney, fromDto } from '@/lib/domain/money';

export type RegistryVehicleStatus = 'SUBMITTED' | 'AVAILABLE' | 'PAUSED';
export type ContractStatus = 'PENDING' | 'ACTIVE' | 'ENDED' | 'CANCELLED';
export type PaymentPeriod = 'DAILY' | 'WEEKLY' | 'MONTHLY';
export type PaymentStatus = 'DECLARED' | 'CONFIRMED' | 'REJECTED';

/** État lisible d'un véhicule : statut du registre et affectation ouverte. */
export type RegistryState = 'REVIEW' | 'PAUSED' | 'ASSIGNED' | 'INVITED' | 'AVAILABLE';

export const REGISTRY_STATE: Record<RegistryState, { label: string; tone: string; help: string }> = {
  REVIEW: { label: 'Contrôle Zwanga', tone: 'bg-warning-bg text-warning-ink', help: 'Zwanga contrôle les pièces et rattache le véhicule avant toute affectation.' },
  AVAILABLE: { label: 'Disponible', tone: 'bg-brand-50 text-brand-800', help: 'Vérifié, sans conducteur : vous pouvez proposer un contrat.' },
  INVITED: { label: 'Accord attendu', tone: 'bg-accent-50 text-accent-800', help: 'Le conducteur doit accepter vos conditions dans l’application Zwanga.' },
  ASSIGNED: { label: 'En service', tone: 'bg-lime-100 text-lime-900', help: 'Un conducteur a accepté le contrat de ce véhicule.' },
  PAUSED: { label: 'Affectations suspendues', tone: 'bg-canvas text-muted', help: 'Aucune nouvelle affectation possible. Le véhicule reste utilisable dans Zwanga.' },
};

export function registryState(vehicle: { status: RegistryVehicleStatus; assignmentStatus: string | null }): RegistryState {
  if (vehicle.status === 'SUBMITTED') return 'REVIEW';
  if (vehicle.assignmentStatus === 'ACTIVE') return 'ASSIGNED';
  if (vehicle.assignmentStatus === 'PENDING') return 'INVITED';
  return vehicle.status === 'PAUSED' ? 'PAUSED' : 'AVAILABLE';
}

export function registryCounts(vehicles: readonly { status: RegistryVehicleStatus; assignmentStatus: string | null }[]): Record<RegistryState, number> {
  const counts: Record<RegistryState, number> = { REVIEW: 0, AVAILABLE: 0, INVITED: 0, ASSIGNED: 0, PAUSED: 0 };
  for (const vehicle of vehicles) counts[registryState(vehicle)] += 1;
  return counts;
}

export const PERIOD: Record<PaymentPeriod, { adverb: string; unit: string; label: string }> = {
  DAILY: { adverb: 'par jour', unit: 'jour', label: 'Par jour' },
  WEEKLY: { adverb: 'par semaine', unit: 'semaine', label: 'Par semaine' },
  MONTHLY: { adverb: 'par mois', unit: 'mois', label: 'Par mois' },
};

export const CONTRACT_STATUS: Record<ContractStatus, { label: string; tone: string }> = {
  PENDING: { label: 'Accord attendu', tone: 'bg-accent-50 text-accent-800' },
  ACTIVE: { label: 'En cours', tone: 'bg-lime-100 text-lime-900' },
  ENDED: { label: 'Terminé', tone: 'bg-canvas text-muted' },
  CANCELLED: { label: 'Refusé ou annulé', tone: 'bg-canvas text-muted' },
};

/** Une déclaration n'est jamais présentée comme un montant reçu. */
export const PAYMENT_STATUS: Record<PaymentStatus, { label: string; tone: string }> = {
  DECLARED: { label: 'À confirmer', tone: 'bg-warning-bg text-warning-ink' },
  CONFIRMED: { label: 'Reçu', tone: 'bg-lime-100 text-lime-900' },
  REJECTED: { label: 'Refusé', tone: 'bg-red-50 text-danger' },
};

/** Montant mineur CDF (chaîne ou nombre, centimes) → « 40 000 FC ». */
export function formatFc(minor: string | number | null | undefined): string {
  const value = minor == null ? '0' : String(minor);
  if (!/^-?\d+$/.test(value)) return '—';
  return formatMoney(fromDto({ amountMinor: value, currency: 'CDF' }));
}

/** Les versements et forfaits sont des FC entiers : multiples de 100 centimes, entre 1 FC et 10 milliards de FC. */
export const MAX_PERIODIC_FC = 10_000_000_000;

/** Saisie en FC (« 40 000 », « 40000 ») → centimes, ou null si ce n'est pas un nombre entier de FC accepté. */
export function parseFc(input: string): number | null {
  const digits = input.replace(/[\s\u00a0\u202f.]/g, '');
  if (!/^\d{1,11}$/.test(digits)) return null;
  const fc = Number(digits);
  return fc >= 1 && fc <= MAX_PERIODIC_FC ? fc * 100 : null;
}

export function contractAmount(contract: { periodicAmountMinor: string | number | null; paymentPeriod: PaymentPeriod | null }): string {
  if (contract.periodicAmountMinor == null || !contract.paymentPeriod) return 'Sans montant périodique';
  return `${formatFc(contract.periodicAmountMinor)} ${PERIOD[contract.paymentPeriod].adverb}`;
}

/** Même normalisation que le backend : majuscules, sans espaces. */
export function normalizePlate(plate: string): string {
  return plate.trim().toUpperCase().replace(/\s+/g, '');
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function isUuid(value: string): boolean {
  return UUID.test(value.trim());
}

/** « 2026-11-01 » → « 1 nov. 2026 », sans décalage de fuseau. */
export function formatDay(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  if (!year || !month || !date) return day;
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(Date.UTC(year, month - 1, date));
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Kinshasa' }).format(date);
}

/** Modèle de conditions : le propriétaire le complète ; il fixe ce que le conducteur accepte. */
export function termsTemplate(amountMinor: number | null, period: PaymentPeriod): string {
  const amount = amountMinor ? formatFc(amountMinor) : '… FC';
  const due = period === 'DAILY' ? 'chaque soir avant 21 h' : period === 'WEEKLY' ? 'chaque samedi avant 18 h, pour la semaine du dimanche au samedi' : 'le dernier jour de chaque mois';
  return [
    `Versement : ${amount} ${PERIOD[period].adverb}, payé ${due}, en espèces ou par mobile money, hors Zwanga.`,
    'Chaque versement est déclaré dans l’application Zwanga, avec sa référence, puis confirmé par le propriétaire à réception.',
    'Carburant : à la charge du conducteur. Entretien courant et réparations : à la charge du propriétaire, sauf faute du conducteur.',
    'Fin du contrat : chacun peut y mettre fin avec un préavis de 7 jours ; le véhicule est rendu propre, avec ses pièces.',
  ].join('\n');
}

export interface ContractLike { id: string; status: ContractStatus | string; requestedAt?: string }

/** Contrats triés par état, plus récents d'abord (l'API les renvoie déjà dans cet ordre). */
export function groupContracts<T extends ContractLike>(contracts: readonly T[]): Record<ContractStatus, T[]> {
  const groups: Record<ContractStatus, T[]> = { ACTIVE: [], PENDING: [], ENDED: [], CANCELLED: [] };
  for (const contract of contracts) {
    const status = (Object.hasOwn(groups, contract.status) ? contract.status : 'ENDED') as ContractStatus;
    groups[status].push(contract);
  }
  return groups;
}

/** Message d'erreur du serveur (déjà rédigé pour l'utilisateur), sinon un texte prudent. */
export function serverMessage(error: unknown, fallback = 'Opération non confirmée. Actualisez puis réessayez.'): string {
  const message = (error as { data?: { message?: unknown } } | undefined)?.data?.message;
  if (typeof message === 'string' && message.trim()) return message;
  if (Array.isArray(message) && message.every((part) => typeof part === 'string')) return message.join(' ');
  return fallback;
}

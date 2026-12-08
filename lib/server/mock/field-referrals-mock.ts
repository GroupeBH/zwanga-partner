import { randomUUID } from 'crypto';
import type { ConversationMessage, FieldReferralDetail, FieldReferralTrip } from '@/lib/api/types';

/** Filleuls et messagerie simulés (PARTNERS_API_MOCK) : mêmes formes que partners/field-referrals du backend. */
// Numéros de démonstration impossibles en RDC (243 0…) : un essai n'écrit jamais à une vraie personne.
type DemoReferral = { detail: FieldReferralDetail; trips: FieldReferralTrip[]; whatsappNumber: string | null };
export interface ReferralStore {
  referrals: Map<string, DemoReferral[]>;
  conversations: Map<string, { owner: string; userId: string; messages: ConversationMessage[] }>;
}

const DAY = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();
const ROUTES = [['Gombe', 'Limete'], ['Ngaliema', 'Gombe'], ['Lemba', 'Kintambo'], ['Matete', 'Bandalungwa']] as const;

function demo(firstName: string, lastNameInitial: string, status: Pick<FieldReferralDetail, 'driverStatus' | 'identityStatus'>, since: number, tripCount: number, rewards: number[], whatsappNumber: string | null = `243000000${String(since).padStart(3, '0')}`): DemoReferral {
  const confirmedDriver = status.driverStatus === 'active';
  const trips = Array.from({ length: tripCount }, (_, index): FieldReferralTrip => {
    const isPrivate = index % 7 === 4;
    const [from, to] = ROUTES[index % ROUTES.length];
    return { id: randomUUID(), isPrivate, departureLocation: isPrivate ? null : from, arrivalLocation: isPrivate ? null : to, departureDate: ago(index + 1), completedAt: ago(index + 0.95), passengers: (index % 3) + 1 };
  });
  const earned = rewards.reduce((sum, tokens) => sum + tokens, 0);
  const pending = rewards[0] ?? 0;
  return {
    trips,
    whatsappNumber,
    detail: {
      userId: randomUUID(), firstName, lastNameInitial, ...status, confirmedDriver, referredAt: ago(since), memberSince: ago(since),
      completedTrips: tripCount, firstTripAt: trips.at(-1)?.completedAt ?? null, lastTripAt: trips[0]?.completedAt ?? null,
      driverCategory: confirmedDriver ? 'private' : null, averageRating: tripCount ? 4.7 : null, totalRatings: tripCount,
      vehicles: confirmedDriver ? [{ type: 'car', brand: 'Toyota', model: 'Vitz', color: 'Gris', licensePlate: `${1000 + since}AB01` }] : [],
      rewardWindowEndsAt: rewards.length ? ago(since - 365) : null,
      earnings: { rewardCount: rewards.length, earnedTokens: earned, pendingTokens: pending, releasedTokens: earned - pending, reversedTokens: 0, earnedAmount: earned * 100, currency: 'CDF' },
      rewards: rewards.map((rewardTokens, index) => ({ id: randomUUID(), sourceType: index % 2 ? 'subscription_payment' : 'booking_payment', rewardTokens, status: index ? 'available' : 'pending', createdAt: ago(index * 9 + 2), holdUntil: ago(-5) })),
    },
  };
}

function referralsOf(store: ReferralStore, userId: string): DemoReferral[] {
  let list = store.referrals.get(userId);
  if (!list) {
    list = [
      demo('Grâce', 'K.', { driverStatus: 'active', identityStatus: 'approved' }, 48, 14, [12.5, 40, 8.25]),
      demo('Papy', 'M.', { driverStatus: 'active', identityStatus: 'approved' }, 30, 3, [6]),
      demo('Merveille', 'T.', { driverStatus: 'active', identityStatus: 'approved' }, 6, 0, []),
      demo('Jonathan', 'B.', { driverStatus: 'identity_pending', identityStatus: 'pending' }, 4, 0, []),
      demo('Ruth', 'N.', { driverStatus: 'identity_required', identityStatus: 'rejected' }, 12, 0, []),
      demo('Christian', 'L.', { driverStatus: 'not_requested', identityStatus: 'not_started' }, 60, 0, [3.5], null),
    ];
    store.referrals.set(userId, list);
  }
  return list;
}

const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const isProgress = ({ detail }: DemoReferral) => !['active', 'not_requested', 'restricted'].includes(detail.driverStatus);

/** `parts` suit `field/referrals`. null = ressource inconnue. */
export function readReferrals(store: ReferralStore, userId: string, parts: string[], query: URLSearchParams): unknown {
  const all = referralsOf(store, userId);
  const page = Math.max(1, Number(query.get('page')) || 1);
  const limit = Math.max(1, Math.min(100, Number(query.get('limit')) || 20));
  const slice = <T>(items: T[]) => items.slice((page - 1) * limit, page * limit);
  if (!parts.length) {
    const filter = query.get('filter');
    const search = normalize(query.get('search') ?? '');
    const matching = all.filter((item) => (filter === 'drivers' ? item.detail.confirmedDriver : filter !== 'progress' || isProgress(item))
      && normalize(`${item.detail.firstName} ${item.detail.lastNameInitial}`).includes(search));
    return {
      items: slice(matching).map(({ detail }) => detail), total: matching.length, page, limit,
      counts: { all: all.length, drivers: all.filter(({ detail }) => detail.confirmedDriver).length, progress: all.filter(isProgress).length },
    };
  }
  const referral = all.find(({ detail }) => detail.userId === parts[0]);
  if (!referral) return null;
  if (parts.length === 1) return referral.detail;
  if (parts.length !== 2) return null;
  if (parts[1] === 'trips') return { items: slice(referral.trips), total: referral.trips.length, page, limit };
  if (parts[1] === 'contact' && referral.whatsappNumber && referral.detail.driverStatus !== 'restricted') return { whatsappNumber: referral.whatsappNumber };
  return null;
}

/** `parts` suit `conversations`. null = ressource inconnue. */
export function handleConversation(store: ReferralStore, method: string, userId: string, parts: string[], body: unknown): unknown {
  const input = (body ?? {}) as { userId?: string; content?: string };
  if (method === 'POST' && parts[0] === 'direct' && input.userId) {
    const existing = [...store.conversations].find(([, item]) => item.owner === userId && item.userId === input.userId);
    if (existing) return { id: existing[0] };
    const id = randomUUID();
    store.conversations.set(id, { owner: userId, userId: input.userId, messages: [] });
    return { id };
  }
  const conversation = store.conversations.get(parts[0]);
  if (conversation?.owner !== userId || parts[1] !== 'messages') return null;
  if (method === 'GET') return { data: conversation.messages };
  if (!input.content?.trim()) return null;
  const message: ConversationMessage = { id: randomUUID(), senderId: userId, content: input.content.trim(), createdAt: new Date().toISOString() };
  conversation.messages.unshift(message);
  return message;
}

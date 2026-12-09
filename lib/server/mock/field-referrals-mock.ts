import { randomUUID } from 'crypto';
import type { ConversationMessage, FieldReferralDetail, FieldReferralTrip, FieldSmsExclusion, FieldSmsRecent, FieldSmsResult, FieldSmsStatus } from '@/lib/api/types';
import { DEFAULT_SUFFIX, gsmFriendly, previewSms } from '@/lib/field-sms';

/** Filleuls et messagerie simulés (PARTNERS_API_MOCK) : mêmes formes que partners/field-referrals du backend. */
// Numéros de démonstration impossibles en RDC (243 0…) : un essai n'écrit jamais à une vraie personne.
type DemoReferral = { detail: FieldReferralDetail; trips: FieldReferralTrip[]; whatsappNumber: string | null };
export interface ReferralStore {
  referrals: Map<string, DemoReferral[]>;
  conversations: Map<string, { owner: string; userId: string; messages: ConversationMessage[] }>;
  sms?: Map<string, SmsLog>;
}

/** SMS simulés : rien ne part, mais quota, exclusions et rejeu suivent le serveur. */
interface SmsLog { day: string; used: number; recent: FieldSmsRecent[]; requests: Map<string, { key: string; result: FieldSmsResult }>; contacted: Map<string, number> }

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

const SMS_DAILY_LIMIT = 100;
const SMS_MAX_RECIPIENTS = 100;
const SMS_WINDOW = { start: '08:00', end: '20:00', timezone: 'Africa/Kinshasa' };
// Démonstration : Ruth a refusé les SMS de Zwanga.
const SMS_OPTED_OUT = new Set(['Ruth']);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function kinshasa(now: Date) {
  return {
    day: new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Kinshasa' }).format(now),
    time: new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Kinshasa', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now),
  };
}

const smsFailure = (status: number, code: string, message: string) => ({ status, body: { statusCode: status, code, message } });

/** `field/sms` simulé. null = méthode inconnue. */
export function handleFieldSms(store: ReferralStore, method: string, userId: string, agentFirstName: string | null, organizationActive: boolean, body: unknown, now = new Date()): { status: number; body: unknown } | null {
  store.sms ??= new Map();
  const { day, time } = kinshasa(now);
  let log = store.sms.get(userId);
  if (!log) store.sms.set(userId, (log = { day, used: 0, recent: [], requests: new Map(), contacted: new Map() }));
  if (log.day !== day) Object.assign(log, { day, used: 0 });
  const windowOpen = time >= SMS_WINDOW.start && time < SMS_WINDOW.end;
  const name = gsmFriendly((agentFirstName ?? '').trim().split(/\s+/u)[0] ?? '').slice(0, 20);
  const prefix = name ? `${name} (agent Zwanga) : ` : 'Votre agent Zwanga : ';
  if (method === 'GET') {
    const status: FieldSmsStatus = {
      enabled: true, unavailableReason: null, organizationActive, sendingWindow: SMS_WINDOW, windowOpen,
      dailyLimit: SMS_DAILY_LIMIT, usedToday: log.used, remainingToday: Math.max(0, SMS_DAILY_LIMIT - log.used),
      maxRecipients: SMS_MAX_RECIPIENTS, maxSegments: 2, frequencyCapDays: 3, prefix, suffixExample: DEFAULT_SUFFIX, recent: log.recent.slice(0, 5),
    };
    return { status: 200, body: status };
  }
  if (method !== 'POST') return null;
  const input = (body ?? {}) as { requestId?: unknown; referralIds?: unknown; message?: unknown };
  const ids = Array.isArray(input.referralIds) ? input.referralIds : null;
  if (typeof input.requestId !== 'string' || !UUID_RE.test(input.requestId) || !ids || !ids.length || ids.length > SMS_MAX_RECIPIENTS
    || new Set(ids).size !== ids.length || !ids.every((id) => typeof id === 'string' && UUID_RE.test(id))
    || typeof input.message !== 'string' || !input.message.length || input.message.length > 320) {
    return smsFailure(400, 'SMS_INVALID_INPUT', 'Vérifiez les champs, dates et numéros saisis.');
  }
  if (!organizationActive) return smsFailure(403, 'SMS_FORBIDDEN', 'Vous ne disposez pas de cette autorisation.');
  const message = input.message.replace(/\r\n?/g, '\n').trim();
  const key = JSON.stringify([[...ids].sort(), message]);
  const replay = log.requests.get(input.requestId);
  if (replay) return replay.key === key ? { status: 201, body: { ...replay.result, replayed: true } } : smsFailure(409, 'SMS_IDEMPOTENCY_CONFLICT', 'Cette demande a déjà servi à une autre opération.');
  const problem = previewSms({ prefix, message, suffix: DEFAULT_SUFFIX, names: [], maxSegments: 2 }).problem;
  const codes = { empty: 'SMS_INVALID_MESSAGE', placeholder: 'SMS_UNKNOWN_PLACEHOLDER', link: 'SMS_LINKS_FORBIDDEN', tooLong: 'SMS_MESSAGE_TOO_LONG' } as const;
  if (problem) return smsFailure(400, codes[problem], 'Message refusé.');
  const mine = new Map(referralsOf(store, userId).map((item) => [item.detail.userId, item]));
  const excluded: Record<FieldSmsExclusion, number> = { notReferral: 0, inactiveAccount: 0, noPhone: 0, invalidPhone: 0, unverifiedPhone: 0, optedOut: 0, frequencyCap: 0, duplicates: 0 };
  const eligible: DemoReferral[] = [];
  for (const id of ids as string[]) {
    const item = mine.get(id);
    const reason: FieldSmsExclusion | null = !item ? 'notReferral'
      : item.detail.driverStatus === 'restricted' ? 'inactiveAccount'
        : !item.whatsappNumber ? 'noPhone'
          : SMS_OPTED_OUT.has(item.detail.firstName) ? 'optedOut'
            : now.getTime() - (log.contacted.get(id) ?? 0) < 3 * DAY ? 'frequencyCap' : null;
    if (reason) excluded[reason]++;
    else eligible.push(item!);
  }
  if (eligible.length && log.used + eligible.length > SMS_DAILY_LIMIT) return smsFailure(429, 'SMS_FIELD_DAILY_LIMIT', 'Limite du jour atteinte.');
  const names = eligible.map((item) => item.detail.firstName);
  const preview = previewSms({ prefix, message, suffix: DEFAULT_SUFFIX, names, maxSegments: 2 });
  if (eligible.length && preview.problem === 'tooLong') return smsFailure(400, 'SMS_MESSAGE_TOO_LONG', 'Message trop long.');
  const result: FieldSmsResult = {
    campaignId: eligible.length ? randomUUID() : null, recipients: eligible.length, segments: eligible.length ? preview.total : 0,
    excluded, replayed: false, sendingWindow: SMS_WINDOW, windowOpen,
  };
  if (eligible.length) {
    log.used += eligible.length;
    for (const item of eligible) log.contacted.set(item.detail.userId, now.getTime());
    log.recent.unshift({
      id: result.campaignId!, message: prefix + message, status: windowOpen ? 'completed' : 'sending', createdAt: now.toISOString(),
      recipients: eligible.length, queued: windowOpen ? 0 : eligible.length, sent: windowOpen ? eligible.length : 0, failed: 0, skipped: 0,
    });
  }
  log.requests.set(input.requestId, { key, result });
  return { status: 201, body: result };
}

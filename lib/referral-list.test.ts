import { describe, expect, it } from 'vitest';
import type { FieldReferral } from './api/types';
import { DEFAULT_VIEW, isPhoneQuery, parseView, referralRole, roleCounts, viewParams, viewReferrals } from './referral-list';

const NOW = Date.parse('2026-12-09T12:00:00Z');
const DAY = 86_400_000;
let seq = 0;
function referral(firstName: string, daysAgo: number, extra: Partial<FieldReferral> = {}): FieldReferral {
  seq++;
  return {
    userId: `00000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
    firstName, lastNameInitial: 'K.', driverStatus: 'not_requested', identityStatus: 'not_started', confirmedDriver: false,
    referredAt: new Date(NOW - daysAgo * DAY).toISOString(), completedTrips: 0, firstTripAt: null, lastTripAt: null,
    earnings: { rewardCount: 0, earnedTokens: 0, pendingTokens: 0, releasedTokens: 0, reversedTokens: 0, earnedAmount: 0, currency: null },
    ...extra,
  };
}

const grace = referral('Grâce', 40, { driverStatus: 'active', confirmedDriver: true, completedTrips: 14, earnings: { ...referral('x', 0).earnings, earnedTokens: 60 } });
const papy = referral('Papy', 3, { driverStatus: 'active', confirmedDriver: true, completedTrips: 3 });
const jonathan = referral('Jonathan', 4, { driverStatus: 'identity_pending', identityStatus: 'pending' });
const christian = referral('Christian', 60);
const eric = referral('Éric', 10, { driverStatus: 'restricted' });
const all = [christian, papy, eric, grace, jonathan];
const names = (items: FieldReferral[]) => items.map((item) => item.firstName);

describe('liste des filleuls', () => {
  it('classe chaque filleul comme les compteurs du serveur', () => {
    expect([grace, jonathan, christian, eric].map(referralRole)).toEqual(['drivers', 'progress', 'passengers', 'restricted']);
  });

  it('trie par date d’inscription, rôle, prénom, trajets et gains', () => {
    const sorted = (sort: typeof DEFAULT_VIEW.sort) => names(viewReferrals(all, { ...DEFAULT_VIEW, sort }, NOW));
    expect(sorted('recent')).toEqual(['Papy', 'Jonathan', 'Éric', 'Grâce', 'Christian']);
    expect(sorted('oldest')).toEqual(['Christian', 'Grâce', 'Éric', 'Jonathan', 'Papy']);
    expect(sorted('role')).toEqual(['Papy', 'Grâce', 'Jonathan', 'Christian', 'Éric']);
    expect(sorted('name')).toEqual(['Christian', 'Éric', 'Grâce', 'Jonathan', 'Papy']);
    expect(sorted('trips').slice(0, 2)).toEqual(['Grâce', 'Papy']);
    expect(sorted('earnings')[0]).toBe('Grâce');
  });

  it('filtre par rôle et par période d’inscription, et compte les rôles de la recherche', () => {
    expect(names(viewReferrals(all, { ...DEFAULT_VIEW, role: 'drivers' }, NOW))).toEqual(['Papy', 'Grâce']);
    expect(names(viewReferrals(all, { ...DEFAULT_VIEW, period: '7' }, NOW))).toEqual(['Papy', 'Jonathan']);
    expect(roleCounts(all, { query: '', period: 'any' }, NOW)).toEqual({ all: 5, drivers: 2, progress: 1, passengers: 1, restricted: 1 });
    expect(roleCounts(all, { query: '', period: '30' }, NOW)).toEqual({ all: 3, drivers: 1, progress: 1, passengers: 0, restricted: 1 });
  });

  it('cherche par prénom sans accents ni casse, initiale comprise', () => {
    expect(names(viewReferrals(all, { ...DEFAULT_VIEW, query: 'GRACE' }, NOW))).toEqual(['Grâce']);
    expect(names(viewReferrals(all, { ...DEFAULT_VIEW, query: 'eric k.' }, NOW))).toEqual(['Éric']);
    expect(viewReferrals(all, { ...DEFAULT_VIEW, query: 'zzz' }, NOW)).toEqual([]);
  });

  it('reconnaît un numéro saisi, que la recherche ne peut pas trouver', () => {
    expect(isPhoneQuery('0812 345 678')).toBe(true);
    expect(isPhoneQuery('+243 81')).toBe(true);
    expect(isPhoneQuery('Papy')).toBe(false);
    expect(isPhoneQuery('12')).toBe(false);
  });

  it('enregistre et relit une vue, et ignore les valeurs inconnues', () => {
    const view = { query: 'pa', role: 'drivers', period: '30', sort: 'role' } as const;
    expect(parseView(viewParams(view, new URLSearchParams()))).toEqual(view);
    expect(viewParams(DEFAULT_VIEW, new URLSearchParams('autre=1')).toString()).toBe('autre=1');
    expect(parseView(new URLSearchParams('role=admin&tri=prix&inscrits=2'))).toEqual(DEFAULT_VIEW);
  });
});

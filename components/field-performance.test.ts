import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { FieldPerformance } from '@/lib/api/types';

const hook = vi.hoisted(() => ({ currentData: undefined as FieldPerformance | undefined, data: undefined as FieldPerformance | undefined, isFetching: false, isError: false, refetch: vi.fn() }));
vi.mock('@/lib/api/api', () => ({ useFieldPerformanceQuery: () => hook }));
import { FieldPerformanceDashboard, FieldPerformanceView } from './field-performance';

const fixture: FieldPerformance = {
  period: '2026-12', currentPeriod: '2026-12', earliestPeriod: '2026-01', timezone: 'Africa/Kinshasa', generatedAt: '2026-12-08T12:00:00Z',
  earnings: { earnedTokens: 12.5, pendingTokens: 2.5, releasedTokens: 10, reversedTokens: 3, rewardCount: 2, amounts: [{ currency: 'CDF', amount: 125 }] },
  bonus: null, monthlyWinner: null, history: [{ period: '2026-12', earnedTokens: 12.5, pendingTokens: 2.5, releasedTokens: 10, reversedTokens: 3, rewardCount: 2, amounts: [], bonusTokens: 0 }],
  stats: { newReferrals: 15, registeredDrivers: 12, driversWithTrips: 4, completedTrips: 20, contacts: 32 },
  ranking: { page: 1, total: 2, hasMore: false, me: { name: 'Aline K.', team: 'Gombe', rank: 1, registered: 12, activeDrivers: 4, isMe: true }, items: [{ name: 'Aline K.', team: 'Gombe', rank: 1, registered: 12, activeDrivers: 4, isMe: true }, { name: 'Paul M.', team: 'Limete', rank: 2, registered: 10, activeDrivers: 8, isMe: false }] },
};
const view = (data: FieldPerformance) => renderToStaticMarkup(createElement(FieldPerformanceView, { data, onMonth: vi.fn(), onPage: vi.fn() }));
describe('monthly field dashboard', () => {
  it('shows month-to-date earnings, pending amounts, own global rank and a provisional bonus', () => {
    const html = view(fixture);
    expect(html).toContain('décembre 2026 à ce jour'); expect(html).toContain('12,5 jetons'); expect(html).toContain('2,5 jetons');
    expect(html).toContain('125 CDF'); expect(html).toContain('annulés, exclus des gains');
    expect(html).toContain('Vous êtes en tête ce mois-ci'); expect(html).toContain('aria-current="true"'); expect(html).toContain('Paul M.');
    expect(html).toContain('Le gagnant sera désigné à la clôture'); expect(html).not.toContain('Votre bonus surprise :');
  });
  it('keeps an awarded winner even if later corrections change the ranking', () => {
    const html = view({ ...fixture, period: '2026-11', bonus: { tokens: 100, note: 'Bravo pour votre recrutement.', awardedAt: '2026-12-01' }, monthlyWinner: { name: 'Aline K.', registered: 12, isMe: true, awardedAt: '2026-12-01' }, ranking: { ...fixture.ranking, me: { ...fixture.ranking.me!, rank: 2 } } });
    expect(html).toContain('novembre 2026'); expect(html).not.toContain('novembre 2026 à ce jour');
    expect(html).toContain('Votre bonus surprise : 100 jetons'); expect(html).toContain('Bravo pour votre recrutement.'); expect(html).not.toContain('Vous êtes en tête');
  });
  it('never presents cached data from another month while the selected month loads', () => {
    hook.data = fixture; hook.currentData = undefined; hook.isFetching = true; hook.isError = false;
    const html = renderToStaticMarkup(createElement(FieldPerformanceDashboard, { organizationId: 'team' }));
    expect(html).toContain('Chargement de vos performances'); expect(html).not.toContain('12,5 jetons');
  });
  it('shows an explicit error without inventing zero earnings', () => {
    hook.currentData = undefined; hook.isFetching = false; hook.isError = true;
    const html = renderToStaticMarkup(createElement(FieldPerformanceDashboard, { organizationId: 'team' }));
    expect(html).toContain('Impossible d’actualiser'); expect(html).not.toContain('0 jeton');
  });
});

import type { FieldPerformance } from '@/lib/api/types';
import { readReferrals, type ReferralStore } from './field-referrals-mock';

const monthOf = (date: string) => new Date(new Date(date).getTime() + 3600000).toISOString().slice(0, 7);
export function mockFieldPerformance(store: ReferralStore, userId: string, team: string, period: string, page: number): FieldPerformance {
  readReferrals(store, userId, [], new URLSearchParams());
  const all = store.referrals.get(userId) ?? [];
  const drivers = all.filter(item => item.detail.confirmedDriver);
  const currentPeriod = monthOf(new Date().toISOString());
  const [year, month] = period.split('-').map(Number);
  const history = Array.from({ length: 12 }, (_, i) => {
    const key = new Date(Date.UTC(year, month - 12 + i, 15)).toISOString().slice(0, 7);
    const rewards = drivers.flatMap(item => item.detail.rewards).filter(reward => monthOf(reward.createdAt) === key);
    const earnedTokens = rewards.filter(r => r.status !== 'reversed').reduce((sum, r) => sum + r.rewardTokens, 0);
    return { period: key, earnedTokens, pendingTokens: rewards.filter(r => r.status === 'pending').reduce((sum, r) => sum + r.rewardTokens, 0), releasedTokens: rewards.filter(r => r.status === 'available').reduce((sum, r) => sum + r.rewardTokens, 0), reversedTokens: 0, rewardCount: rewards.length, amounts: earnedTokens ? [{ currency: 'CDF', amount: earnedTokens * 100 }] : [], bonusTokens: 0 };
  }).filter(row => row.period >= '2000-01');
  const registered = drivers.filter(item => monthOf(item.detail.memberSince) === period);
  const activeDrivers = registered.filter(item => item.trips.some(trip => trip.completedAt && monthOf(trip.completedAt) <= period)).length;
  const me = { name: 'Vous', team, rank: registered.length ? 1 : null, registered: registered.length, activeDrivers, isMe: true };
  return { period, currentPeriod, earliestPeriod: monthOf(all.at(-1)?.detail.memberSince ?? new Date().toISOString()), timezone: 'Africa/Kinshasa', generatedAt: new Date().toISOString(), earnings: history.at(-1)!, bonus: null, history,
    stats: { newReferrals: all.filter(item => monthOf(item.detail.memberSince) === period).length, registeredDrivers: me.registered, driversWithTrips: activeDrivers, completedTrips: drivers.flatMap(item => item.trips).filter(trip => trip.completedAt && monthOf(trip.completedAt) === period).length, contacts: 0 },
    ranking: { me, total: 1, items: page === 1 ? [me] : [], page, hasMore: false }, monthlyWinner: null };
}

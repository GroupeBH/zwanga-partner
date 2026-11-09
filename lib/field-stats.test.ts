import { describe, expect, it } from 'vitest';
import { contactsPerAgent, contactsPerDay, funnel, leadsPerAgent, leadsPerWeek, percent, statusBreakdown, weekStart } from './field-stats';
import { niceMax } from '@/components/charts';

// Lundi 9 novembre 2026, 10 h à Kinshasa (UTC+1).
const now = new Date('2026-11-09T09:00:00Z');

describe('statistiques terrain', () => {
  it('compte les démarchés par semaine (lundi, fuseau de Kinshasa)', () => {
    expect(weekStart('2026-11-15')).toBe('2026-11-09');
    const weeks = leadsPerWeek([
      { createdAt: '2026-11-09T08:00:00Z' },
      // Dimanche 8 novembre à 23 h 30 UTC = lundi 9 à 0 h 30 à Kinshasa.
      { createdAt: '2026-11-08T23:30:00Z' },
      { createdAt: '2026-11-03T10:00:00Z' },
      { createdAt: '2026-01-01T10:00:00Z' },
    ], now, 3);
    expect(weeks).toEqual([{ start: '2026-10-26', count: 0 }, { start: '2026-11-02', count: 1 }, { start: '2026-11-09', count: 2 }]);
  });

  it('additionne les contacts des rapports de l’agent sur la fenêtre', () => {
    const reports = [
      { reportDate: '2026-11-09', contactsCount: 4, agentId: 'a' },
      { reportDate: '2026-11-09', contactsCount: 9, agentId: 'b' },
      { reportDate: '2026-11-07', contactsCount: 2, agentId: 'a' },
      { reportDate: '2026-10-01', contactsCount: 50, agentId: 'a' },
    ];
    expect(contactsPerDay(reports, now, 3, 'a')).toEqual([{ day: '2026-11-07', contacts: 2 }, { day: '2026-11-08', contacts: 0 }, { day: '2026-11-09', contacts: 4 }]);
    expect(contactsPerDay(reports, now, 1).at(-1)?.contacts).toBe(13);
    expect([...contactsPerAgent(reports, now, 3)]).toEqual([['a', 6], ['b', 9]]);
  });

  it('suit les mêmes étapes cumulées que la performance d’équipe du backend', () => {
    const leads = (['CONTACTED', 'KYC_REJECTED', 'KYC_APPROVED', 'READY_TO_DRIVE', 'FIRST_TRIP'] as const).map((status) => ({ status }));
    expect(funnel(leads)).toEqual({ contacted: 5, registered: 4, kycApproved: 3, readyToDrive: 2, firstTrip: 1 });
    expect(statusBreakdown(leads).filter((row) => row.count).map((row) => row.status)).toEqual(['CONTACTED', 'KYC_REJECTED', 'KYC_APPROVED', 'READY_TO_DRIVE', 'FIRST_TRIP']);
    expect(percent(1, 3)).toBe(33);
    expect(percent(0, 0)).toBeNull();
  });

  it('répartit les dossiers par membre, membres sans dossier inclus', () => {
    const rows = leadsPerAgent(
      [{ agentId: 'b', status: 'FIRST_TRIP' }, { agentId: 'b', status: 'CONTACTED' }, { agentId: 'gone', status: 'REGISTERED' }],
      [{ userId: 'a', name: 'Alice' }, { userId: 'b', name: 'Jean' }],
    );
    expect(rows).toEqual([
      { agentId: 'b', name: 'Jean', inProgress: 1, firstTrip: 1 },
      { agentId: 'gone', name: 'Ancien membre', inProgress: 1, firstTrip: 0 },
      { agentId: 'a', name: 'Alice', inProgress: 0, firstTrip: 0 },
    ]);
  });

  it('arrondit l’axe à une valeur lisible', () => {
    expect([0, 3, 7, 13, 26, 140].map(niceMax)).toEqual([4, 4, 10, 20, 50, 200]);
  });
});

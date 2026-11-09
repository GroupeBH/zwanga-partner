import type { FieldDailyReport, FieldLead, FieldLeadStatus } from './api/types';

/** Ordre du parcours d'un conducteur démarché, du premier contact au premier trajet. */
export const LEAD_STAGES: readonly FieldLeadStatus[] = [
  'CONTACTED', 'REGISTERED', 'ONBOARDING', 'KYC_PENDING', 'KYC_REJECTED', 'KYC_APPROVED', 'READY_TO_DRIVE', 'FIRST_TRIP',
];

export const LEAD_STATUS_LABEL: Record<FieldLeadStatus, string> = {
  CONTACTED: 'Contacté',
  REGISTERED: 'Inscrit',
  ONBOARDING: 'Inscription conducteur commencée',
  KYC_PENDING: 'Identité en vérification',
  KYC_REJECTED: 'Identité refusée',
  KYC_APPROVED: 'Identité vérifiée',
  READY_TO_DRIVE: 'Prêt à conduire',
  FIRST_TRIP: 'Premier trajet effectué',
};

/** Jour civil à Kinshasa (YYYY-MM-DD) : les objectifs et rapports du backend suivent ce fuseau. */
export function kinshasaDay(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Kinshasa', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Lundi de la semaine du jour donné. */
export function weekStart(day: string): string {
  const weekday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
  return addDays(day, -weekday);
}

export function shortDay(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

/** Conducteurs démarchés par semaine, sur les `weeks` dernières semaines (semaine en cours incluse). */
export function leadsPerWeek(leads: readonly Pick<FieldLead, 'createdAt'>[], now: Date, weeks = 8): { start: string; count: number }[] {
  const current = weekStart(kinshasaDay(now));
  const counts = new Map(Array.from({ length: weeks }, (_, index) => [addDays(current, (index - weeks + 1) * 7), 0]));
  for (const lead of leads) {
    const start = weekStart(kinshasaDay(new Date(lead.createdAt)));
    const count = counts.get(start);
    if (count !== undefined) counts.set(start, count + 1);
  }
  return [...counts].map(([start, count]) => ({ start, count }));
}

/** Personnes contactées par jour d'après les rapports journaliers, sur les `days` derniers jours. */
export function contactsPerDay(reports: readonly Pick<FieldDailyReport, 'reportDate' | 'contactsCount' | 'agentId'>[], now: Date, days = 14, agentId?: string): { day: string; contacts: number }[] {
  const today = kinshasaDay(now);
  const totals = new Map(Array.from({ length: days }, (_, index) => [addDays(today, index - days + 1), 0]));
  for (const report of reports) {
    if (agentId && report.agentId !== agentId) continue;
    const total = totals.get(report.reportDate);
    if (total !== undefined) totals.set(report.reportDate, total + report.contactsCount);
  }
  return [...totals].map(([day, contacts]) => ({ day, contacts }));
}

export function statusBreakdown(leads: readonly Pick<FieldLead, 'status'>[]): { status: FieldLeadStatus; count: number }[] {
  return LEAD_STAGES.map((status) => ({ status, count: leads.filter((lead) => lead.status === status).length }));
}

const REACHED: Record<'registered' | 'kycApproved' | 'readyToDrive' | 'firstTrip', readonly FieldLeadStatus[]> = {
  registered: LEAD_STAGES.filter((status) => status !== 'CONTACTED'),
  kycApproved: ['KYC_APPROVED', 'READY_TO_DRIVE', 'FIRST_TRIP'],
  readyToDrive: ['READY_TO_DRIVE', 'FIRST_TRIP'],
  firstTrip: ['FIRST_TRIP'],
};

/**
 * Étapes atteintes, cumulées : mêmes définitions que la performance d'équipe du backend
 * (partners.service fieldTeam), pour que « mes chiffres » et « l'équipe » se comparent.
 */
export function funnel(leads: readonly Pick<FieldLead, 'status'>[]) {
  const count = (statuses: readonly FieldLeadStatus[]) => leads.filter((lead) => statuses.includes(lead.status)).length;
  return {
    contacted: leads.length,
    registered: count(REACHED.registered),
    kycApproved: count(REACHED.kycApproved),
    readyToDrive: count(REACHED.readyToDrive),
    firstTrip: count(REACHED.firstTrip),
  };
}

/** Part en pourcentage entier, ou null quand la base est vide (pas de « 0 % » trompeur). */
export function percent(value: number, total: number): number | null {
  return total > 0 ? Math.round((value / total) * 100) : null;
}

/** Dossiers par membre : en cours ou arrivés au premier trajet, triés du plus actif au moins actif. */
export function leadsPerAgent(leads: readonly Pick<FieldLead, 'agentId' | 'status'>[], members: readonly { userId: string; name: string }[]) {
  const rows = new Map(members.map((member) => [member.userId, { agentId: member.userId, name: member.name || 'Sans nom', inProgress: 0, firstTrip: 0 }]));
  for (const lead of leads) {
    const row = rows.get(lead.agentId) ?? { agentId: lead.agentId, name: 'Ancien membre', inProgress: 0, firstTrip: 0 };
    if (lead.status === 'FIRST_TRIP') row.firstTrip += 1; else row.inProgress += 1;
    rows.set(lead.agentId, row);
  }
  return [...rows.values()].sort((a, b) => b.inProgress + b.firstTrip - (a.inProgress + a.firstTrip) || b.firstTrip - a.firstTrip);
}

/** Personnes contactées par membre sur les `days` derniers jours (rapports visibles par l'utilisateur). */
export function contactsPerAgent(reports: readonly Pick<FieldDailyReport, 'reportDate' | 'contactsCount' | 'agentId'>[], now: Date, days = 14): Map<string, number> {
  const from = addDays(kinshasaDay(now), -(days - 1));
  const totals = new Map<string, number>();
  for (const report of reports) {
    if (report.reportDate < from || report.reportDate > kinshasaDay(now)) continue;
    totals.set(report.agentId, (totals.get(report.agentId) ?? 0) + report.contactsCount);
  }
  return totals;
}

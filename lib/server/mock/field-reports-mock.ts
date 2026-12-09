import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { FieldDailyReport } from '@/lib/api/types';
import { CONTACTS_MAX, REPORT_EDIT_DAYS, SUMMARY_MIN, TEXT_MAX, addDays, kinshasaDay } from '@/lib/field-reports';

/** Rapport simulé : `revisionCount` reste côté serveur, comme dans le backend (réservé aux admins). */
export interface MockReport extends FieldDailyReport {
  revisionCount: number;
}

export type ReportsResult =
  | { readonly status: 200 | 201; readonly body: unknown }
  | { readonly status: 400 | 409; readonly code: 'VALIDATION_FAILED' | 'CONFLICT'; readonly message: string };

const saveSchema = z.object({
  reportDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  contactsCount: z.number().int().min(0).max(CONTACTS_MAX),
  zone: z.string().max(100).optional(),
  summary: z.string().min(SUMMARY_MIN).max(TEXT_MAX),
  obstacles: z.string().max(TEXT_MAX).optional(),
}).strict();

const view = ({ revisionCount: _hidden, ...report }: MockReport): FieldDailyReport => report;

/** Trois rapports de démonstration pour un agent qui n'en a encore aucun : modifié, envoyé, clôturé. */
function seed(reports: MockReport[], organizationId: string, agentId: string, now: Date) {
  if (reports.some((report) => report.agentId === agentId)) return;
  const today = kinshasaDay(now);
  const at = (day: string, time: string) => new Date(`${day}T${time}:00+01:00`).toISOString();
  const demo = [
    { day: addDays(today, -1), contacts: 6, zone: 'Gombe', summary: 'Six conducteurs rencontrés au rond-point Victoire, deux inscriptions accompagnées jusqu’à la vérification d’identité.', obstacles: 'Réseau lent l’après-midi.', sent: '18:05', modified: '20:40' },
    { day: addDays(today, -3), contacts: 4, zone: 'Lingwala', summary: 'Quatre chauffeurs de moto rencontrés au marché, présentation de Zwanga et du parrainage.', obstacles: null, sent: '17:30', modified: null },
    { day: addDays(today, -REPORT_EDIT_DAYS - 3), contacts: 9, zone: null, summary: 'Journée de sensibilisation avec l’équipe : neuf contacts, trois rendez-vous pour l’inscription.', obstacles: null, sent: '19:10', modified: null },
  ];
  for (const item of demo) {
    const createdAt = at(item.day, item.sent);
    const modifiedAt = item.modified ? at(item.day, item.modified) : null;
    reports.push({
      id: randomUUID(), organizationId, agentId, reportDate: item.day, contactsCount: item.contacts, zone: item.zone, summary: item.summary,
      obstacles: item.obstacles, createdAt, updatedAt: modifiedAt ?? createdAt, modifiedAt, editableUntil: addDays(item.day, REPORT_EDIT_DAYS),
      revisionCount: modifiedAt ? 2 : 1,
    });
  }
}

export function handleFieldReports(
  reports: MockReport[], method: string, organizationId: string, userId: string, canSeeTeam: boolean, body: unknown, now = new Date(),
): ReportsResult | null {
  seed(reports, organizationId, userId, now);
  if (method === 'GET') {
    const items = reports.filter((report) => canSeeTeam || report.agentId === userId)
      .sort((a, b) => b.reportDate.localeCompare(a.reportDate) || b.updatedAt.localeCompare(a.updatedAt));
    return { status: 200, body: { items: items.map(view) } };
  }
  if (method !== 'POST') return null;
  const parsed = saveSchema.safeParse(body);
  const today = kinshasaDay(now);
  if (!parsed.success) return { status: 400, code: 'VALIDATION_FAILED', message: 'Rapport invalide' };
  const input = parsed.data;
  const date = new Date(`${input.reportDate}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== input.reportDate || input.reportDate > today) {
    return { status: 400, code: 'VALIDATION_FAILED', message: 'Date de rapport invalide' };
  }
  if (addDays(input.reportDate, REPORT_EDIT_DAYS) < today) {
    return { status: 409, code: 'CONFLICT', message: `Le délai de ${REPORT_EDIT_DAYS} jours pour ce rapport est dépassé.` };
  }
  const content = { contactsCount: input.contactsCount, zone: input.zone?.trim() || null, summary: input.summary.trim(), obstacles: input.obstacles?.trim() || null };
  if (content.summary.length < SUMMARY_MIN) return { status: 400, code: 'VALIDATION_FAILED', message: 'Résumé trop court' };
  const stampNow = now.toISOString();
  const current = reports.find((report) => report.agentId === userId && report.reportDate === input.reportDate);
  if (!current) {
    const report: MockReport = {
      id: randomUUID(), organizationId, agentId: userId, reportDate: input.reportDate, ...content,
      createdAt: stampNow, updatedAt: stampNow, modifiedAt: null, editableUntil: addDays(input.reportDate, REPORT_EDIT_DAYS), revisionCount: 1,
    };
    reports.push(report);
    return { status: 201, body: view(report) };
  }
  const unchanged = current.contactsCount === content.contactsCount && current.zone === content.zone && current.summary === content.summary && current.obstacles === content.obstacles;
  if (!unchanged) Object.assign(current, content, { updatedAt: stampNow, modifiedAt: stampNow, revisionCount: current.revisionCount + 1 });
  return { status: 201, body: view(current) };
}

import type { FieldDailyReport } from './api/types';

/** Un rapport reste modifiable, et un jour oublié rattrapable, jusqu'à 7 jours après sa date (règle du backend). */
export const REPORT_EDIT_DAYS = 7;
export const SUMMARY_MIN = 10;
export const TEXT_MAX = 5000;
export const CONTACTS_MAX = 100000;

/** Jour civil à Kinshasa, au format AAAA-MM-JJ. */
export function kinshasaDay(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Kinshasa', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export const lastEditableDay = (report: Pick<FieldDailyReport, 'reportDate' | 'editableUntil'>) =>
  report.editableUntil ?? addDays(report.reportDate, REPORT_EDIT_DAYS);

export const canEdit = (report: Pick<FieldDailyReport, 'reportDate' | 'editableUntil'>, today: string) => today <= lastEditableDay(report);

/** Jours encore rattrapables sans rapport de l'agent, du plus récent au plus ancien (aujourd'hui exclu). */
export function missingDays(reports: readonly Pick<FieldDailyReport, 'agentId' | 'reportDate'>[], agentId: string, today: string): string[] {
  const sent = new Set(reports.filter((report) => report.agentId === agentId).map((report) => report.reportDate));
  const days: string[] = [];
  for (let offset = 1; offset <= REPORT_EDIT_DAYS; offset++) {
    const day = addDays(today, -offset);
    if (!sent.has(day)) days.push(day);
  }
  return days;
}

const format = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('fr-FR', { ...options, timeZone: 'UTC' });

/** « aujourd’hui », « hier », sinon « lundi 8 décembre ». */
export function dayName(day: string, today: string): string {
  if (day === today) return 'aujourd’hui';
  if (day === addDays(today, -1)) return 'hier';
  return format(day, { weekday: 'long', day: 'numeric', month: 'long' });
}

export const shortDay = (day: string) => format(day, { weekday: 'short', day: 'numeric', month: 'short' });
export const longDay = (day: string) => format(day, { weekday: 'long', day: 'numeric', month: 'long' });

/** Titre du formulaire : « Rapport du jour », « Rapport d’hier », « Rapport du lundi 8 décembre ». */
export function reportTitle(day: string, today: string): string {
  if (day === today) return 'Rapport du jour';
  if (day === addDays(today, -1)) return 'Rapport d’hier';
  return `Rapport du ${longDay(day)}`;
}

/** « aujourd’hui à 18:05 », « hier à 09:12 », « le 3 déc. à 18:05 » (heure de Kinshasa). */
export function moment(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const time = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Kinshasa' });
  const day = kinshasaDay(date);
  const today = kinshasaDay(now);
  if (day === today) return `aujourd’hui à ${time}`;
  if (day === addDays(today, -1)) return `hier à ${time}`;
  return `le ${format(day, { day: 'numeric', month: 'short' })} à ${time}`;
}

/** « Envoyé hier à 18:05 » ou « Modifié aujourd’hui à 09:12 » : l'agent ne voit que la dernière version. */
export function stamp(report: Pick<FieldDailyReport, 'updatedAt' | 'createdAt' | 'modifiedAt'>, now = new Date()): string {
  if (report.modifiedAt) return `Modifié ${moment(report.modifiedAt, now)}`;
  if (report.createdAt) return `Envoyé ${moment(report.createdAt, now)}`;
  return `Enregistré ${moment(report.updatedAt, now)}`;
}

export interface ReportDraft {
  readonly contactsCount: string;
  readonly zone: string;
  readonly summary: string;
  readonly obstacles: string;
}

export const EMPTY_DRAFT: ReportDraft = { contactsCount: '0', zone: '', summary: '', obstacles: '' };

export const draftFrom = (report: Pick<FieldDailyReport, 'contactsCount' | 'zone' | 'summary' | 'obstacles'>): ReportDraft => ({
  contactsCount: String(report.contactsCount), zone: report.zone ?? '', summary: report.summary, obstacles: report.obstacles ?? '',
});

/** Même contenu une fois nettoyé, comme le compare le serveur (qui ne crée alors pas de nouvelle version). */
export function sameContent(a: ReportDraft, b: ReportDraft): boolean {
  return Number(a.contactsCount) === Number(b.contactsCount) && a.zone.trim() === b.zone.trim()
    && a.summary.trim() === b.summary.trim() && a.obstacles.trim() === b.obstacles.trim();
}

export type DraftProblem = 'contacts' | 'summary' | null;

export function draftProblem(draft: ReportDraft): DraftProblem {
  const count = Number(draft.contactsCount);
  if (draft.contactsCount === '' || !Number.isInteger(count) || count < 0 || count > CONTACTS_MAX) return 'contacts';
  if (draft.summary.trim().length < SUMMARY_MIN) return 'summary';
  return null;
}

export const draftKey = (organizationId: string, day: string) => `zp:rapport:${organizationId}:${day}`;

export function readDraft(value: string | null): ReportDraft | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as Partial<Record<keyof ReportDraft, unknown>>;
    const fields = ['contactsCount', 'zone', 'summary', 'obstacles'] as const;
    if (!fields.every((field) => typeof parsed[field] === 'string')) return null;
    return parsed as ReportDraft;
  } catch {
    return null;
  }
}

'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import clsx from 'clsx';
import { CalendarPlus, Check, Lock, MapPin, Minus, PenLine, Pencil, Plus } from 'lucide-react';
import { FieldPageHeader } from '@/components/field-activity';
import { Sheet } from '@/components/sheet';
import { Alert, Button, controlClass } from '@/components/ui';
import { errorCode, useFieldMembersQuery, useFieldOverviewQuery, useFieldReportsQuery, useSaveFieldReportMutation, useSessionQuery } from '@/lib/api/api';
import type { Capabilities, FieldDailyReport } from '@/lib/api/types';
import {
  CONTACTS_MAX, EMPTY_DRAFT, REPORT_EDIT_DAYS, SUMMARY_MIN, TEXT_MAX, addDays, canEdit, dayName, draftFrom, draftKey, draftProblem, kinshasaDay,
  lastEditableDay, longDay, missingDays, readDraft, reportTitle, sameContent, shortDay, stamp, type ReportDraft,
} from '@/lib/field-reports';

const contacts = (count: number) => `${count} contact${count > 1 ? 's' : ''}`;

function readStoredDraft(organizationId: string, day: string): ReportDraft | null {
  try { return readDraft(sessionStorage.getItem(draftKey(organizationId, day))); } catch { return null; }
}

/** Rapports journaliers : d'abord ce qui est déjà envoyé, puis la saisie ou la correction dans un panneau. */
export function FieldReports({ organizationId, capabilities }: { organizationId: string; capabilities: Capabilities }) {
  const teamView = capabilities.permissions.includes('recruits.read_team');
  const canReport = capabilities.permissions.includes('issues.create');
  const { data: session } = useSessionQuery();
  const { data: overview } = useFieldOverviewQuery(organizationId);
  const { data, error, isLoading, refetch } = useFieldReportsQuery(organizationId, { pollingInterval: 60_000, skipPollingIfUnfocused: true, refetchOnFocus: true });
  const { data: members } = useFieldMembersQuery(organizationId, { skip: !teamView });
  const [editing, setEditing] = useState<string | null>(null);
  const [tab, setTab] = useState<'mine' | 'team'>('mine');
  const [notice, setNotice] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<ReadonlySet<string>>(new Set());
  const userId = session?.identity.userId;
  const today = kinshasaDay();

  const all = data?.items ?? [];
  const mine = all.filter((report) => report.agentId === userId);
  const todayReport = mine.find((report) => report.reportDate === today);
  const previous = mine.filter((report) => report.reportDate !== today);
  const team = all.filter((report) => report.agentId !== userId);
  const missing = userId && data ? missingDays(mine, userId, today) : [];
  const names = new Map((members?.items ?? []).map((member) => [member.userId, member.name || 'Membre']));
  const editingReport = editing ? mine.find((report) => report.reportDate === editing) : undefined;

  // Brouillons non envoyés gardés sur l'appareil : relus à l'ouverture et après chaque fermeture du panneau.
  useEffect(() => {
    if (editing) return;
    const days = [today, ...Array.from({ length: REPORT_EDIT_DAYS }, (_, index) => addDays(today, -index - 1))];
    setDrafts(new Set(days.filter((day) => readStoredDraft(organizationId, day))));
  }, [editing, organizationId, today]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const open = (day: string) => { setNotice(null); setEditing(day); };

  return (
    <main className="flex flex-col gap-6 sm:gap-8">
      <FieldPageHeader title="Rapports" description={`Votre activité de chaque jour. Un rapport reste modifiable ${REPORT_EDIT_DAYS} jours.`} />

      {notice && <p role="status" className="flex items-center gap-2 rounded-xl bg-lime-100 px-4 py-3 text-sm font-medium text-lime-900"><Check size={18} aria-hidden />{notice}</p>}
      {isLoading && <p className="text-sm text-muted">Chargement des rapports…</p>}
      {error && (
        <div className="flex flex-wrap items-center gap-3"><Alert>Rapports indisponibles. Vérifiez votre connexion.</Alert><Button variant="secondary" onClick={() => refetch()}>Réessayer</Button></div>
      )}

      {data && (
        <section aria-labelledby="today-title" className={clsx('rounded-3xl border p-5 sm:p-6', todayReport ? 'border-line bg-surface' : 'border-brand-200 bg-brand-50')}>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">Aujourd’hui · {longDay(today)}</p>
          {todayReport ? (
            <>
              <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
                <h2 id="today-title" className="text-lg font-semibold">Rapport du jour envoyé</h2>
                <span className="rounded-full bg-brand-50 px-3 py-1 text-sm font-semibold tabular-nums text-brand-800">{contacts(todayReport.contactsCount)}</span>
              </div>
              <ReportText report={todayReport} />
              <p className="mt-3 text-xs text-muted">{stamp(todayReport)}</p>
              {canReport && canEdit(todayReport, today) && (
                <Button variant="secondary" onClick={() => open(today)} className="mt-4 w-full sm:w-auto"><Pencil size={16} aria-hidden />Modifier le rapport</Button>
              )}
            </>
          ) : (
            <>
              <h2 id="today-title" className="mt-2 text-lg font-semibold">Pas encore de rapport aujourd’hui</h2>
              <p className="mt-1 text-sm text-muted">Notez les personnes contactées, vos démarches et vos difficultés.</p>
              {canReport && (
                <Button onClick={() => open(today)} className="mt-4 w-full sm:w-auto">
                  <PenLine size={16} aria-hidden />{drafts.has(today) ? 'Reprendre le brouillon' : 'Rédiger le rapport du jour'}
                </Button>
              )}
            </>
          )}
          {!canReport && <p className="mt-3 text-sm text-muted">La saisie est indisponible tant que votre espace n’est pas actif.</p>}
        </section>
      )}

      {data && canReport && missing.length > 0 && (
        <section aria-labelledby="missing-title">
          <h2 id="missing-title" className="text-base font-semibold">Jours sans rapport</h2>
          <p className="text-sm text-muted">Vous pouvez encore les rattraper.</p>
          <ul className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
            {missing.map((day) => (
              <li key={day} className="shrink-0">
                <button type="button" onClick={() => open(day)} className="flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-medium hover:border-brand-300">
                  <CalendarPlus size={16} aria-hidden className="text-brand-700" /><span className="first-letter:uppercase">{shortDay(day)}</span>
                  {drafts.has(day) && <span className="rounded-full bg-warning-bg px-2 py-0.5 text-xs text-warning-ink">brouillon</span>}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {data && (
        <section aria-labelledby="history-title" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="history-title" className="text-lg font-semibold">{tab === 'team' ? 'Rapports de l’équipe' : 'Mes rapports'}</h2>
            {teamView && (
              <div role="tablist" aria-label="Rapports affichés" className="flex rounded-xl bg-canvas p-1">
                {([['mine', 'Les miens'], ['team', `Équipe · ${team.length}`]] as const).map(([value, label]) => (
                  <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setTab(value)}
                    className={clsx('min-h-10 rounded-lg px-4 text-sm font-medium', tab === value ? 'bg-surface text-ink shadow-sm' : 'text-muted')}>{label}</button>
                ))}
              </div>
            )}
          </div>
          {(tab === 'team' ? team : previous).length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line py-8 text-center text-sm text-muted">
              {tab === 'team' ? 'Aucun rapport de l’équipe pour le moment.' : 'Vos rapports des jours précédents apparaîtront ici.'}
            </p>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {(tab === 'team' ? team : previous).map((report) => (
                <ReportCard key={report.id} report={report} today={today} author={tab === 'team' ? names.get(report.agentId) ?? 'Membre' : null}
                  onEdit={tab === 'mine' && canReport && canEdit(report, today) ? () => open(report.reportDate) : null} closed={tab === 'mine' && !canEdit(report, today)} />
              ))}
            </ul>
          )}
        </section>
      )}

      {editing && (
        <ReportEditor key={editing} organizationId={organizationId} day={editing} today={today} report={editingReport} zones={overview?.zones ?? []}
          onClose={() => setEditing(null)}
          onSaved={(message) => { setEditing(null); setNotice(message); }}
          onStale={() => refetch()} />
      )}
    </main>
  );
}

function ReportText({ report, expanded = true }: { report: FieldDailyReport; expanded?: boolean }) {
  return (
    <>
      {report.zone && <p className="mt-2 flex items-center gap-1 text-xs font-medium text-muted"><MapPin size={14} aria-hidden />{report.zone}</p>}
      <p className={clsx('mt-2 whitespace-pre-wrap break-words text-sm', !expanded && 'line-clamp-3')}>{report.summary}</p>
      {report.obstacles && <p className={clsx('mt-2 whitespace-pre-wrap break-words text-sm text-muted', !expanded && 'line-clamp-2')}><span className="font-medium text-ink">Difficultés : </span>{report.obstacles}</p>}
    </>
  );
}

function ReportCard({ report, today, author, onEdit, closed }: { report: FieldDailyReport; today: string; author: string | null; onEdit: (() => void) | null; closed: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const long = report.summary.length + (report.obstacles?.length ?? 0) > 180 || report.summary.split('\n').length > 3;
  return (
    <li className="flex flex-col rounded-2xl border border-line bg-surface p-4 shadow-[0_1px_2px_rgb(31_26_23/0.04)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold first-letter:uppercase">{dayName(report.reportDate, today)}{author ? <span className="font-normal text-muted"> · {author}</span> : null}</p>
          <p className="text-xs text-muted">{stamp(report)}</p>
        </div>
        <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-brand-800">{contacts(report.contactsCount)}</span>
      </div>
      <ReportText report={report} expanded={expanded || !long} />
      {(long || onEdit || closed) && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          {long ? <button type="button" onClick={() => setExpanded(!expanded)} aria-expanded={expanded} className="min-h-10 text-sm font-medium text-brand-700">{expanded ? 'Réduire' : 'Lire tout'}</button> : <span />}
          {onEdit && <Button variant="secondary" onClick={onEdit} className="min-h-10"><Pencil size={15} aria-hidden />Modifier</Button>}
          {closed && <span className="flex items-center gap-1 text-xs text-muted"><Lock size={13} aria-hidden />Clôturé</span>}
        </div>
      )}
    </li>
  );
}

function ReportEditor({ organizationId, day, today, report, zones, onClose, onSaved, onStale }: {
  organizationId: string; day: string; today: string; report: FieldDailyReport | undefined; zones: readonly string[];
  onClose: () => void; onSaved: (message: string) => void; onStale: () => void;
}) {
  const saved = useMemo(() => (report ? draftFrom(report) : EMPTY_DRAFT), [report]);
  const key = draftKey(organizationId, day);
  const [draft, setDraft] = useState<ReportDraft>(saved);
  const [restored, setRestored] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [save, { isLoading: saving }] = useSaveFieldReportMutation();
  const problem = draftProblem(draft);
  const unchanged = Boolean(report) && sameContent(draft, saved);
  const count = Number(draft.contactsCount) || 0;

  // Un brouillon non envoyé (fermeture, coupure réseau) est repris à la réouverture.
  useEffect(() => {
    const stored = readStoredDraft(organizationId, day);
    if (stored && !sameContent(stored, report ? draftFrom(report) : EMPTY_DRAFT)) { setDraft(stored); setRestored(true); }
    setLoaded(true);
    // Lecture unique à l'ouverture : le panneau est recréé pour chaque jour (key).
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      if (sameContent(draft, saved) || (!report && sameContent(draft, EMPTY_DRAFT))) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, JSON.stringify(draft));
    } catch { /* stockage indisponible : le brouillon reste en mémoire */ }
  }, [draft, key, loaded, report, saved]);

  const change = (patch: Partial<ReportDraft>) => { setDraft((current) => ({ ...current, ...patch })); setFailure(null); };
  const step = (delta: number) => change({ contactsCount: String(Math.min(CONTACTS_MAX, Math.max(0, count + delta))) });
  const discard = () => { setDraft(saved); setRestored(false); };

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (problem || unchanged || saving) return;
    const result = await save({
      organizationId, reportDate: day, contactsCount: Number(draft.contactsCount), zone: draft.zone.trim() || undefined,
      summary: draft.summary.trim(), obstacles: draft.obstacles.trim() || undefined,
    });
    if ('data' in result) {
      try { sessionStorage.removeItem(key); } catch { /* rien à nettoyer */ }
      onSaved(report ? 'Modifications enregistrées.' : 'Rapport envoyé. Merci !');
      return;
    }
    const code = errorCode(result.error);
    if (code === 'CONFLICT') { onStale(); setFailure(`Ce rapport est clôturé : le délai de ${REPORT_EDIT_DAYS} jours est dépassé.`); return; }
    if (code === 'ACCESS_DENIED') { setFailure('Votre espace terrain n’est plus actif : le rapport ne peut pas être envoyé.'); return; }
    if (code === 'VALIDATION_FAILED') { setFailure(`Vérifiez le nombre de personnes contactées et vos activités (${SUMMARY_MIN} caractères minimum).`); return; }
    setFailure('Envoi impossible pour le moment. Votre brouillon reste sur cet appareil : réessayez quand le réseau revient.');
  }

  const closedNow = !canEdit({ reportDate: day, editableUntil: report?.editableUntil }, today);
  const description = report
    ? `${stamp(report)}. Modifiable jusqu’au ${shortDay(lastEditableDay(report))}.`
    : `Vous pourrez le modifier jusqu’au ${shortDay(addDays(day, REPORT_EDIT_DAYS))}.`;
  const summaryLeft = SUMMARY_MIN - draft.summary.trim().length;

  return (
    <Sheet open onClose={onClose} busy={saving} title={reportTitle(day, today)} description={description} footer={<>
      <Button type="button" variant="secondary" onClick={onClose} disabled={saving} className="flex-1">Annuler</Button>
      <Button type="submit" form="field-report-form" disabled={Boolean(problem) || unchanged || saving || closedNow} className="flex-[2]">
        {saving ? 'Envoi…' : unchanged ? 'Aucune modification' : report ? 'Enregistrer' : 'Envoyer le rapport'}
      </Button>
    </>}>
      <form id="field-report-form" onSubmit={submit} className="flex flex-col gap-5">
        {restored && (
          <Alert tone="info">
            Brouillon non envoyé repris.{' '}
            <button type="button" onClick={discard} className="font-semibold underline">{report ? 'Revenir à la version envoyée' : 'Effacer le brouillon'}</button>
          </Alert>
        )}

        <div className="flex flex-col gap-1">
          <label htmlFor="report-contacts" className="text-sm font-medium">Personnes contactées</label>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => step(-1)} disabled={count <= 0} aria-label="Une personne de moins" className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-line bg-surface disabled:opacity-40"><Minus size={20} aria-hidden /></button>
            <input id="report-contacts" type="text" inputMode="numeric" pattern="[0-9]*" value={draft.contactsCount} aria-invalid={problem === 'contacts' || undefined}
              onChange={(event) => change({ contactsCount: event.target.value.replace(/\D/g, '').slice(0, 6) })}
              className="min-h-12 w-full min-w-0 rounded-xl border border-line bg-surface px-3 text-center text-lg font-semibold tabular-nums outline-none focus:border-accent-600" />
            <button type="button" onClick={() => step(1)} aria-label="Une personne de plus" className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white"><Plus size={20} aria-hidden /></button>
          </div>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">Zone travaillée</legend>
          {zones.length ? (
            <div className="flex flex-wrap gap-2">
              {['', ...zones].map((name) => (
                <label key={name || 'none'} className={clsx('flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent-600', draft.zone === name ? 'border-brand-700 bg-brand-700 text-white' : 'border-line bg-surface')}>
                  <input type="radio" name="report-zone" value={name} checked={draft.zone === name} onChange={() => change({ zone: name })} className="sr-only" />
                  {name || 'Non précisée'}
                </label>
              ))}
            </div>
          ) : <input aria-label="Zone travaillée" className={controlClass} value={draft.zone} maxLength={100} onChange={(event) => change({ zone: event.target.value })} placeholder="Commune ou quartier" />}
        </fieldset>

        <div className="flex flex-col gap-1">
          <label htmlFor="report-summary" className="text-sm font-medium">Activités du jour</label>
          <textarea id="report-summary" className="min-h-32 rounded-xl border border-line bg-surface p-3 text-base outline-none focus:border-accent-600" value={draft.summary}
            maxLength={TEXT_MAX} onChange={(event) => change({ summary: event.target.value })} aria-describedby="report-summary-hint"
            placeholder="Conducteurs rencontrés, inscriptions accompagnées, suivi effectué…" />
          <p id="report-summary-hint" className="text-xs text-muted">{summaryLeft > 0 ? `Encore ${summaryLeft} caractère${summaryLeft > 1 ? 's' : ''} au minimum.` : `${draft.summary.length} / ${TEXT_MAX}`}</p>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="report-obstacles" className="text-sm font-medium">Difficultés ou besoins <span className="font-normal text-muted">(facultatif)</span></label>
          <textarea id="report-obstacles" className="min-h-24 rounded-xl border border-line bg-surface p-3 text-base outline-none focus:border-accent-600" value={draft.obstacles}
            maxLength={TEXT_MAX} onChange={(event) => change({ obstacles: event.target.value })} />
        </div>

        {report && <p className="text-xs text-muted">Zwanga garde une trace de chaque modification.</p>}
        {closedNow && <Alert tone="warning">Le délai de {REPORT_EDIT_DAYS} jours est dépassé : ce rapport ne peut plus être modifié.</Alert>}
        {failure && <Alert>{failure}</Alert>}
      </form>
    </Sheet>
  );
}

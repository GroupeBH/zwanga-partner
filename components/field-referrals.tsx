'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronRight, ListChecks, MessageSquareText, Search, SlidersHorizontal, UserPlus, X } from 'lucide-react';
import { Chip, EmptyState, Retry } from '@/components/registry-ui';
import { Alert, Avatar, Button } from '@/components/ui';
import { Sheet } from '@/components/sheet';
import { SmsComposer } from '@/components/field-sms';
import { errorCode, useAllFieldReferralsQuery } from '@/lib/api/api';
import { ReferralClaims } from '@/components/field-requests';
import type { FieldReferral } from '@/lib/api/types';
import { formatEarned, formatTokens, longDay, referralName, referralStatus } from '@/lib/field-referrals';
import {
  DEFAULT_VIEW, PERIOD_OPTIONS, ROLE_OPTIONS, SORT_OPTIONS, isPhoneQuery, parseView, referralRole, roleCounts, viewParams, viewReferrals,
  type ReferralView,
} from '@/lib/referral-list';

const PAGE = 30;
const MAX_PER_SMS = 100;
const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`;
const labelOf = <T extends string>(options: readonly (readonly [T, string])[], value: T) => options.find(([option]) => option === value)?.[1] ?? '';

/** Vue et sélection gardées pour la session : retour depuis une fiche sans perdre ses filtres. */
function useSessionState<T>(key: string, initial: T, read: (raw: string) => T, write: (value: T) => string) {
  const [value, setValue] = useState(initial);
  // État (pas une ref) : rien n'est écrit avant que la valeur enregistrée ait été relue et affichée.
  const [loaded, setLoaded] = useState<string | null>(null);
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(key);
      if (raw !== null) setValue(read(raw));
    } catch { /* stockage indisponible (navigation privée) : valeurs par défaut */ }
    setLoaded(key);
    // Lecture unique par clé : read est une fonction stable du module.
  }, [key]);
  useEffect(() => {
    if (loaded !== key) return;
    try { sessionStorage.setItem(key, write(value)); } catch { /* idem */ }
  }, [key, loaded, value, write]);
  return [value, setValue] as const;
}

const readView = (raw: string) => parseView(new URLSearchParams(raw));
const writeView = (view: ReferralView) => viewParams(view, new URLSearchParams()).toString();
const readIds = (raw: string) => new Set<string>(JSON.parse(raw) as string[]);
const writeIds = (ids: Set<string>) => JSON.stringify([...ids]);

/**
 * Filleuls de l'agent connecté, pensés pour le téléphone et la tablette : recherche par prénom,
 * tri par date d'inscription ou rôle, filtres, puis sélection d'un groupe pour lui envoyer un SMS.
 */
export function MyReferrals({ organizationId }: { organizationId: string }) {
  const { data, error, isLoading, isFetching, refetch } = useAllFieldReferralsQuery(organizationId, { pollingInterval: 120_000, skipPollingIfUnfocused: true, refetchOnFocus: true });
  const [view, setView] = useSessionState(`zp:filleuls:vue:${organizationId}`, DEFAULT_VIEW, readView, writeView);
  const [selected, setSelected] = useSessionState(`zp:filleuls:choix:${organizationId}`, new Set<string>(), readIds, writeIds);
  const [selecting, setSelecting] = useState(false);
  const [filters, setFilters] = useState(false);
  const [composer, setComposer] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const deferred = useDeferredValue(view);
  const items = useMemo(() => data?.items ?? [], [data]);
  const visible = useMemo(() => viewReferrals(items, deferred), [items, deferred]);
  const counts = useMemo(() => roleCounts(items, deferred), [items, deferred]);
  const chosen = useMemo(() => items.filter((item) => selected.has(item.userId)), [items, selected]);
  const selectable = visible.filter((item) => referralRole(item) !== 'restricted');
  const allVisibleChosen = selectable.length > 0 && selectable.every((item) => selected.has(item.userId));
  const active = (view.period !== DEFAULT_VIEW.period ? 1 : 0) + (view.sort !== DEFAULT_VIEW.sort ? 1 : 0);
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => { if (selected.size) setSelecting(true); }, [selected.size]);
  useEffect(() => setShown(PAGE), [deferred]);
  // Chargement progressif : la suite s'affiche quand le bas de la liste approche.
  useEffect(() => {
    const target = sentinel.current;
    if (!target || shown >= visible.length) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setShown((count) => count + PAGE); }, { rootMargin: '600px 0px' });
    observer.observe(target);
    return () => observer.disconnect();
  }, [shown, visible.length]);

  const update = (patch: Partial<ReferralView>) => setView((current) => ({ ...current, ...patch }));
  const toggle = (userId: string) => setSelected((current) => {
    const next = new Set(current);
    if (next.has(userId)) next.delete(userId); else next.add(userId);
    return next;
  });
  const selectVisible = () => setSelected((current) => {
    const next = new Set(current);
    if (allVisibleChosen) selectable.forEach((item) => next.delete(item.userId));
    else selectable.forEach((item) => next.add(item.userId));
    return next;
  });
  const stopSelecting = () => { setSelected(new Set()); setSelecting(false); };

  if (errorCode(error) === 'NOT_FOUND') return <Alert tone="info">La liste de vos filleuls arrive avec la prochaine mise à jour du serveur Zwanga.</Alert>;

  const phoneQuery = isPhoneQuery(view.query);
  return (
    <section aria-labelledby="referrals-title" className={clsx('flex flex-col gap-3', chosen.length > 0 && 'pb-24 lg:pb-20')}>
      <ReferralClaims key={organizationId} organizationId={organizationId} />
      <div>
        <h2 id="referrals-title" className="text-lg font-semibold">Filleuls{data ? <span className="ml-1.5 text-base font-normal text-muted tabular-nums">{data.total}</span> : null}</h2>
        <p className="text-sm text-muted">Touchez un filleul pour voir sa fiche, ou sa photo pour le sélectionner et lui envoyer un SMS.</p>
      </div>

      {/* Recherche toujours à portée : collée sous l'en-tête du téléphone pendant le défilement. */}
      <div className="sticky top-[var(--zp-top-bar,0px)] z-10 -mx-4 flex gap-2 bg-canvas/95 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-2 lg:px-2">
        <label className="relative block min-w-0 flex-1">
          <span className="sr-only">Rechercher un filleul par prénom</span>
          <Search size={18} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input type="search" value={view.query} onChange={(event) => update({ query: event.target.value.slice(0, 100) })} enterKeyHint="search" autoComplete="off"
            placeholder="Prénom du filleul" className="min-h-12 w-full rounded-xl border border-line bg-surface pl-10 pr-10 text-base outline-none focus:border-accent-600" />
          {view.query && (
            <button type="button" onClick={() => update({ query: '' })} aria-label="Effacer la recherche" className="absolute right-1 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:bg-canvas">
              <X size={18} aria-hidden />
            </button>
          )}
        </label>
        <button type="button" onClick={() => setFilters(true)} aria-haspopup="dialog" className="relative flex min-h-12 shrink-0 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-sm font-medium">
          <SlidersHorizontal size={18} aria-hidden /><span className="hidden sm:inline">Trier et filtrer</span><span className="sr-only sm:hidden">Trier et filtrer</span>
          {active > 0 && <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-brand-700 text-[11px] font-semibold text-white">{active}</span>}
        </button>
      </div>

      {phoneQuery && <Alert tone="info">La recherche par numéro n’est pas disponible : les numéros de vos filleuls restent privés. Cherchez par prénom.</Alert>}

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0" role="group" aria-label="Filtrer par rôle">
        {ROLE_OPTIONS.filter(([role]) => role !== 'restricted' || counts.restricted > 0).map(([role, label]) => (
          <button key={role} type="button" onClick={() => update({ role })} aria-pressed={view.role === role}
            className={clsx('flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium', view.role === role ? 'border-brand-700 bg-brand-700 text-white' : 'border-line bg-surface text-ink')}>
            {label}{data && <span className={clsx('tabular-nums', view.role === role ? 'text-white/80' : 'text-muted')}>{counts[role]}</span>}
          </button>
        ))}
      </div>

      {active > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Tri et période actifs">
          {view.period !== DEFAULT_VIEW.period && <ActiveFilter label={labelOf(PERIOD_OPTIONS, view.period)} onClear={() => update({ period: DEFAULT_VIEW.period })} />}
          {view.sort !== DEFAULT_VIEW.sort && <ActiveFilter label={`Tri : ${labelOf(SORT_OPTIONS, view.sort)}`} onClear={() => update({ sort: DEFAULT_VIEW.sort })} />}
        </ul>
      )}

      {data && items.length > 0 && (
        <div className="flex min-h-11 items-center justify-between gap-3">
          {selecting ? (
            <button type="button" role="checkbox" aria-checked={allVisibleChosen} onClick={selectVisible} disabled={!selectable.length} className="flex min-h-11 items-center gap-2.5 text-sm font-medium disabled:opacity-50">
              <CheckBox checked={allVisibleChosen} />{allVisibleChosen ? 'Tout désélectionner' : `Tout sélectionner (${selectable.length})`}
            </button>
          ) : (
            <p className="text-sm text-muted" aria-live="polite">{visible.length === items.length ? plural(items.length, 'filleul') : `${visible.length} sur ${items.length} filleuls`}</p>
          )}
          {selecting
            ? <Button variant="ghost" onClick={stopSelecting} className="shrink-0">Annuler</Button>
            : <Button variant="secondary" onClick={() => setSelecting(true)} disabled={!visible.length} className="shrink-0"><ListChecks size={16} aria-hidden />Sélectionner</Button>}
        </div>
      )}

      {isLoading && <p className="text-sm text-muted">Chargement de vos filleuls…</p>}
      {error && !isFetching && <Retry message="Impossible de charger vos filleuls." onRetry={() => refetch()} />}
      {data?.truncated && <Alert tone="warning">Seuls vos {items.length} filleuls les plus récents sont affichés sur cet appareil.</Alert>}

      {data && visible.length === 0 && (
        <EmptyState icon={<UserPlus size={22} />}
          action={items.length > 0 ? <Button variant="secondary" onClick={() => setView({ ...DEFAULT_VIEW })}>Voir tous mes filleuls ({items.length})</Button> : undefined}>
          {!items.length ? 'Vous n’avez pas encore de filleul. Partagez votre code de parrainage : chaque personne inscrite avec ce code apparaîtra ici.'
            : view.query.trim() ? `Aucun filleul ne correspond à « ${view.query.trim()} » avec ces filtres.`
              : 'Aucun filleul avec ces filtres.'}
        </EmptyState>
      )}

      {visible.length > 0 && (
        <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {visible.slice(0, shown).map((referral) => (
            <ReferralCard key={referral.userId} referral={referral} organizationId={organizationId} selecting={selecting}
              selected={selected.has(referral.userId)} onToggle={() => { setSelecting(true); toggle(referral.userId); }} />
          ))}
        </ul>
      )}
      {shown < visible.length && (
        <div ref={sentinel} className="flex justify-center">
          <Button variant="secondary" onClick={() => setShown((count) => count + PAGE)}>Afficher plus ({visible.length - shown} restants)</Button>
        </div>
      )}

      {chosen.length > 0 && (
        <div className="fixed inset-x-0 bottom-[var(--zp-bottom-bar,0px)] z-30 border-t border-line bg-surface/95 shadow-[0_-6px_20px_rgb(31_26_23/0.08)] backdrop-blur lg:left-72"
          style={{ paddingBottom: 'max(0.75rem, calc(env(safe-area-inset-bottom) - var(--zp-bottom-bar, 0px) + 0.75rem))' }}>
          <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 pt-3 sm:px-6 lg:px-10">
            <button type="button" onClick={stopSelecting} aria-label="Vider la sélection" className="flex size-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-canvas"><X size={20} aria-hidden /></button>
            <p className="min-w-0 flex-1 text-sm" aria-live="polite">
              <strong className="tabular-nums">{plural(chosen.length, 'filleul')}</strong>
              <span className="block text-xs text-muted">{chosen.length > MAX_PER_SMS ? `${MAX_PER_SMS} au plus par SMS` : 'sélectionné' + (chosen.length > 1 ? 's' : '')}</span>
            </p>
            <Button onClick={() => setComposer(true)} disabled={chosen.length > MAX_PER_SMS} className="shrink-0"><MessageSquareText size={18} aria-hidden />Envoyer un SMS</Button>
          </div>
        </div>
      )}

      {filters && <FiltersSheet view={view} counts={counts} total={visible.length} onChange={update} onReset={() => setView({ ...DEFAULT_VIEW, query: view.query })} onClose={() => setFilters(false)} />}
      {composer && <SmsComposer organizationId={organizationId} recipients={chosen} onClose={() => setComposer(false)} onSent={() => { setComposer(false); stopSelecting(); }} />}
    </section>
  );
}

function CheckBox({ checked }: { checked: boolean }) {
  return (
    <span aria-hidden className={clsx('flex size-6 shrink-0 items-center justify-center rounded-md border-2', checked ? 'border-brand-700 bg-brand-700 text-white' : 'border-line bg-surface')}>
      {checked && <Check size={16} strokeWidth={3} />}
    </span>
  );
}

function ActiveFilter({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClear} className="flex min-h-9 items-center gap-1.5 rounded-full bg-brand-50 pl-3 pr-2 text-xs font-medium text-brand-800" aria-label={`Retirer : ${label}`}>
        {label}<X size={14} aria-hidden />
      </button>
    </li>
  );
}

function ReferralCard({ referral, organizationId, selecting, selected, onToggle }: { referral: FieldReferral; organizationId: string; selecting: boolean; selected: boolean; onToggle: () => void }) {
  const status = referralStatus(referral);
  const earned = formatEarned(referral.earnings);
  const name = referralName(referral);
  const restricted = referralRole(referral) === 'restricted';
  const body = (
    <>
      <div className="flex items-center gap-3">
        {selecting ? (
          <span aria-hidden className={clsx('flex size-10 shrink-0 items-center justify-center rounded-full border-2', selected ? 'border-brand-700 bg-brand-700 text-white' : 'border-line bg-surface')}>
            {selected && <Check size={20} strokeWidth={3} />}
          </span>
        ) : <Avatar name={name} />}
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{name}</p>
          <p className="text-xs text-muted">Inscrit le {longDay(referral.referredAt)}</p>
        </div>
        {!selecting && <ChevronRight size={18} aria-hidden className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />}
      </div>
      <Chip tone={status.tone}>{status.label}</Chip>
      <dl className="mt-auto grid grid-cols-2 gap-3 border-t border-line pt-3 text-sm">
        <div><dt className="text-xs text-muted">Trajets effectués</dt><dd className="font-semibold tabular-nums">{referral.completedTrips}</dd></div>
        <div><dt className="text-xs text-muted">Vous a rapporté</dt><dd className="font-semibold tabular-nums">{formatTokens(referral.earnings.earnedTokens)}{earned && <span className="block text-xs font-normal text-muted">{earned}</span>}</dd></div>
      </dl>
    </>
  );
  const frame = clsx('group flex h-full w-full flex-col gap-3 rounded-2xl border bg-surface p-4 text-left shadow-[0_1px_2px_rgb(31_26_23/0.04)]',
    selected ? 'border-brand-700 ring-2 ring-brand-700/25' : 'border-line hover:border-brand-200');
  return (
    <li className="relative">
      {selecting ? (
        <button type="button" role="checkbox" aria-checked={selected} aria-label={restricted ? `${name} : compte indisponible, pas de SMS` : name} disabled={restricted} onClick={onToggle}
          className={clsx(frame, 'disabled:cursor-not-allowed disabled:opacity-55')}>{body}</button>
      ) : (
        <>
          <Link href={`/o/${organizationId}/terrain/${referral.userId}`} className={frame}>{body}</Link>
          {/* Photo = case à cocher : un appui commence une sélection sans ouvrir la fiche. */}
          {!restricted && (
            <button type="button" onClick={onToggle} aria-label={`Sélectionner ${name}`} className="absolute left-2.5 top-2.5 size-[3.25rem] rounded-full" />
          )}
        </>
      )}
    </li>
  );
}

function FiltersSheet({ view, counts, total, onChange, onReset, onClose }: {
  view: ReferralView; counts: Record<ReferralView['role'], number>; total: number;
  onChange: (patch: Partial<ReferralView>) => void; onReset: () => void; onClose: () => void;
}) {
  const option = (checked: boolean) => clsx('flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border px-4 text-left text-sm font-medium', checked ? 'border-brand-700 bg-brand-50 text-brand-800' : 'border-line bg-surface');
  return (
    <Sheet open onClose={onClose} title="Trier et filtrer" footer={<>
      <Button variant="secondary" onClick={onReset} className="flex-1">Réinitialiser</Button>
      <Button onClick={onClose} className="flex-[2]">Afficher {plural(total, 'filleul')}</Button>
    </>}>
      <div className="flex flex-col gap-5">
        <fieldset className="flex flex-col gap-2">
          <legend className="pb-2 text-sm font-semibold">Trier par</legend>
          {SORT_OPTIONS.map(([sort, label]) => (
            <button key={sort} type="button" role="radio" aria-checked={view.sort === sort} onClick={() => onChange({ sort })} className={option(view.sort === sort)}>
              {label}{view.sort === sort && <Check size={18} aria-hidden />}
            </button>
          ))}
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className="pb-2 text-sm font-semibold">Date d’inscription</legend>
          <div className="grid grid-cols-2 gap-2">
            {PERIOD_OPTIONS.map(([period, label]) => (
              <button key={period} type="button" role="radio" aria-checked={view.period === period} onClick={() => onChange({ period })} className={option(view.period === period)}>
                {label.replace('Inscrits : ', '').replace('Inscrits ', '')}{view.period === period && <Check size={18} aria-hidden />}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className="pb-2 text-sm font-semibold">Rôle</legend>
          <div className="grid grid-cols-2 gap-2">
            {ROLE_OPTIONS.map(([role, label]) => (
              <button key={role} type="button" role="radio" aria-checked={view.role === role} onClick={() => onChange({ role })} className={option(view.role === role)}>
                <span>{label} <span className="tabular-nums text-muted">{counts[role]}</span></span>{view.role === role && <Check size={18} aria-hidden />}
              </button>
            ))}
          </div>
        </fieldset>
      </div>
    </Sheet>
  );
}

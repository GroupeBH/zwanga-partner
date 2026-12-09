import type { FieldReferral } from './api/types';

/** Rôle lisible d'un filleul, mêmes règles que les compteurs du backend (field/referrals). */
export type ReferralRole = 'drivers' | 'progress' | 'passengers' | 'restricted';
export type ReferralRoleFilter = 'all' | ReferralRole;
export type ReferralSort = 'recent' | 'oldest' | 'role' | 'name' | 'trips' | 'earnings';
export type ReferralPeriod = 'any' | '7' | '30' | '90';

export interface ReferralView {
  readonly query: string;
  readonly role: ReferralRoleFilter;
  readonly period: ReferralPeriod;
  readonly sort: ReferralSort;
}

export const DEFAULT_VIEW: ReferralView = { query: '', role: 'all', period: 'any', sort: 'recent' };

export const ROLE_OPTIONS: readonly [ReferralRoleFilter, string][] = [
  ['all', 'Tous'],
  ['drivers', 'Conducteurs confirmés'],
  ['progress', 'Devenir conducteur'],
  ['passengers', 'Passagers'],
  ['restricted', 'Indisponibles'],
];

export const SORT_OPTIONS: readonly [ReferralSort, string][] = [
  ['recent', 'Inscription : plus récents'],
  ['oldest', 'Inscription : plus anciens'],
  ['role', 'Rôle : conducteurs d’abord'],
  ['name', 'Prénom : A → Z'],
  ['trips', 'Trajets effectués'],
  ['earnings', 'Gains rapportés'],
];

export const PERIOD_OPTIONS: readonly [ReferralPeriod, string][] = [
  ['any', 'Inscrits : toutes dates'],
  ['7', 'Inscrits ces 7 jours'],
  ['30', 'Inscrits ces 30 jours'],
  ['90', 'Inscrits ces 90 jours'],
];

type Classified = Pick<FieldReferral, 'driverStatus' | 'confirmedDriver'>;

export function referralRole(referral: Classified): ReferralRole {
  if (referral.driverStatus === 'restricted') return 'restricted';
  if (referral.confirmedDriver) return 'drivers';
  if (referral.driverStatus === 'not_requested') return 'passengers';
  return 'progress';
}

const ROLE_ORDER: Record<ReferralRole, number> = { drivers: 0, progress: 1, passengers: 2, restricted: 3 };
const DAY = 86_400_000;

export const normalize = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/**
 * Un numéro saisi (3 chiffres ou plus) : les numéros des filleuls ne sont jamais envoyés
 * au portail (§2.2), la recherche ne peut donc porter que sur le nom.
 */
export const isPhoneQuery = (query: string) => /\d{3,}/.test(query.replace(/[\s().+-]/g, ''));

function matches(referral: Pick<FieldReferral, 'firstName' | 'lastNameInitial'>, terms: string[]): boolean {
  if (!terms.length) return true;
  const name = normalize(`${referral.firstName} ${referral.lastNameInitial}`);
  return terms.every((term) => name.includes(term.replace(/\.$/, '')));
}

const byName = new Intl.Collator('fr', { sensitivity: 'base' });
const time = (value: string) => new Date(value).getTime();

function compare(sort: ReferralSort) {
  const recent = (a: FieldReferral, b: FieldReferral) => time(b.referredAt) - time(a.referredAt) || a.userId.localeCompare(b.userId);
  switch (sort) {
    case 'oldest': return (a: FieldReferral, b: FieldReferral) => -recent(a, b);
    case 'role': return (a: FieldReferral, b: FieldReferral) => ROLE_ORDER[referralRole(a)] - ROLE_ORDER[referralRole(b)] || recent(a, b);
    case 'name': return (a: FieldReferral, b: FieldReferral) => byName.compare(`${a.firstName} ${a.lastNameInitial}`, `${b.firstName} ${b.lastNameInitial}`) || recent(a, b);
    case 'trips': return (a: FieldReferral, b: FieldReferral) => b.completedTrips - a.completedTrips || recent(a, b);
    case 'earnings': return (a: FieldReferral, b: FieldReferral) => b.earnings.earnedTokens - a.earnings.earnedTokens || recent(a, b);
    default: return recent;
  }
}

/** Filtre recherche + période (sans le rôle) : base des compteurs des puces de rôle. */
function narrowed(items: readonly FieldReferral[], view: Pick<ReferralView, 'query' | 'period'>, now: number) {
  const terms = normalize(view.query).split(/\s+/).filter((term) => term && !/\d/.test(term));
  const since = view.period === 'any' ? null : now - Number(view.period) * DAY;
  return items.filter((item) => matches(item, terms) && (since === null || time(item.referredAt) >= since));
}

/** Liste affichée : recherche par prénom, période d'inscription, rôle, puis tri. */
export function viewReferrals(items: readonly FieldReferral[], view: ReferralView, now = Date.now()): FieldReferral[] {
  return narrowed(items, view, now)
    .filter((item) => view.role === 'all' || referralRole(item) === view.role)
    .sort(compare(view.sort));
}

export function roleCounts(items: readonly FieldReferral[], view: Pick<ReferralView, 'query' | 'period'>, now = Date.now()): Record<ReferralRoleFilter, number> {
  const counts: Record<ReferralRoleFilter, number> = { all: 0, drivers: 0, progress: 0, passengers: 0, restricted: 0 };
  for (const item of narrowed(items, view, now)) {
    counts.all++;
    counts[referralRole(item)]++;
  }
  return counts;
}

/** Une vue d'URL invalide (ancien lien, saisie à la main) revient aux valeurs par défaut. */
export function parseView(params: URLSearchParams): ReferralView {
  const pick = <T extends string>(value: string | null, options: readonly (readonly [T, string])[], fallback: T): T =>
    options.some(([option]) => option === value) ? (value as T) : fallback;
  return {
    query: (params.get('q') ?? '').slice(0, 100),
    role: pick(params.get('role'), ROLE_OPTIONS, DEFAULT_VIEW.role),
    period: pick(params.get('inscrits'), PERIOD_OPTIONS, DEFAULT_VIEW.period),
    sort: pick(params.get('tri'), SORT_OPTIONS, DEFAULT_VIEW.sort),
  };
}

export function viewParams(view: ReferralView, base: URLSearchParams): URLSearchParams {
  const params = new URLSearchParams(base);
  const set = (key: string, value: string, fallback: string) => (value && value !== fallback ? params.set(key, value) : params.delete(key));
  set('q', view.query.trim(), '');
  set('role', view.role, DEFAULT_VIEW.role);
  set('inscrits', view.period, DEFAULT_VIEW.period);
  set('tri', view.sort, DEFAULT_VIEW.sort);
  return params;
}

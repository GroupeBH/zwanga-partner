'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ChevronRight, Search, UserPlus } from 'lucide-react';
import { Chip, EmptyState, Retry } from '@/components/registry-ui';
import { Alert, Avatar, Button } from '@/components/ui';
import { errorCode, useFieldReferralsQuery } from '@/lib/api/api';
import { ReferralClaims } from '@/components/field-requests';
import type { FieldReferralFilter } from '@/lib/api/types';
import { formatEarned, formatTokens, longDay, referralName, referralStatus } from '@/lib/field-referrals';

const FILTERS: [FieldReferralFilter, string][] = [['drivers', 'Conducteurs confirmés'], ['progress', 'En cours'], ['all', 'Tous']];
const PAGE_SIZE = 20;

/** Filleuls de l'agent connecté : les conducteurs confirmés d'abord, les autres à un geste. */
export function MyReferrals({ organizationId }: { organizationId: string }) {
  const [filter, setFilter] = useState<FieldReferralFilter>('drivers');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => { const timer = setTimeout(() => { setSearch(query.trim()); setPage(1); }, 350); return () => clearTimeout(timer); }, [query]);
  const { data, currentData, error, isFetching, refetch } = useFieldReferralsQuery({ organizationId, page, limit: PAGE_SIZE, filter, search: search || undefined }, { pollingInterval: 60_000, refetchOnFocus: true });
  const counts = data?.counts;

  if (errorCode(error) === 'NOT_FOUND') return <Alert tone="info">La liste de vos filleuls arrive avec la prochaine mise à jour du serveur Zwanga.</Alert>;

  return (
    <section aria-labelledby="referrals-title" className="flex flex-col gap-4">
      <ReferralClaims key={organizationId} organizationId={organizationId} />
      <div>
        <h2 id="referrals-title" className="text-lg font-semibold">Filleuls</h2>
        <p className="text-sm text-muted">Touchez un filleul pour voir sa fiche, ses trajets et vos gains, ou pour lui écrire.</p>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <label className="relative block lg:w-72">
          <span className="sr-only">Rechercher un filleul</span>
          <Search size={18} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} enterKeyHint="search" autoComplete="off" maxLength={100}
            placeholder="Prénom du filleul" className="min-h-12 w-full rounded-xl border border-line bg-surface pl-10 pr-3 text-base outline-none focus:border-accent-600" />
        </label>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0 lg:pb-0" role="group" aria-label="Filtrer les filleuls">
          {FILTERS.map(([value, label]) => (
            <button key={value} type="button" onClick={() => { setFilter(value); setPage(1); }} aria-pressed={filter === value}
              className={clsx('flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium', filter === value ? 'border-brand-700 bg-brand-700 text-white' : 'border-line bg-surface text-ink')}>
              {label}{counts && <span className={clsx('tabular-nums', filter === value ? 'text-white/80' : 'text-muted')}>{counts[value]}</span>}
            </button>
          ))}
        </div>
      </div>

      {!currentData && isFetching && <p className="text-sm text-muted">Chargement…</p>}
      {error && !isFetching && <Retry message="Impossible de charger vos filleuls." onRetry={() => refetch()} />}

      {currentData && currentData.items.length === 0 && (
        <EmptyState icon={<UserPlus size={22} />}
          action={!search && filter !== 'all' && currentData.counts.all > 0 ? <Button variant="secondary" onClick={() => { setFilter('all'); setPage(1); }}>Voir tous mes filleuls ({currentData.counts.all})</Button> : undefined}>
          {search ? `Aucun filleul ne correspond à « ${search} ».`
            : !currentData.counts.all ? 'Vous n’avez pas encore de filleul. Partagez votre code de parrainage depuis l’application Zwanga : chaque personne inscrite avec ce code apparaîtra ici.'
              : filter === 'drivers' ? 'Aucun de vos filleuls n’est encore conducteur confirmé.' : 'Aucun filleul dans ce filtre.'}
        </EmptyState>
      )}

      {currentData && currentData.items.length > 0 && (
        <ul className="grid gap-3 xl:grid-cols-2">
          {currentData.items.map((referral) => {
            const status = referralStatus(referral);
            const earned = formatEarned(referral.earnings);
            return (
              <li key={referral.userId}>
                <Link href={`/o/${organizationId}/terrain/${referral.userId}`} className="group flex h-full flex-col gap-3 rounded-2xl border border-line bg-surface p-4 shadow-[0_1px_2px_rgb(31_26_23/0.04)] hover:border-brand-200">
                  <div className="flex items-center gap-3">
                    <Avatar name={referralName(referral)} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{referralName(referral)}</p>
                      <p className="text-xs text-muted">Filleul depuis le {longDay(referral.referredAt)}</p>
                    </div>
                    <ChevronRight size={18} aria-hidden className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
                  </div>
                  <Chip tone={status.tone}>{status.label}</Chip>
                  <dl className="mt-auto grid grid-cols-2 gap-3 border-t border-line pt-3 text-sm">
                    <div><dt className="text-xs text-muted">Trajets effectués</dt><dd className="font-semibold tabular-nums">{referral.completedTrips}</dd></div>
                    <div><dt className="text-xs text-muted">Vous a rapporté</dt><dd className="font-semibold tabular-nums">{formatTokens(referral.earnings.earnedTokens)}{earned && <span className="block text-xs font-normal text-muted">{earned}</span>}</dd></div>
                  </dl>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {currentData && (page > 1 || currentData.total > PAGE_SIZE) && (
        <div className="flex flex-wrap items-center gap-3" role="group" aria-label="Pagination des filleuls">
          <Button variant="secondary" disabled={isFetching || page === 1} onClick={() => setPage(page - 1)}>Précédent</Button>
          <span className="text-sm text-muted">Page {page} · {currentData.total} filleul{currentData.total > 1 ? 's' : ''}</span>
          <Button variant="secondary" disabled={isFetching || page * PAGE_SIZE >= currentData.total} onClick={() => setPage(page + 1)}>Suivant</Button>
        </div>
      )}
    </section>
  );
}

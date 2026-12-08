'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CircleAlert, Phone, Search, X } from 'lucide-react';
import { Alert, Button, buttonClass } from '@/components/ui';
import { useFieldOverviewQuery, useFieldLeadsQuery } from '@/lib/api/api';
import type { Capabilities, FieldLead, FieldLeadStatus } from '@/lib/api/types';
import { BarList, ChartCard } from '@/components/charts';
import { MyReferrals } from '@/components/field-referrals';
import { MyContacts, MyPerformance } from '@/components/field-stats';
import { LEAD_STATUS_LABEL, statusBreakdown } from '@/lib/field-stats';
import { FieldPageHeader } from '@/components/field-activity';
import { CardPrompt } from '@/components/field-card';

/** Recherche tolérante : sans accents ni casse ; téléphone avec ou sans espaces, au format local (0…) ou international. */
export function matchesLead(lead: Pick<FieldLead, 'firstName' | 'lastName' | 'phone' | 'city'>, query: string): boolean {
  const normalize = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const haystack = normalize(`${lead.firstName} ${lead.lastName} ${lead.city}`);
  const digits = lead.phone.replace(/\D/g, '');
  return terms.every((term) => {
    if (haystack.includes(term)) return true;
    const wanted = term.replace(/\D/g, '');
    // Format local congolais : « 0812… » correspond à « +243812… ».
    return wanted.length > 0 && (digits.includes(wanted) || (wanted.startsWith('0') && digits.includes(wanted.slice(1))));
  });
}

function statusTone(status: FieldLeadStatus) {
  if (status === 'FIRST_TRIP') return 'bg-lime-100 text-lime-900';
  if (status === 'KYC_REJECTED') return 'bg-red-50 text-danger';
  if (status === 'READY_TO_DRIVE' || status === 'KYC_APPROVED') return 'bg-accent-50 text-accent-800';
  return 'bg-brand-50 text-brand-800';
}

/** Espace terrain : les filleuls de l'agent. Un agent n'ajoute plus de conducteur à la main. */
export function FieldWorkspace({ organizationId, capabilities }: { organizationId: string; capabilities: Capabilities }) {
  const { data } = useFieldOverviewQuery(organizationId, { pollingInterval: 60_000, refetchOnFocus: true });
  return (
    <main className="flex flex-col gap-6 lg:gap-8">
      <FieldPageHeader title="Mes filleuls" description="Vos filleuls conducteurs confirmés, leurs trajets et ce que chacun vous rapporte." />
      <CardPrompt organizationId={organizationId} />
      <MyPerformance organizationId={organizationId} target={data?.target} />
      <MyReferrals organizationId={organizationId} />
      <MyContacts organizationId={organizationId} />
      {capabilities.permissions.includes('recruits.read_team') && <TeamLeads organizationId={organizationId} />}
    </main>
  );
}

/** Superviseurs : dossiers déjà ouverts par l'équipe, en lecture seule. */
function TeamLeads({ organizationId }: { organizationId: string }) {
  const { data, error, isLoading, refetch } = useFieldOverviewQuery(organizationId);
  const [filter, setFilter] = useState<'all' | 'progress' | 'done'>('all');
  const [status, setStatus] = useState<FieldLeadStatus | null>(null);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const pageKey = `${organizationId}:${debouncedQuery}:${filter}:${status}`;
  const [paging, setPaging] = useState({ key: pageKey, page: 1 });
  const page = paging.key === pageKey ? paging.page : 1;
  const { currentData: leadPage, isFetching: loadingLeads, error: leadsError, refetch: reloadLeads } = useFieldLeadsQuery({ organizationId, page, search: debouncedQuery || undefined, filter, status: status ?? undefined }, { refetchOnFocus: true });
  useEffect(() => { const timer = setTimeout(() => setDebouncedQuery(query), 350); return () => clearTimeout(timer); }, [query]);
  const visible = leadPage?.items ?? [];
  const total = data?.summary?.total ?? 0;
  const counts = data?.summary?.counts ?? { all: 0, progress: 0, done: 0 };

  if (data && !total) return null;

  function selectStatus(key: string) {
    setStatus((current) => (current === key ? null : (key as FieldLeadStatus)));
    setFilter('all');
  }

  return (
    <section aria-labelledby="leads-title" className="flex flex-col gap-4">
      <div>
        <h2 id="leads-title" className="text-lg font-semibold">Dossiers de l’équipe</h2>
        <p className="text-sm text-muted">{total} conducteur{total > 1 ? 's' : ''} démarché{total > 1 ? 's' : ''} par l’équipe avant le suivi par filleuls</p>
      </div>
      {total > 0 && (
        <ChartCard title="Où en sont les conducteurs ?" subtitle="Statut actuel de chaque dossier · touchez une ligne pour filtrer la liste">
          <BarList label="Conducteurs par statut" labelWidth="sm:w-64" selected={status} onSelect={selectStatus}
            bars={(data?.summary?.byStatus ?? statusBreakdown([])).map((row) => ({ key: row.status, label: LEAD_STATUS_LABEL[row.status], value: row.count }))} />
        </ChartCard>
      )}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <label className="relative block lg:w-80">
          <span className="sr-only">Rechercher un conducteur</span>
          <Search size={18} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} enterKeyHint="search" autoComplete="off"
            placeholder="Nom, téléphone ou ville" className="min-h-12 w-full rounded-xl border border-line bg-surface pl-10 pr-3 text-base outline-none focus:border-accent-600" />
        </label>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0 lg:pb-0" role="group" aria-label="Filtrer les conducteurs">
          {([['all', 'Tous'], ['progress', 'En cours'], ['done', 'Terminés']] as const).map(([value, label]) => {
            const active = !status && filter === value;
            return (
              <button key={value} type="button" onClick={() => { setFilter(value); setStatus(null); }} aria-pressed={active}
                className={clsx('flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium', active ? 'border-brand-700 bg-brand-700 text-white' : 'border-line bg-surface text-ink')}>
                {label}<span className={clsx('tabular-nums', active ? 'text-white/80' : 'text-muted')}>{counts[value]}</span>
              </button>
            );
          })}
          {status && (
            <button type="button" onClick={() => setStatus(null)} className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-4 text-sm font-medium text-brand-800">
              {LEAD_STATUS_LABEL[status]}<X size={15} aria-hidden /><span className="sr-only">(retirer le filtre)</span>
            </button>
          )}
        </div>
      </div>

      {(isLoading || loadingLeads) && <p className="text-sm text-muted">Chargement…</p>}
      {leadsError && <div className="flex flex-wrap items-center gap-3"><Alert>Liste indisponible.</Alert><Button variant="secondary" onClick={() => reloadLeads()}>Réessayer</Button></div>}
      {error && <div className="flex flex-wrap items-center gap-3"><Alert>Impossible de charger les conducteurs.</Alert><Button variant="secondary" onClick={() => refetch()}>Réessayer</Button></div>}
      {leadPage && !loadingLeads && visible.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line px-4 py-10 text-center">
          <p className="text-sm text-muted">{query ? `Aucun conducteur ne correspond à « ${query} ».` : 'Aucun conducteur dans ce filtre.'}</p>
        </div>
      )}
      {data && visible.length > 0 && (
        <ul className="grid gap-3 xl:grid-cols-2">
          {visible.map((lead) => (
            <li key={lead.id} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 shadow-[0_1px_2px_rgb(31_26_23/0.04)]">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{lead.firstName} {lead.lastName}</p>
                  <p className="text-sm text-muted">{lead.phone}</p>
                  <p className="text-xs text-muted">{lead.city} · démarché le {new Date(lead.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</p>
                </div>
                <span className={clsx('shrink-0 rounded-full px-2.5 py-1 text-xs font-medium', statusTone(lead.status))}>{LEAD_STATUS_LABEL[lead.status]}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <a href={`tel:${lead.phone}`} className={buttonClass('secondary', 'min-h-11 px-3')} aria-label={`Appeler ${lead.firstName} ${lead.lastName} au ${lead.phone}`}>
                  <Phone size={16} aria-hidden />Appeler
                </a>
                <Link href={`/o/${organizationId}/assistance?conducteur=${encodeURIComponent(lead.id)}`} className={buttonClass('ghost', 'min-h-11 px-3')}>
                  <CircleAlert size={16} aria-hidden />Signaler
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
      {(page > 1 || (leadPage?.total ?? 0) > 25) && <div className="flex flex-wrap items-center gap-3" aria-label="Pagination des conducteurs">
        <Button variant="secondary" disabled={loadingLeads || page === 1} onClick={() => setPaging({ key: pageKey, page: page - 1 })}>Précédent</Button>
        <span className="text-sm text-muted">Page {page} · {leadPage?.total ?? '…'} résultat(s)</span>
        <Button variant="secondary" disabled={loadingLeads || !leadPage || page * 25 >= leadPage.total} onClick={() => setPaging({ key: pageKey, page: page + 1 })}>Suivant</Button>
      </div>}
    </section>
  );
}

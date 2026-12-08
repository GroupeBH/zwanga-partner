'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight, Gift, RefreshCw, Trophy } from 'lucide-react';
import { useFieldPerformanceQuery } from '@/lib/api/api';
import type { FieldPerformance } from '@/lib/api/types';
import { formatTokens } from '@/lib/field-referrals';
import { ChartCard, ColumnChart, formatCount } from '@/components/charts';
import { Alert, Button, Card, Spinner, TextField } from '@/components/ui';

export function performanceMonthLabel(period: string) {
  return new Date(`${period}-15T12:00:00Z`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export function FieldPerformanceDashboard({ organizationId }: { organizationId: string }) {
  const [period, setPeriod] = useState<string>();
  const [page, setPage] = useState(1);
  const { currentData: data, isFetching, isError, refetch } = useFieldPerformanceQuery({ organizationId, period, page }, {
    pollingInterval: 60_000, skipPollingIfUnfocused: true, refetchOnFocus: true, refetchOnMountOrArgChange: true,
  });
  const chooseMonth = (month: string) => { setPeriod(month || undefined); setPage(1); };
  return (
    <section aria-label="Mes gains et performances" className="flex min-w-0 flex-col gap-5" aria-busy={isFetching}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="text-xl font-semibold">Mes gains et performances</h2><p className="mt-1 text-sm text-muted">Votre recrutement, mois après mois.</p></div>
        <div className="flex flex-wrap items-end gap-2">
          <TextField label="Mois consulté" type="month" min={data?.earliestPeriod ?? '2000-01'} max={data?.currentPeriod} value={period ?? data?.period ?? ''} onChange={event => chooseMonth(event.target.value)} />
          <Button variant="secondary" onClick={() => refetch()} disabled={isFetching} aria-label="Actualiser les performances"><RefreshCw size={17} /></Button>
          {period && <Button variant="ghost" onClick={() => chooseMonth('')}>Mois en cours</Button>}
        </div>
      </div>
      {isError && <Alert>Impossible d’actualiser vos performances. {data ? 'Les derniers chiffres reçus restent affichés.' : 'Réessayez avec le bouton Actualiser.'}</Alert>}
      {!data && isFetching && <Spinner label="Chargement de vos performances…" />}
      {data && <FieldPerformanceView data={data} onMonth={chooseMonth} onPage={setPage} busy={isFetching} />}
    </section>
  );
}

export function FieldPerformanceView({ data, onMonth, onPage, busy = false }: { data: FieldPerformance; onMonth: (month: string) => void; onPage: (page: number) => void; busy?: boolean }) {
  const { earnings, ranking, stats } = data;
  const current = data.period === data.currentPeriod;
  const rank = ranking.me?.rank;
  return <>
    <Card className="overflow-hidden sm:p-7">
      <div className="grid gap-7 md:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="text-sm font-medium text-muted">Gains du recrutement · {performanceMonthLabel(data.period)}{current ? ' à ce jour' : ''}</p>
          <p className="mt-2 text-4xl font-semibold tracking-tight text-brand-700 sm:text-5xl">{formatTokens(earnings.earnedTokens)}</p>
          {earnings.amounts.length > 0 && <p className="mt-2 text-sm text-muted">Commissions : {earnings.amounts.map(amount => `${amount.amount.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} ${amount.currency}`).join(' · ')}</p>}
          <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3 text-sm">
            <div><dt className="text-muted">Validés</dt><dd className="mt-1 font-semibold">{formatTokens(earnings.releasedTokens)}</dd></div>
            <div><dt className="text-muted">En attente</dt><dd className="mt-1 font-semibold">{formatTokens(earnings.pendingTokens)}</dd></div>
          </dl>
          <p className="mt-4 max-w-md text-xs leading-relaxed text-muted">Commissions enregistrées sur l’activité de vos filleuls conducteurs pendant ce mois, y compris celles en attente. Vos retraits ne diminuent pas ce cumul.</p>
          {earnings.reversedTokens > 0 && <p className="mt-2 text-xs text-muted">{formatTokens(earnings.reversedTokens)} annulés, exclus des gains.</p>}
        </div>
        <div className="border-t border-line pt-6 md:border-l md:border-t-0 md:pl-7 md:pt-0">
          <p className="flex items-center gap-2 text-sm font-medium"><Trophy size={18} className="text-brand-700" />Mon classement global</p>
          <p className="mt-3 text-4xl font-semibold">{rank ? <>{rank}<span className="ml-1 align-top text-lg">{rank === 1 ? 'er' : 'e'}</span><span className="ml-2 text-base font-normal text-muted">sur {formatCount(ranking.total)} agents</span></> : 'Non classé'}</p>
          <p className="mt-3 text-sm text-muted">{rank === 1 ? current ? 'Vous êtes en tête ce mois-ci !' : 'Vous êtes premier du classement de ce mois.' : rank ? `${formatCount(stats.registeredDrivers)} conducteur(s) inscrit(s) ce mois-ci.` : 'Le classement commence dès votre premier conducteur inscrit.'}</p>
          <p className="mt-2 text-xs text-muted">Toutes les équipes terrain, agents et superviseurs confondus.</p>
        </div>
      </div>
      <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-line pt-5 lg:grid-cols-4">
        {[['Conducteurs inscrits', stats.registeredDrivers], ['Dont conducteurs avec trajet', stats.driversWithTrips], ['Trajets des filleuls', stats.completedTrips], ['Contacts déclarés dans l’équipe', stats.contacts]].map(([label, value]) => <div key={label}><dt className="text-xs text-muted">{label}</dt><dd className="mt-1 text-2xl font-semibold">{formatCount(Number(value))}</dd></div>)}
      </dl>
      <div className="mt-6 flex items-start gap-3 rounded-xl bg-brand-50 p-4">
        <Gift size={22} className="mt-0.5 shrink-0 text-brand-700" aria-hidden />
        <div className="min-w-0 text-sm">
          <h3 className="font-semibold">{data.bonus ? `Votre bonus surprise : ${formatTokens(data.bonus.tokens)}` : 'Un bonus surprise pour le meilleur agent du mois'}</h3>
          <p className="mt-1 text-muted">{data.bonus ? `${data.bonus.note} Crédité dans vos gains disponibles.` : data.monthlyWinner ? `Bonus attribué à ${data.monthlyWinner.name}, avec ${data.monthlyWinner.registered} conducteurs inscrits.` : current ? 'Le gagnant sera désigné à la clôture du mois. L’admin choisira le montant de son bonus.' : 'L’admin peut désormais attribuer le bonus au meilleur agent de ce mois.'}</p>
        </div>
      </div>
      <p className="mt-4 text-xs text-muted">Mis à jour le {new Date(data.generatedAt).toLocaleString('fr-FR', { timeZone: data.timezone, dateStyle: 'short', timeStyle: 'short' })} · heure de Kinshasa</p>
    </Card>

    <ChartCard title="Historique de mes gains" subtitle="Commissions par mois · les bonus figurent séparément dans le détail">
      <ColumnChart unit="PTS" tableHead={['Mois', 'Gains']} height={130} labelEvery={2} columns={data.history.map(month => ({ key: month.period, label: month.period.slice(5), detail: performanceMonthLabel(month.period), value: month.earnedTokens }))} />
      <details className="mt-4 border-t border-line pt-4">
        <summary className="cursor-pointer text-sm font-medium text-brand-700">Voir les montants par mois</summary>
        <div className="mt-3 overflow-x-auto"><table className="w-full text-left text-sm"><caption className="sr-only">Historique des commissions et bonus</caption><thead className="text-xs text-muted"><tr><th scope="col" className="py-2">Mois</th><th scope="col" className="px-3 text-right">Commissions</th><th scope="col" className="px-3 text-right">En attente</th><th scope="col" className="pl-3 text-right">Bonus</th></tr></thead>
          <tbody>{[...data.history].reverse().map(month => <tr key={month.period} className="border-t border-line"><th scope="row" className="py-3 font-normal"><button className="text-left text-brand-700 underline underline-offset-4" onClick={() => onMonth(month.period)}>{performanceMonthLabel(month.period)}</button></th><td className="whitespace-nowrap px-3 text-right">{formatTokens(month.earnedTokens)}</td><td className="whitespace-nowrap px-3 text-right">{formatTokens(month.pendingTokens)}</td><td className="whitespace-nowrap pl-3 text-right">{formatTokens(month.bonusTokens)}</td></tr>)}</tbody></table></div>
        <p className="mt-3 text-xs text-muted">Pour remonter plus loin, choisissez un mois en haut de la page.</p>
      </details>
    </ChartCard>

    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-semibold">Classement des agents</h3><p className="mt-1 text-sm text-muted">{performanceMonthLabel(data.period)} · {formatCount(ranking.total)} agents</p></div>{current && <span className="rounded-full bg-canvas px-3 py-1 text-xs text-muted">Classement en cours</span>}</div>
      <div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><caption className="sr-only">Classement global par conducteurs inscrits</caption><thead className="text-xs text-muted"><tr><th scope="col" className="py-3 pr-3">Rang</th><th scope="col">Agent</th><th scope="col" className="pl-3 text-right">Inscrits</th><th scope="col" className="pl-3 text-right">Avec trajet</th></tr></thead>
        <tbody>{ranking.items.map((row, index) => <tr key={`${ranking.page}-${index}`} className={`border-t border-line ${row.isMe ? 'bg-brand-50' : ''}`} aria-current={row.isMe ? 'true' : undefined}><td className="py-3 pr-3 font-semibold">{row.rank ?? '—'}</td><th scope="row" className="py-3 font-normal"><span className={row.isMe ? 'font-semibold' : ''}>{row.name}{row.isMe && ' · Vous'}</span><span className="mt-0.5 block text-xs text-muted">{row.team}</span></th><td className="pl-3 text-right font-semibold">{formatCount(row.registered)}</td><td className="pl-3 text-right">{formatCount(row.activeDrivers)}</td></tr>)}</tbody></table></div>
      {ranking.items.length === 0 && <p className="py-6 text-sm text-muted">Aucun agent à afficher pour cette page.</p>}
      <div className="mt-4 flex items-center justify-between gap-2"><Button variant="secondary" disabled={busy || ranking.page <= 1} onClick={() => onPage(ranking.page - 1)}><ChevronLeft size={16} />Précédent</Button><span className="text-xs text-muted">Page {ranking.page}</span><Button variant="secondary" disabled={busy || !ranking.hasMore} onClick={() => onPage(ranking.page + 1)}>Suivant<ChevronRight size={16} /></Button></div>
      <p className="mt-4 text-xs leading-relaxed text-muted">Classement selon les conducteurs inscrits pendant le mois et rattachés à chaque agent. À égalité : nombre de ces conducteurs ayant effectué un trajet, puis date à laquelle le score a été atteint. Seuls les comptes et équipes actifs sont classés. Le gagnant d’un bonus déjà attribué reste enregistré.</p>
    </Card>
  </>;
}

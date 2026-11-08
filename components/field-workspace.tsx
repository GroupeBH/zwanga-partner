'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Alert, Button, TextField, buttonClass } from '@/components/ui';
import { useT } from '@/components/providers';
import { errorCode, useCreateFieldLeadMutation, useFieldOverviewQuery } from '@/lib/api/api';
import type { Capabilities, FieldLeadStatus } from '@/lib/api/types';

const STATUS: Record<FieldLeadStatus, string> = {
  CONTACTED: 'Contacté',
  REGISTERED: 'Inscrit',
  ONBOARDING: 'Inscription conducteur commencée',
  KYC_PENDING: 'Identité en vérification',
  KYC_REJECTED: 'Identité refusée',
  KYC_APPROVED: 'Identité vérifiée',
  READY_TO_DRIVE: 'Prêt à conduire',
  FIRST_TRIP: 'Premier trajet effectué',
};

export function FieldWorkspace({ organizationId, capabilities }: { organizationId: string; capabilities: Capabilities }) {
  const { t } = useT();
  const { data, error, isLoading, refetch } = useFieldOverviewQuery(organizationId);
  const [create, { isLoading: saving, error: saveError }] = useCreateFieldLeadMutation();
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState<'all' | 'progress' | 'done'>('all');
  const canCreate = capabilities.permissions.includes('leads.create');
  const leads = data?.leads ?? [];
  const visible = leads.filter((lead) => filter === 'all' || (filter === 'done' ? lead.status === 'FIRST_TRIP' : lead.status !== 'FIRST_TRIP'));
  const target = data?.target;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const result = await create({
      organizationId,
      firstName: String(fields.get('firstName') ?? '').trim(),
      lastName: String(fields.get('lastName') ?? '').trim(),
      phone: String(fields.get('phone') ?? '').trim(),
      city: String(fields.get('city') ?? '').trim(),
    });
    if ('data' in result) {
      form.reset();
      setShowForm(false);
    }
  }

  return (
    <main className="flex flex-col gap-7">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-700">Terrain</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Conducteurs démarchés</h1>
          <p className="mt-1 text-sm text-muted">Suivez les inscriptions et l’avancement jusqu’au premier trajet.</p>
        </div>
        {canCreate && <Button onClick={() => setShowForm((value) => !value)}>{showForm ? 'Fermer' : 'Ajouter un conducteur'}</Button>}
      </header>

      {showForm && canCreate && (
        <section className="rounded-xl border border-line bg-surface p-5">
          <h2 className="text-lg font-semibold">Nouveau conducteur démarché</h2>
          <p className="mt-1 text-sm text-muted">Le conducteur reste rattaché à votre compte terrain.</p>
          {saveError && <Alert>{errorCode(saveError) === 'CONFLICT' ? 'Ce conducteur figure déjà dans cet espace.' : t('errors.generic')}</Alert>}
          <form onSubmit={submit} className="mt-5 grid gap-4 sm:grid-cols-2">
            <TextField label="Prénom" name="firstName" minLength={2} maxLength={80} required />
            <TextField label="Nom" name="lastName" minLength={2} maxLength={80} required />
            <TextField label="Téléphone" hint="0812345678 ou +243812345678" name="phone" type="tel" inputMode="tel" pattern="\+?[0-9]{9,15}" required />
            <TextField label="Ville" name="city" minLength={2} maxLength={100} required />
            <div className="sm:col-span-2"><Button type="submit" disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer'}</Button></div>
          </form>
        </section>
      )}

      <section aria-label="Objectif du mois" className="grid gap-5 border-b border-line pb-6 sm:grid-cols-[1fr_auto] sm:items-end">
        <div>
          <p className="text-sm text-muted">Objectif du mois {target?.period ?? ''}</p>
          <p className="mt-1 text-4xl font-semibold tabular-nums">{target ? `${target.achieved} / ${target.goal}` : 'À définir'}</p>
          <p className="mt-1 text-sm text-muted">Conducteurs ayant effectué leur premier trajet</p>
        </div>
        {target && <div className="h-2 w-full overflow-hidden rounded-full bg-line sm:w-48" role="progressbar" aria-label="Progression de l’objectif" aria-valuenow={target.achieved} aria-valuemin={0} aria-valuemax={target.goal}><div className="h-full rounded-full bg-brand-700" style={{ width: `${Math.min(100, target.goal ? target.achieved / target.goal * 100 : 0)}%` }} /></div>}
      </section>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-lg font-semibold">Suivi des conducteurs</h2><p className="text-sm text-muted">{capabilities.permissions.includes('recruits.read_team') ? 'Dossiers de l’équipe' : 'Vos dossiers'} · {leads.length} conducteur{leads.length > 1 ? 's' : ''}</p></div>
          <div className="flex gap-1 rounded-lg bg-surface p-1 text-sm" role="group" aria-label="Filtrer les conducteurs">
            {([['all', 'Tous'], ['progress', 'En cours'], ['done', 'Terminés']] as const).map(([value, label]) => <button key={value} type="button" onClick={() => setFilter(value)} aria-pressed={filter === value} className={`rounded-md px-3 py-1.5 ${filter === value ? 'bg-brand-700 font-medium text-white' : 'text-muted hover:bg-brand-50'}`}>{label}</button>)}
          </div>
        </div>
        {isLoading && <p className="mt-5 text-sm text-muted">Chargement…</p>}
        {error && <div className="mt-5 flex items-center gap-3"><Alert>Impossible de charger les conducteurs.</Alert><Button variant="secondary" onClick={() => refetch()}>Réessayer</Button></div>}
        {data && visible.length === 0 && <p className="mt-5 border-t border-line py-8 text-sm text-muted">{leads.length ? 'Aucun conducteur dans ce filtre.' : 'Aucun conducteur démarché pour le moment.'}</p>}
        {data && visible.length > 0 && <ul className="mt-4 divide-y divide-line border-y border-line">{visible.map((lead) => <li key={lead.id} className="grid gap-2 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center">
          <div className="min-w-0"><p className="font-medium">{lead.firstName} {lead.lastName}</p><p className="text-sm text-muted">{lead.city} · {lead.phone}</p></div>
          <p className="text-sm font-medium text-brand-800">{STATUS[lead.status]}</p>
          <Link href={`/o/${organizationId}/assistance`} className={buttonClass('ghost', 'justify-self-start px-2')}>Signaler un problème</Link>
        </li>)}</ul>}
      </section>
    </main>
  );
}

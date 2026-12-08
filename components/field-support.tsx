'use client';

import clsx from 'clsx';
import { useEffect, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { Alert, Button, PageHeader, TextField, controlClass } from '@/components/ui';
import { Sheet } from '@/components/sheet';
import { errorCode, useCreateFieldTicketMutation, useFieldLeadsQuery, useFieldReferralQuery, useFieldReferralsQuery, useFieldTicketsQuery } from '@/lib/api/api';
import type { Capabilities, FieldTicket } from '@/lib/api/types';
import { referralName } from '@/lib/field-referrals';

const STATUS: Record<FieldTicket['status'], string> = { OPEN: 'Ouvert', IN_PROGRESS: 'En cours', WAITING_USER: 'Réponse attendue', RESOLVED: 'Résolu', CLOSED: 'Fermé' };
const CATEGORIES: [FieldTicket['category'], string][] = [['DRIVER', 'Conducteur'], ['TECHNICAL', 'Technique'], ['SAFETY', 'Sécurité'], ['OTHER', 'Autre']];

export function FieldSupport({ organizationId, capabilities }: { organizationId: string; capabilities: Capabilities }) {
  const [showForm, setShowForm] = useState(false);
  const [category, setCategory] = useState<FieldTicket['category']>('OTHER');
  const [leadId, setLeadId] = useState('');
  const [referralId, setReferralId] = useState('');
  const [leadSearch, setLeadSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [leadPaging, setLeadPaging] = useState({ search: '', page: 1 });
  const leadPage = leadPaging.search === debouncedSearch ? leadPaging.page : 1;
  useEffect(() => { const timer = setTimeout(() => setDebouncedSearch(leadSearch), 350); return () => clearTimeout(timer); }, [leadSearch]);
  const [sent, setSent] = useState(false);
  const [create, { isLoading: saving, error: saveError, reset }] = useCreateFieldTicketMutation();
  const { data, error, isLoading, refetch } = useFieldTicketsQuery(organizationId);
  // Les dossiers démarchés ne restent visibles que pour les superviseurs ; un agent signale un de ses filleuls.
  const canReadLeads = capabilities.permissions.includes('recruits.read_team');
  const canReadReferrals = capabilities.permissions.includes('recruits.read_own');
  const { data: referralPage } = useFieldReferralsQuery({ organizationId, page: 1, limit: 100, filter: 'all' }, { skip: !canReadReferrals || !showForm });
  const { currentData: chosen } = useFieldReferralQuery({ organizationId, userId: referralId }, { skip: !canReadReferrals || !showForm || !referralId });
  const referrals = [...new Map([...(chosen ? [chosen] : []), ...(referralPage?.items ?? [])].map((referral) => [referral.userId, referral])).values()];
  const { currentData: field, isFetching: loadingLeads, error: leadError, refetch: reloadLeads } = useFieldLeadsQuery({ organizationId, page: leadPage, search: debouncedSearch || undefined }, { skip: !canReadLeads || !showForm });
  const { currentData: selected } = useFieldLeadsQuery({ organizationId, id: leadId }, { skip: !canReadLeads || !showForm || !leadId });
  const canCreate = capabilities.permissions.includes('support.tickets') && capabilities.organizationStatus === 'ACTIVE';
  const leads = [...new Map([...(selected?.items ?? []), ...(field?.items ?? [])].map(lead => [lead.id, lead])).values()];

  // « Signaler » depuis une fiche : le formulaire s'ouvre avec ce filleul ou ce conducteur.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromLead = params.get('conducteur');
    const fromReferral = params.get('filleul');
    if ((!fromLead && !fromReferral) || !canCreate) return;
    setLeadId(fromLead ?? '');
    setReferralId(fromReferral ?? '');
    setCategory('DRIVER');
    setShowForm(true);
    window.history.replaceState(null, '', window.location.pathname);
  }, [canCreate]);

  function open() {
    reset();
    setSent(false);
    setShowForm(true);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const message = String(fields.get('message') ?? '').trim();
    const referral = referrals.find((item) => item.userId === referralId);
    const result = await create({
      organizationId,
      subject: String(fields.get('subject') ?? '').trim(),
      // Le ticket n'a pas de champ « filleul » : son identifiant suit le message pour l'équipe Zwanga.
      message: referralId ? `${message}\n\nFilleul concerné : ${referral ? referralName(referral) : 'compte Zwanga'} (identifiant ${referralId})` : message,
      category,
      ...(leadId ? { leadId } : {}),
    });
    if ('data' in result) {
      form.reset();
      setLeadId('');
      setReferralId('');
      setCategory('OTHER');
      setShowForm(false);
      setSent(true);
    }
  }

  return <main className="flex flex-col gap-6">
    <PageHeader eyebrow="Aide" title="Assistance" description="Signalez un problème et suivez sa prise en charge."
      action={canCreate && <Button onClick={open}><Plus size={18} aria-hidden />Signaler un problème</Button>} />

    {sent && <p role="status" className="rounded-xl bg-lime-100 px-4 py-3 text-sm font-medium text-lime-900">Signalement envoyé. L’équipe Zwanga vous répondra ici.</p>}

    <Sheet open={showForm} onClose={() => setShowForm(false)} busy={saving} title="Nouveau signalement" description="Décrivez le problème : l’équipe Zwanga le prendra en charge.">
      <form onSubmit={submit} className="flex flex-col gap-4">
        {saveError && <Alert>{errorCode(saveError) === 'VALIDATION_FAILED' ? 'Vérifiez le sujet (5 caractères min.) et la description (10 min.).' : 'Impossible de créer ce ticket. Vérifiez votre connexion.'}</Alert>}
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">Catégorie</legend>
          <div className="grid grid-cols-2 gap-2">
            {CATEGORIES.map(([value, label]) => (
              <label key={value} className={clsx('flex min-h-11 cursor-pointer items-center justify-center rounded-xl border px-3 text-sm font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent-600', category === value ? 'border-brand-700 bg-brand-700 text-white' : 'border-line bg-surface')}>
                <input type="radio" name="category" value={value} checked={category === value} onChange={() => setCategory(value)} className="sr-only" />{label}
              </label>
            ))}
          </div>
        </fieldset>
        {canReadReferrals && (
          <div className="flex flex-col gap-1">
            <label htmlFor="field-ticket-referral" className="text-sm font-medium">Filleul concerné <span className="font-normal text-muted">(facultatif)</span></label>
            <select id="field-ticket-referral" value={referralId} onChange={(event) => setReferralId(event.target.value)} className={controlClass}>
              <option value="">Aucun</option>
              {referrals.map((referral) => <option key={referral.userId} value={referral.userId}>{referralName(referral)}</option>)}
            </select>
            {(referralPage?.counts.all ?? 0) > 100 && <p className="text-xs text-muted">Seuls vos 100 derniers filleuls sont listés. Pour un autre, ouvrez sa fiche puis « Signaler ».</p>}
          </div>
        )}
        {canReadLeads && (
          <div className="flex flex-col gap-1">
            <TextField label="Rechercher un conducteur" value={leadSearch} onChange={event => setLeadSearch(event.target.value)} />
            {leadError && <Button type="button" variant="secondary" onClick={() => reloadLeads()}>Réessayer le chargement des conducteurs</Button>}
            <label htmlFor="field-ticket-lead" className="text-sm font-medium">Conducteur concerné <span className="font-normal text-muted">(facultatif)</span></label>
            <select id="field-ticket-lead" value={leadId} onChange={(event) => setLeadId(event.target.value)} className={controlClass}>
              <option value="">Aucun</option>
              {leads.map((lead) => <option key={lead.id} value={lead.id}>{lead.firstName} {lead.lastName} · {lead.phone}</option>)}
            </select>
            {(leadPage > 1 || (field?.total ?? 0) > 25) && <div className="flex flex-wrap items-center gap-3">
              <Button type="button" variant="secondary" disabled={loadingLeads || leadPage === 1} onClick={() => setLeadPaging({ search: debouncedSearch, page: leadPage - 1 })}>Précédent</Button>
              <Button type="button" variant="secondary" disabled={loadingLeads || !field || leadPage * 25 >= field.total} onClick={() => setLeadPaging({ search: debouncedSearch, page: leadPage + 1 })}>Suivant</Button>
            </div>}
          </div>
        )}
        <TextField label="Sujet" name="subject" minLength={5} maxLength={120} required enterKeyHint="next" />
        <label className="flex flex-col gap-1 text-sm font-medium">Description
          <textarea name="message" minLength={10} maxLength={4800} rows={5} required className="rounded-xl border border-line bg-surface px-3 py-2 text-base font-normal outline-none focus:border-accent-600" placeholder="Décrivez le problème et les actions déjà tentées." />
        </label>
        <Button type="submit" disabled={saving} className="w-full">{saving ? 'Envoi…' : 'Envoyer le signalement'}</Button>
      </form>
    </Sheet>

    <section><h2 className="text-lg font-semibold">Mes signalements</h2>
      {isLoading && <p className="mt-4 text-sm text-muted">Chargement…</p>}
      {error && <div className="mt-4 flex flex-wrap items-center gap-3"><Alert>Impossible de charger les tickets.</Alert><Button variant="secondary" onClick={() => refetch()}>Réessayer</Button></div>}
      {data?.items.length === 0 && <p className="mt-4 rounded-2xl border border-dashed border-line py-8 text-center text-sm text-muted">Aucun ticket pour le moment.</p>}
      {!!data?.items.length && <ul className="mt-4 grid gap-3 lg:grid-cols-2">{data.items.map((ticket) => (
        <li key={ticket.id} className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4 shadow-[0_1px_2px_rgb(31_26_23/0.04)]">
          <div className="flex items-start justify-between gap-3">
            <p className="font-semibold">{ticket.subject}</p>
            <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-800">{STATUS[ticket.status]}</span>
          </div>
          <p className="line-clamp-3 text-sm text-muted">{ticket.message}</p>
          <p className="text-xs text-muted">{new Date(ticket.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</p>
        </li>
      ))}</ul>}
    </section>
  </main>;
}

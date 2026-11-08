'use client';

import { useState, type FormEvent } from 'react';
import { Alert, Button, TextField } from '@/components/ui';
import { errorCode, useCreateFieldTicketMutation, useFieldOverviewQuery, useFieldTicketsQuery } from '@/lib/api/api';
import type { Capabilities, FieldTicket } from '@/lib/api/types';

const STATUS: Record<FieldTicket['status'], string> = { OPEN: 'Ouvert', IN_PROGRESS: 'En cours', WAITING_USER: 'Réponse attendue', RESOLVED: 'Résolu', CLOSED: 'Fermé' };

export function FieldSupport({ organizationId, capabilities }: { organizationId: string; capabilities: Capabilities }) {
  const [showForm, setShowForm] = useState(false);
  const [create, { isLoading: saving, error: saveError }] = useCreateFieldTicketMutation();
  const { data, error, isLoading, refetch } = useFieldTicketsQuery(organizationId);
  const { data: field } = useFieldOverviewQuery(organizationId, { skip: !capabilities.permissions.includes('recruits.read_own') });
  const canCreate = capabilities.permissions.includes('support.tickets') && capabilities.organizationStatus === 'ACTIVE';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const leadId = String(fields.get('leadId') ?? '');
    const result = await create({
      organizationId,
      subject: String(fields.get('subject') ?? '').trim(),
      message: String(fields.get('message') ?? '').trim(),
      category: String(fields.get('category') ?? 'OTHER') as FieldTicket['category'],
      ...(leadId ? { leadId } : {}),
    });
    if ('data' in result) { form.reset(); setShowForm(false); }
  }

  return <main className="flex flex-col gap-6">
    <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-5">
      <div><p className="text-xs font-semibold uppercase tracking-widest text-brand-700">Assistance</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">Tickets terrain</h1><p className="mt-1 text-sm text-muted">Signalez un problème et suivez sa prise en charge.</p></div>
      {canCreate && <Button onClick={() => setShowForm((value) => !value)}>{showForm ? 'Fermer' : 'Créer un ticket'}</Button>}
    </header>

    {showForm && canCreate && <section className="rounded-xl border border-line bg-surface p-5">
      <h2 className="text-lg font-semibold">Nouveau signalement</h2>
      {saveError && <div className="mt-3"><Alert>{errorCode(saveError) === 'VALIDATION_FAILED' ? 'Vérifiez le sujet et la description.' : 'Impossible de créer ce ticket.'}</Alert></div>}
      <form onSubmit={submit} className="mt-5 flex flex-col gap-4">
        <TextField label="Sujet" name="subject" minLength={5} maxLength={120} required />
        <div className="flex flex-col gap-1"><label htmlFor="field-ticket-category" className="text-sm font-medium">Catégorie</label><select id="field-ticket-category" name="category" className="min-h-11 rounded-lg border border-line bg-surface px-3"><option value="DRIVER">Conducteur</option><option value="TECHNICAL">Technique</option><option value="SAFETY">Sécurité</option><option value="OTHER">Autre</option></select></div>
        {!!field?.leads.length && <div className="flex flex-col gap-1"><label htmlFor="field-ticket-lead" className="text-sm font-medium">Conducteur concerné (facultatif)</label><select id="field-ticket-lead" name="leadId" className="min-h-11 rounded-lg border border-line bg-surface px-3"><option value="">Aucun</option>{field.leads.map((lead) => <option key={lead.id} value={lead.id}>{lead.firstName} {lead.lastName}</option>)}</select></div>}
        <div className="flex flex-col gap-1"><label htmlFor="field-ticket-message" className="text-sm font-medium">Description</label><textarea id="field-ticket-message" name="message" minLength={10} maxLength={5000} rows={5} required className="rounded-lg border border-line bg-surface px-3 py-2 text-base" placeholder="Décrivez le problème et les actions déjà tentées." /></div>
        <div><Button type="submit" disabled={saving}>{saving ? 'Envoi…' : 'Envoyer le ticket'}</Button></div>
      </form>
    </section>}

    <section><h2 className="text-lg font-semibold">Mes signalements</h2>
      {isLoading && <p className="mt-4 text-sm text-muted">Chargement…</p>}
      {error && <div className="mt-4 flex items-center gap-3"><Alert>Impossible de charger les tickets.</Alert><Button variant="secondary" onClick={() => refetch()}>Réessayer</Button></div>}
      {data?.items.length === 0 && <p className="mt-4 border-t border-line py-8 text-sm text-muted">Aucun ticket pour le moment.</p>}
      {!!data?.items.length && <ul className="mt-4 divide-y divide-line border-y border-line">{data.items.map((ticket) => <li key={ticket.id} className="grid gap-2 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start"><div><p className="font-medium">{ticket.subject}</p><p className="mt-1 line-clamp-2 text-sm text-muted">{ticket.message}</p><p className="mt-2 text-xs text-muted">{new Date(ticket.createdAt).toLocaleDateString('fr-CD')}</p></div><span className="w-fit rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-800">{STATUS[ticket.status]}</span></li>)}</ul>}
    </section>
  </main>;
}

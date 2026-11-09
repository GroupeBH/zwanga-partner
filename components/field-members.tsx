'use client';

import { Alert, Button, PageHeader } from '@/components/ui';
import { useFieldMembersQuery } from '@/lib/api/api';

/** Lecture de l'équipe pour les superviseurs. Les accès sont attribués par Zwanga. */
export function FieldMembers({ organizationId }: { organizationId: string }) {
  const { data, error, isLoading, refetch } = useFieldMembersQuery(organizationId);
  return <main className="flex flex-col gap-6">
    <PageHeader eyebrow="Équipe" title="Agents terrain" description="Les accès de l’équipe sont gérés par un administrateur Zwanga." />
    {isLoading && <p className="text-sm text-muted">Chargement…</p>}
    {error && <div className="flex items-center gap-3"><Alert>Impossible de charger l’équipe.</Alert><Button variant="secondary" onClick={() => refetch()}>Réessayer</Button></div>}
    {data?.items.length === 0 && <p className="text-sm text-muted">Aucun agent dans cette équipe.</p>}
    {!!data?.items.length && <ul className="divide-y divide-line rounded-2xl border border-line bg-surface px-5">{data.items.map((member) => <li key={member.userId} className="flex flex-wrap items-center justify-between gap-2 py-4"><div><p className="font-medium">{member.name || 'Compte Zwanga'}</p>{member.phone && <p className="text-sm text-muted">{member.phone}</p>}</div><span className="text-sm text-muted">{member.role === 'FIELD_SUPERVISOR' ? 'Superviseur' : member.role === 'FIELD_AGENT' ? 'Agent terrain' : 'Administrateur'}</span></li>)}</ul>}
  </main>;
}

'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { Car, ChevronRight, Plus, Search, UserRound } from 'lucide-react';
import { Alert, Button, TextField } from '@/components/ui';
import { Sheet } from '@/components/sheet';
import { FleetApplications } from '@/components/fleet-applications';
import { StatTile } from '@/components/charts';
import { EmptyState, FleetPageHeader, Plate, RegistryScope, RegistryStateChip, Retry, canManageRegistry } from '@/components/registry-ui';
import { useFleetRegistryQuery, useRegisterFleetVehicleMutation, type RegistryVehicle } from '@/lib/api/fleet-registry';
import type { Capabilities } from '@/lib/api/types';
import { REGISTRY_STATE, formatDate, normalizePlate, registryCounts, registryState, serverMessage, type RegistryState } from '@/lib/fleet-registry';

type Filter = 'ALL' | RegistryState;
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'ALL', label: 'Tous' },
  { key: 'ASSIGNED', label: 'En service' },
  { key: 'AVAILABLE', label: 'Disponibles' },
  { key: 'INVITED', label: 'Accord attendu' },
  { key: 'REVIEW', label: 'Contrôle Zwanga' },
  { key: 'PAUSED', label: 'Suspendus' },
];

function matches(vehicle: RegistryVehicle, query: string) {
  const normalize = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[\s-]/g, '');
  const wanted = normalize(query);
  return !wanted || normalize(`${vehicle.plate} ${vehicle.brand} ${vehicle.model} ${vehicle.color} ${vehicle.driverName ?? ''}`).includes(wanted);
}

function driverLine(vehicle: RegistryVehicle) {
  if (vehicle.assignmentStatus === 'ACTIVE') return <span className="truncate font-medium">{vehicle.driverName ?? 'Conducteur sous contrat'}</span>;
  if (vehicle.assignmentStatus === 'PENDING') return <span className="truncate text-muted">Invitation envoyée, accord attendu</span>;
  return <span className="text-muted">Aucun conducteur</span>;
}

/** §4.1 — véhicules du registre réel : contrôle Zwanga, puis affectation acceptée par le conducteur. */
export function FleetRegistry({ organizationId, capabilities }: { organizationId: string; capabilities: Capabilities }) {
  const router = useRouter();
  const params = useSearchParams();
  const { data, error, isLoading, refetch } = useFleetRegistryQuery(organizationId, { refetchOnMountOrArgChange: 30 });
  const [register, { isLoading: saving }] = useRegisterFleetVehicleMutation();
  const manage = canManageRegistry(capabilities);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('ALL');
  const [open, setOpen] = useState(manage && params.get('ajouter') === '1');
  const [failure, setFailure] = useState<string | null>(null);
  const lock = useRef(false);

  const vehicles = data?.items ?? [];
  const counts = registryCounts(vehicles);
  const visible = vehicles.filter((vehicle) => (filter === 'ALL' || registryState(vehicle) === filter) && matches(vehicle, query));
  const filters = FILTERS.filter((item) => item.key === 'ALL' || counts[item.key as RegistryState] > 0 || item.key === filter);

  const openForm = () => { setFailure(null); setOpen(true); };
  const closeForm = () => {
    setOpen(false);
    if (params.get('ajouter')) router.replace(`/o/${organizationId}/vehicules`, { scroll: false });
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '').trim();
    const plate = normalizePlate(text('plate'));
    lock.current = true;
    setFailure(null);
    try {
      const { id } = await register({ organizationId, plate, brand: text('brand'), model: text('model'), color: text('color'), seats: Number(text('seats')) }).unwrap();
      setOpen(false);
      router.push(`/o/${organizationId}/vehicules/${id}?nouveau=1`);
    } catch (problem) {
      setFailure(serverMessage(problem, 'Enregistrement non confirmé. Actualisez la liste avant de réessayer.'));
    } finally {
      lock.current = false;
    }
  }

  return (
    <main className="flex flex-col gap-6 pb-24 lg:pb-0">
      <FleetPageHeader
        title="Véhicules"
        description="Ajoutez vos véhicules dès maintenant. Choisissez leurs conducteurs plus tard, après le contrôle Zwanga."
        action={manage ? <Button onClick={openForm} className="hidden lg:inline-flex"><Plus size={18} aria-hidden />Ajouter un véhicule</Button> : undefined}
      />
      {!manage && <Alert tone="info">{capabilities.organizationStatus === 'ACTIVE' ? 'Lecture seule : votre rôle ne permet pas d’ajouter ni d’affecter des véhicules.' : 'Votre espace n’est pas actif : l’historique reste consultable, sans nouvelle affectation.'}</Alert>}

      {data && vehicles.length > 0 && (
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile label="En service" value={String(counts.ASSIGNED)} hint={`sur ${vehicles.length} véhicule${vehicles.length > 1 ? 's' : ''}`} />
          <StatTile label="Disponibles" value={String(counts.AVAILABLE)} hint="à proposer à un conducteur" />
          <StatTile label="Accord attendu" value={String(counts.INVITED)} hint="invitations envoyées" />
          <StatTile label="Contrôle Zwanga" value={String(counts.REVIEW)} hint="en cours de vérification" />
        </dl>
      )}

      {data && vehicles.length > 0 && (
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <label className="relative block lg:w-80">
            <span className="sr-only">Rechercher un véhicule</span>
            <Search size={18} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} enterKeyHint="search" autoComplete="off"
              placeholder="Plaque, modèle ou conducteur" className="min-h-12 w-full rounded-xl border border-line bg-surface pl-10 pr-3 text-base outline-none focus:border-accent-600" />
          </label>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0 lg:pb-0" role="group" aria-label="Filtrer les véhicules">
            {filters.map((item) => {
              const selected = filter === item.key;
              const count = item.key === 'ALL' ? vehicles.length : counts[item.key];
              return (
                <button key={item.key} type="button" onClick={() => setFilter(item.key)} aria-pressed={selected}
                  className={clsx('flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium', selected ? 'border-brand-700 bg-brand-700 text-white' : 'border-line bg-surface text-ink')}>
                  {item.label}<span className={clsx('tabular-nums', selected ? 'text-white/80' : 'text-muted')}>{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {isLoading && <p className="text-sm text-muted">Chargement…</p>}
      {error && <Retry message="Impossible de charger les véhicules de la flotte." onRetry={() => refetch()} />}
      {data && visible.length === 0 && (
        <EmptyState icon={<Car size={22} />} action={!vehicles.length && manage ? <Button onClick={openForm}><Plus size={18} aria-hidden />Ajouter mon premier véhicule</Button> : undefined}>
          {!vehicles.length ? 'Ajoutez votre premier véhicule, même sans conducteur. Vous pourrez l’affecter plus tard après vérification.' : query ? `Aucun véhicule ne correspond à « ${query} ».` : 'Aucun véhicule dans ce filtre.'}
        </EmptyState>
      )}

      {visible.length > 0 && (
        <ul className="grid gap-3 xl:grid-cols-2">
          {visible.map((vehicle) => {
            const state = registryState(vehicle);
            return (
              <li key={vehicle.id} className="min-w-0">
                <Link href={`/o/${organizationId}/vehicules/${vehicle.id}`}
                  className="group flex h-full flex-col gap-3 rounded-2xl border border-line bg-surface p-4 shadow-[0_1px_2px_rgb(31_26_23/0.04)] transition-colors hover:border-brand-200">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-col gap-1.5">
                      <Plate value={vehicle.plate} />
                      <p className="truncate text-sm text-muted">{vehicle.brand} {vehicle.model} · {vehicle.color} · {vehicle.seats} places</p>
                    </div>
                    <RegistryStateChip state={state} />
                  </div>
                  <p className="flex min-w-0 items-center gap-2 text-sm"><UserRound size={16} aria-hidden className="shrink-0 text-muted" />{driverLine(vehicle)}</p>
                  <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-3 text-sm text-muted">
                    <span className="truncate">{state === 'REVIEW' ? `Ajouté le ${formatDate(vehicle.createdAt)}` : REGISTRY_STATE[state].help}</span>
                    <ChevronRight size={18} aria-hidden className="shrink-0 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {data && data.total > data.limit && <Alert tone="warning">Les {data.limit} véhicules les plus récents sont affichés sur {data.total}. Le serveur ne pagine pas encore cette liste.</Alert>}
      {data && <RegistryScope />}
      {capabilities.permissions.includes('fleet.applications.read') && <FleetApplications key={organizationId} organizationId={organizationId} canReview={capabilities.permissions.includes('fleet.applications.review')} />}

      {manage && !open && (
        <button type="button" onClick={openForm}
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-4 z-20 flex h-14 items-center gap-2 rounded-full bg-brand-700 pl-4 pr-5 font-semibold text-white shadow-xl shadow-brand-900/30 active:scale-95 lg:hidden">
          <Plus size={22} aria-hidden />Ajouter
        </button>
      )}

      <Sheet open={open} onClose={closeForm} busy={saving} title="Ajouter un véhicule"
        description="Aucun conducteur n’est requis pour l’ajout. Le véhicule restera à vérifier avant sa future affectation.">
        <form onSubmit={submit} className="flex flex-col gap-4">
          {failure && <Alert>{failure}</Alert>}
          <TextField label="Immatriculation" name="plate" hint="Telle qu’inscrite sur la carte rose, par exemple 4821AQ01. Les espaces sont retirés." required minLength={3} maxLength={30}
            autoCapitalize="characters" autoComplete="off" enterKeyHint="next" className="[&_input]:uppercase" />
          <div className="grid grid-cols-2 gap-3">
            <TextField label="Marque" name="brand" required minLength={2} maxLength={80} autoCapitalize="words" autoComplete="off" placeholder="Toyota" enterKeyHint="next" />
            <TextField label="Modèle" name="model" required minLength={1} maxLength={80} autoCapitalize="words" autoComplete="off" placeholder="Noah" enterKeyHint="next" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <TextField label="Couleur" name="color" required minLength={2} maxLength={50} autoCapitalize="words" autoComplete="off" enterKeyHint="next" />
            <TextField label="Places" name="seats" type="number" inputMode="numeric" required min={1} max={60} defaultValue={5} enterKeyHint="done" />
          </div>
          <p className="rounded-xl bg-canvas px-3 py-2 text-xs text-muted">Enregistrez la plaque réelle. Le contrôle Zwanga et le rattachement au conducteur pourront être faits plus tard.</p>
          <Button type="submit" disabled={saving} className="w-full">{saving ? 'Envoi…' : 'Envoyer au contrôle Zwanga'}</Button>
        </form>
      </Sheet>
    </main>
  );
}

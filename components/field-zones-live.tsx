'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { useFieldZonesLiveQuery } from '@/lib/api/api';
import { FIELD_ZONE_POLL_MS, visibleZoneDrivers } from '@/lib/field-zones';
import { Alert, Button } from '@/components/ui';

const Map = dynamic(() => import('./field-zone-map'), { ssr: false, loading: () => <p>Chargement de la carte…</p> });

export function FieldZonesLive({ organizationId }: { organizationId: string }) {
  const { currentData: data, error, isLoading, refetch } = useFieldZonesLiveQuery(organizationId, {
    pollingInterval: FIELD_ZONE_POLL_MS, skipPollingIfUnfocused: true, refetchOnFocus: true, refetchOnReconnect: true,
  });
  const [clock, setClock] = useState({ now: Date.now(), online: true });
  useEffect(() => {
    const tick = () => setClock({ now: Date.now(), online: navigator.onLine });
    tick();
    const timer = setInterval(tick, 1000);
    window.addEventListener('online', tick);
    window.addEventListener('offline', tick);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(timer); window.removeEventListener('online', tick); window.removeEventListener('offline', tick); document.removeEventListener('visibilitychange', tick); };
  }, []);
  const fresh = Boolean(data && clock.now - Date.parse(data.generatedAt) <= 15_000 && clock.online && !error);
  const drivers = visibleZoneDrivers(data, clock.now, fresh);

  return <section aria-labelledby="zone-live-title" className="flex flex-col gap-4">
    <div><h2 id="zone-live-title" className="text-lg font-semibold">Ma zone · 5 km</h2>
      <p className="text-sm text-muted">Vos conducteurs dans le périmètre affecté par l’administration. Actualisation toutes les 5 secondes.</p></div>
    {isLoading && <p>Chargement de la zone…</p>}
    {error && <div className="flex flex-wrap items-center gap-3"><Alert>Suivi indisponible.</Alert><Button variant="secondary" onClick={() => refetch()}>Réessayer</Button></div>}
    {data && !error && !data.coverage && <p className="border-y border-line py-6 text-sm text-muted">Aucun point affecté pour le moment. Votre responsable Zwanga peut choisir votre zone sur la carte dans l’administration.</p>}
    {data?.coverage && !error && <>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm" role="status">
        <span>{fresh ? `${drivers.length} conducteur(s) localisé(s) dans la zone` : 'Actualisation interrompue · positions masquées'}</span>
        <span className="text-muted">{data.zones.join(', ')} · rayon de 5 km</span>
      </div>
      <Map center={data.coverage} drivers={drivers} />
      <p className="text-xs text-muted">Seules les positions partagées depuis moins de 2 minutes sont affichées. Un conducteur hors zone ou sans position récente n’apparaît pas.</p>
      {fresh && drivers.length === 0 && <p className="text-sm text-muted">Aucun de vos conducteurs n’a actuellement de position récente dans cette zone.</p>}
      {drivers.length > 0 && <ul className="flex flex-wrap gap-2" aria-label="Conducteurs localisés">{drivers.map(driver => <li key={driver.userId} className="rounded-full border border-line px-3 py-1.5 text-sm">{driver.firstName} {driver.lastNameInitial}</li>)}</ul>}
    </>}
  </section>;
}

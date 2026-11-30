'use client';
import { useRef, useState } from 'react';
import { Alert, Button, TextField } from '@/components/ui';
import { useAssetAccessQuery } from '@/lib/api/asset-credit';
import {
  usePendingFleetReviewQuery,
  useReviewRegistryVehicleMutation,
} from '@/lib/api/fleet-registry';
export default function FleetReviewPage() {
  const access = useAssetAccessQuery();
  const q = usePendingFleetReviewQuery(undefined, {
    skip: !access.data?.canRead,
  });
  const [review, state] = useReviewRegistryVehicleMutation();
  const [selected, setSelected] = useState(''),
    [appId, setAppId] = useState(''),
    [proof, setProof] = useState(''),
    [message, setMessage] = useState('');
  const lock = useRef(false);
  if (access.isLoading) return <p>Vérification de votre accès…</p>;
  if (!access.data?.canRead)
    return <Alert>Accès réservé à l’équipe habilitée Zwanga.</Alert>;
  const vehicle = q.data?.items.find((v) => v.id === selected);
  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-5">
      <header>
        <h1 className="text-3xl font-semibold">Contrôles des flottes</h1>
        <p className="mt-2 text-muted">
          Contrôlez les pièces et les droits du propriétaire avant de permettre
          les affectations.
        </p>
      </header>
      {q.isError && (
        <Alert>
          Chargement impossible.{' '}
          <button className="underline" onClick={() => q.refetch()}>
            Réessayer
          </button>
        </Alert>
      )}
      {q.isLoading && <p>Chargement…</p>}
      {q.data?.items.length === 0 && <p>Aucun véhicule en attente.</p>}
      {q.data?.items.map((v) => (
        <button
          key={v.id}
          onClick={() => {
            setSelected(v.id);
            setAppId('');
            setProof('');
          }}
          className="border-b border-line py-4 text-left"
        >
          <strong>
            {v.plate} · {v.brand} {v.model}
          </strong>
          <br />
          <span className="text-muted">{v.organizationName}</span>
        </button>
      ))}
      {message && <Alert tone="info">{message}</Alert>}
      {vehicle && (
        <form
          className="grid gap-4 rounded-xl border border-line p-5"
          onSubmit={async (e) => {
            e.preventDefault();
            if (lock.current) return;
            lock.current = true;
            setMessage('');
            try {
              await review({
                vehicleId: vehicle.id,
                appVehicleId: appId,
                verificationReference: proof,
              }).unwrap();
              setSelected('');
              setMessage(
                'Véhicule vérifié. Le propriétaire peut proposer une affectation au conducteur déjà habilité.',
              );
            } catch {
              setMessage(
                'Vérification non confirmée. Contrôlez le véhicule, sa plaque et la référence.',
              );
            } finally {
              lock.current = false;
            }
          }}
        >
          <h2 className="text-xl font-semibold">Vérifier {vehicle.plate}</h2>
          <TextField
            label="Identifiant du véhicule actif dans Zwanga"
            required
            value={appId}
            onChange={(e) => setAppId(e.target.value)}
          />
          <TextField
            label="Référence du contrôle des pièces et droits du propriétaire"
            required
            minLength={3}
            maxLength={200}
            value={proof}
            onChange={(e) => setProof(e.target.value)}
          />
          <p className="text-sm text-muted">
            La plaque doit correspondre. Aucun changement du propriétaire du
            véhicule ni des règles de course.
          </p>
          <Button type="submit" disabled={state.isLoading}>
            Confirmer le contrôle effectué
          </Button>
        </form>
      )}
    </main>
  );
}

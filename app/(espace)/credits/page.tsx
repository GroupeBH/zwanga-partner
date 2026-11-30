'use client';
import { useRef, useState } from 'react';
import { Alert, Button, TextField } from '@/components/ui';
import { prepareCreditCost } from '@/lib/credit-cost';
import { ContractCosts } from '@/lib/api/ContractCosts';
import {
  type AssetKind,
  useAssetProductsQuery,
  useAssetAccessQuery,
  useAssetCreditAdminQuery,
  useAssetCreditApplicationsQuery,
  useAssetCreditAdminDetailQuery,
  useOfferAssetCreditMutation,
  useDeliverAssetCreditMutation,
} from '@/lib/api/asset-credit';
const money = (value: string) =>
  `${(Number(value) / 100).toLocaleString('fr-FR')} FC`;
const statuses: Record<string, string> = {
  offered: 'Accord attendu',
  accepted: 'À remettre',
  active: 'En remboursement',
  settled: 'Soldé',
  declined: 'Refusé',
  cancelled: 'Annulé',
};
const movements: Record<string, string> = { wallet: 'Versement volontaire', trip_cash: 'Trajet cash', trip_earning: 'Revenu du trajet', reversal: 'Correction de trajet' };
export default function AssetCreditsPage() {
  const access = useAssetAccessQuery();
  const allowed = access.data?.canRead === true;
  const products = useAssetProductsQuery(undefined, {
    skip: !allowed,
    refetchOnMountOrArgChange: true,
  });
  const [assetKind, setAssetKind] = useState<AssetKind>('phone');
  const productEnabled = !products.isError && products.currentData?.items.some(p => p.kind === assetKind && p.enabled) === true;
  const credits = useAssetCreditAdminQuery(undefined, {
    skip: !allowed,
    refetchOnMountOrArgChange: true,
  });
  const applications = useAssetCreditApplicationsQuery(undefined, {
    skip: !allowed,
    refetchOnMountOrArgChange: true,
  });
  const [selected, setSelected] = useState('');
  const detail = useAssetCreditAdminDetailQuery(selected, {
    skip: !allowed || !selected,
  });
  // RTK data can retain the previous argument while the selected contract is loading.
  const contract = detail.currentData?.id === selected ? detail.currentData : undefined;
  const [offer, offering] = useOfferAssetCreditMutation();
  const [deliver, delivering] = useDeliverAssetCreditMutation();
  const [driverId, setDriverId] = useState(''),
    [label, setLabel] = useState(''),
    [amount, setAmount] = useState(''),
    [rate, setRate] = useState(''),
    [terms, setTerms] = useState(''),
    [validation, setValidation] = useState('');
  const [delivery, setDelivery] = useState(''),
    [asset, setAsset] = useState(''),
    [message, setMessage] = useState('');
  const operation = useRef<{ payload: string; id: string } | null>(null);
  const [uncertain, setUncertain] = useState(false);
  const [fee, setFee] = useState('');
  const [count, setCount] = useState('');
  const [period, setPeriod] = useState<'week' | 'month'>('month');
  const cost = prepareCreditCost(amount, fee, count, period);
  const lock = useRef(false);
  const busy = offering.isLoading || delivering.isLoading;
  const sendOffer = async () => {
    if (lock.current || !access.data?.canManage || !productEnabled) return;
    const rateText = rate.trim().replace(',', '.');
    const repaymentBps = Math.round(Number(rateText) * 100);
    if (!/^\d+(\.\d{1,2})?$/.test(rateText) || !Number.isInteger(repaymentBps) || repaymentBps < 1 || repaymentBps > 9500) {
      setMessage('Indiquez un taux de remboursement entre 0,01 % et 95 %.');
      return;
    }
    if (!cost && !uncertain) {
      setMessage('Précisez le prix et les frais (0 si aucun), avec au plus une décimale. De 1 à 120 échéances si prévues.');
      return;
    }
    const body = uncertain && operation.current ? JSON.parse(operation.current.payload) : {
      driverId,
      label,
      ...cost!,
      repaymentBps,
      terms,
      validationReference: validation,
      assetKind,
    };
    const payload = JSON.stringify(body);
    if (operation.current?.payload !== payload)
      operation.current = { payload, id: crypto.randomUUID() };
    lock.current = true;
    setMessage('');
    try {
      const result = await offer({
        ...body,
        mutationId: operation.current.id,
      }).unwrap();
      setSelected(result.id);
      setDelivery('');
      setAsset('');
      setMessage('Offre créée. Le conducteur doit l’accepter dans Zwanga.');
      setUncertain(false);
    } catch (error) {
      const status = (error as { status?: unknown })?.status;
      const definitive = typeof status === 'number' && [400, 401, 403, 404, 409, 422, 429].includes(status);
      setUncertain(!definitive);
      if (definitive) operation.current = null;
      setMessage(
        'Offre non confirmée. Vérifiez les champs et réessayez sans modifier le contenu en cas de coupure réseau.',
      );
    } finally {
      lock.current = false;
    }
  };
  const recordDelivery = async () => {
    if (lock.current || !selected || contract?.status !== 'accepted' || !access.data?.canManage) return;
    lock.current = true;
    setMessage('');
    try {
      await deliver({
        id: selected,
        deliveryReference: delivery,
        assetReference: asset,
      }).unwrap();
      setMessage(
        'Remise enregistrée. Les prochains revenus éligibles peuvent rembourser ce crédit.',
      );
    } catch {
      setMessage(
        'Remise non confirmée. Vérifiez l’accord, l’identité du conducteur et les références.',
      );
    } finally {
      lock.current = false;
    }
  };
  if (access.isLoading) return <p>Vérification de votre accès…</p>;
  if (!allowed)
    return <Alert>Accès réservé à l’équipe habilitée Zwanga.</Alert>;
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6">
      <header>
        <p className="text-sm text-muted">Services conducteurs</p>
        <h1 className="text-3xl font-semibold">Équipements et véhicules à crédit</h1>
        <p className="mt-2 text-muted">
          Offre → accord du conducteur → remise → remboursements tracés.
        </p>
      </header>
      <Alert tone="info">
        {credits.data?.policyText ??
          'Chaque offre a son taux. Les crédits s’additionnent, en plus des 5 % de commission.'}
      </Alert>
      {(credits.isError || applications.isError || products.isError) && (
        <Alert>
          Impossible de charger les données.{' '}
          <button
            onClick={() => {
              credits.refetch();
              applications.refetch();
              products.refetch();
            }}
            className="underline"
          >
            Réessayer
          </button>
        </Alert>
      )}
      {!!message && <Alert tone="info">{message}</Alert>}
      <section>
        <h2 className="mb-3 text-xl font-semibold">Dossiers reçus</h2>
        {applications.data?.items
          .filter((x) => x.status === 'submitted')
          .map((x) => (
            <div
              key={x.id}
              className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3"
            >
              <span>
                Conducteur {x.driverId}
                <br />
                <small>{products.currentData?.items.find(p => p.kind === x.assetKind)?.label ?? 'Matériel'}{x.notes ? ` · ${x.notes}` : ''}</small>
              </span>
              <Button
                variant="secondary"
                disabled={!access.data?.canManage || busy || uncertain}
                onClick={() => {
                  if (busy || uncertain || !access.data?.canManage) return;
                  setDriverId(x.driverId);
                  setAssetKind(x.assetKind);
                  setLabel('');
                  setAmount('');
                  setFee(''); setCount(''); setPeriod('month');
                  setRate('');
                  setTerms('');
                  setValidation('');
                  setMessage('');
                  document
                    .getElementById('new-credit')
                    ?.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                Préparer l’offre
              </Button>
            </div>
          ))}
        {applications.data?.items.every((x) => x.status !== 'submitted') && (
          <p className="text-muted">Aucun dossier à traiter.</p>
        )}
      </section>
      <section>
        <h2 className="mb-3 text-xl font-semibold">Contrats</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line">
                <th className="p-3">Matériel / conducteur</th>
                <th>État</th>
                <th>Remboursement</th>
                <th>Remboursé</th>
                <th>Non prélevé</th>
                <th>Reste total</th>
              </tr>
            </thead>
            <tbody>
              {credits.data?.items.map((c) => (
                <tr key={c.id} className="border-b border-line">
                  <td className="p-3">
                    <button
                      className="font-semibold text-brand-700 underline"
                      onClick={() => {
                        setSelected(c.id);
                        setDelivery('');
                        setAsset('');
                      }}
                    >
                      {c.label}
                    </button>
                    <br />
                    <small>{c.driverId}</small>
                  </td>
                  <td>{statuses[c.status]}</td>
                  <td>{c.policyVersion === 'asset-credit-v1' ? '5 % partagés (ancien contrat)' : `${(c.repaymentBps / 100).toLocaleString('fr-FR')} %`}</td>
                  <td>{money(c.paidMinor)}</td>
                  <td>{money(c.dueMinor)}</td>
                  <td>
                    {money(
                      String(Number(c.principalMinor) - Number(c.paidMinor)),
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {selected && (
        <section className="border-l-4 border-brand-700 pl-5">
          <h2 className="text-xl font-semibold">
            {contract?.label ?? 'Contrat'}
          </h2>
          {detail.isError && <Alert>Contrat indisponible.</Alert>}
          {detail.isFetching && !contract && <p>Chargement du contrat…</p>}
          {contract && <dl className="my-4 grid gap-3 sm:grid-cols-2">
            <div><dt className="text-sm text-muted">Coût total du crédit</dt><dd className="text-xl font-semibold">{money(contract.principalMinor)}</dd></div>
            <div><dt className="text-sm text-muted">Reste à rembourser, dû cash compris</dt><dd className="text-xl font-semibold">{money(String(Math.max(0, Number(contract.principalMinor) - Number(contract.paidMinor))))}</dd></div>
            <div><dt className="text-sm text-muted">Taux du contrat</dt><dd>{contract.policyVersion === 'asset-credit-v1' ? '5 % partagés entre anciens crédits' : `${contract.repaymentBps / 100} %`}</dd></div>
            {contract.totalRepaymentBps !== undefined && contract.commissionBps !== undefined && <div><dt className="text-sm text-muted">Tous les crédits + commission</dt><dd>{contract.totalRepaymentBps / 100} % + {contract.commissionBps / 100} % = {(contract.totalRepaymentBps + contract.commissionBps) / 100} %</dd></div>}
          </dl>}
          {contract && <p className="text-sm text-muted">La commission ne rembourse pas le bien. Les remboursements sur les trajets et depuis le solde comptent dans les échéances minimums éventuelles.</p>}
          {contract && <ContractCosts credit={contract} />}
          <p className="my-3 whitespace-pre-wrap text-sm">
            {contract?.policyText}
          </p>
          <p className="my-3 whitespace-pre-wrap text-sm">
            {contract?.terms}
          </p>
          {contract?.status === 'accepted' && access.data?.canManage && (
            <form
              className="grid gap-3 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                void recordDelivery();
              }}
            >
              <TextField
                label="Identifiant du bien remis (numéro de série, châssis…)"
                value={asset}
                onChange={(e) => setAsset(e.target.value)}
                required
                minLength={3}
                maxLength={160}
              />
              <TextField
                label="Référence de preuve de remise"
                value={delivery}
                onChange={(e) => setDelivery(e.target.value)}
                required
                minLength={3}
                maxLength={160}
              />
              <Button type="submit" disabled={busy}>
                Confirmer la remise effective
              </Button>
            </form>
          )}
          {contract?.entries?.map((e) => (
            <p key={e.id} className="border-b border-line py-2 text-sm">
              {new Date(e.createdAt).toLocaleString('fr-FR')} · {movements[e.kind] ?? 'Mouvement de crédit'} ·
              remboursé {money(e.amountMinor)} · variation du dû{' '}
              {money(e.dueDeltaMinor)}
            </p>
          ))}
        </section>
      )}
      {access.data?.canManage && (
        <form
          id="new-credit"
          className="grid gap-4 border-t border-line pt-6 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            void sendOffer();
          }}
        >
          <h2 className="text-xl font-semibold sm:col-span-2">
            Préparer une offre à crédit
          </h2>
          {uncertain && <p role="status" className="sm:col-span-2">Résultat incertain : vérifiez le même envoi. Les conditions restent figées pour éviter une seconde offre.</p>}
          <fieldset disabled={busy || uncertain} className="contents">
          <legend className="sr-only">Conditions de l’offre</legend>
          <label className="flex flex-col gap-2 sm:col-span-2">
            Type de bien
            <select aria-label="Type de bien" className="rounded-xl border border-line p-3"
              value={assetKind} disabled={busy || !products.currentData || products.isError}
              onChange={e => setAssetKind(e.target.value as AssetKind)}>
              {!products.currentData && <option value="phone">Chargement du catalogue…</option>}
              {products.currentData?.items.map(p => <option key={p.kind} value={p.kind} disabled={!p.enabled}>
                {p.label}{p.enabled ? '' : ' · indisponible'}
              </option>)}
            </select>
          </label>
          <TextField
            label="Identifiant du conducteur"
            required
            value={driverId}
            onChange={(e) => setDriverId(e.target.value)}
          />
          <TextField
            label="Bien proposé (modèle, référence)"
            required
            minLength={3}
            maxLength={120}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
          <TextField
            label="Prix du bien (FC)"
            required
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <TextField label="Frais de crédit fixes (FC)" required inputMode="decimal" value={fee} onChange={e => setFee(e.target.value)} placeholder="0 si aucun frais" />
          <TextField label="Nombre d’échéances minimums (facultatif)" inputMode="numeric" value={count} onChange={e => setCount(e.target.value)} placeholder="Vide : sans minimum périodique" />
          <label className="flex flex-col gap-2">Périodicité après remise
            <select aria-label="Périodicité" className="rounded-xl border border-line p-3" value={period} onChange={e => setPeriod(e.target.value as 'week' | 'month')}><option value="month">Mois</option><option value="week">Semaine</option></select>
          </label>
          {cost && <p className="text-sm sm:col-span-2">Prix {money(String(cost.cashPriceMinor))} + frais {money(String(cost.creditFeeMinor))} = <strong>{money(String(cost.principalMinor))} au total.</strong>
            {cost.installmentCount ? ` ${cost.installmentCount} échéances : ${money(String(Math.floor(cost.principalMinor / 10 / cost.installmentCount) * 10))} par ${period === 'week' ? 'semaine' : 'mois'}, dernière ${money(String(cost.principalMinor - Math.floor(cost.principalMinor / 10 / cost.installmentCount) * 10 * (cost.installmentCount - 1)))}. Première échéance une période après la remise effective.` : ' Sans échéance minimum à date fixe.'}
            {' '}Les remboursements déjà effectués comptent dans les minimums. Aucun prélèvement automatique à date fixe.</p>}
          <TextField
            label="Référence de validation du contrat"
            required
            minLength={3}
            maxLength={160}
            value={validation}
            onChange={(e) => setValidation(e.target.value)}
          />
          <TextField label="Remboursement par trajet (%)" required inputMode="decimal"
            value={rate} onChange={e => setRate(e.target.value)} />
          <p className="text-sm text-muted sm:col-span-2">
            Ce taux s’ajoute aux autres crédits et aux 5 % de commission. Le conducteur verra le total avant d’accepter.
          </p>
          <label className="flex flex-col gap-2 sm:col-span-2">
            Conditions complètes présentées au conducteur
            <span className="text-sm text-muted">Précisez ce qui est inclus : accessoires, installation, entretien, garantie et modalités de remise selon le bien.</span>
            <textarea
              className="min-h-36 rounded-xl border border-line p-3"
              required
              minLength={50}
              maxLength={12000}
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
            />
          </label>
          <p className="text-sm text-muted sm:col-span-2">
            Aucun prélèvement à la création de l’offre. L’accord du conducteur
            et la remise effective sont nécessaires, pour les équipements comme pour les véhicules.
          </p>
          </fieldset>
          <Button type="submit" disabled={busy || !productEnabled}>
            {uncertain ? 'Vérifier le même envoi' : 'Proposer ce contrat'}
          </Button>
        </form>
      )}
    </main>
  );
}

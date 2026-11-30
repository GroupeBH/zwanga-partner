import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const h = vi.hoisted(() => ({ slots: [] as any[], cursor: 0, calls: [] as any[],
  access: { canRead: true, canManage: true }, products: {} as any, fail: false }));
vi.mock('react', async original => {
  const real = await original<typeof import('react')>();
  return { ...real,
    useState(value: any) { const i = h.cursor++; if (!(i in h.slots)) h.slots[i] = value;
      return [h.slots[i], (next: any) => { h.slots[i] = next; }]; },
    useRef(value: any) { const i = h.cursor++; return h.slots[i] ?? (h.slots[i] = { current: value }); },
  };
});
vi.mock('@/components/ui', () => ({ Alert: 'Alert', Button: 'Button', TextField: 'Input' }));
vi.mock('@/lib/api/asset-credit', () => ({
  useAssetAccessQuery: () => ({ data: h.access }),
  useAssetProductsQuery: () => h.products,
  useAssetCreditAdminQuery: () => ({ data: { items: [] } }),
  useAssetCreditApplicationsQuery: () => ({ data: { items: [{ id: 'test', driverId: 'driver', assetKind: 'helmet', status: 'submitted', notes: 'Taille test' }] } }),
  useAssetCreditAdminDetailQuery: () => ({}),
  useOfferAssetCreditMutation: () => [(dto: any) => ({ unwrap: async () => {
    h.calls.push(dto); if (h.fail) throw Error('offline'); return { id: 'offer' };
  } }), { isLoading: false }],
  useDeliverAssetCreditMutation: () => [vi.fn(), { isLoading: false }],
}));
import Page from './page';
const nodes = (tree: any): any[] => tree == null || typeof tree === 'boolean' ? [] : Array.isArray(tree) ? tree.flatMap(nodes) : [tree, ...nodes(tree.props?.children)];
const render = () => { h.cursor = 0; return nodes(Page()); };
const button = (label: string) => render().find(n => n.type === 'Button' && n.props.children === label);
afterEach(() => vi.unstubAllGlobals());
const submit = () => render().find(n => n.props?.id === 'new-credit').props.onSubmit({ preventDefault() {} });
beforeEach(() => {
  h.slots = []; h.calls = []; h.fail = false; h.access = { canRead: true, canManage: true };
  h.products = { currentData: { items: ['phone', 'helmet', 'gps_tracker', 'delivery_equipment', 'equipment', 'vehicle']
    .map(kind => ({ kind, label: kind, enabled: kind !== 'vehicle' })) } };
  vi.stubGlobal('document', { getElementById: () => null });
});
const completeOffer = () => {
  for (const [label, value] of [['Identifiant du conducteur', 'driver'], ['Bien proposé (modèle, référence)', 'Test casque'],
    ['Remboursement par trajet (%)', '7,5'],
    ['Prix du bien (FC)', '500'], ['Frais de crédit fixes (FC)', '0'], ['Référence de validation du contrat', 'test-contract']]) {
    render().find(n => n.props?.label === label).props.onChange({ target: { value } });
  }
  render().find(n => n.type === 'textarea').props.onChange({ target: { value: 'Conditions de test : consentement explicite avant toute remise et tout remboursement.' } });
};
it('prepares an offer for the equipment actually requested, not a default phone', async () => {
  button('Préparer l’offre').props.onClick();
  expect(render().find(n => n.type === 'select').props.value).toBe('helmet');
  completeOffer(); submit(); await Promise.resolve();
  expect(h.calls).toHaveLength(1); expect(h.calls[0]).toMatchObject({ assetKind: 'helmet', principalMinor: 50000, repaymentBps: 750 });
});
it('preserves the same operation on uncertain retry and locks simultaneous submits', async () => {
  completeOffer(); h.fail = true; submit(); submit(); await Promise.resolve(); await Promise.resolve();
  expect(h.calls).toHaveLength(1);
  h.fail = false; submit(); await Promise.resolve();
  expect(h.calls).toHaveLength(2); expect(h.calls[1]).toEqual(h.calls[0]);
});
it('an uncertain offer cannot become another charge agreement by editing a stale form', async () => {
  completeOffer(); h.fail = true; submit(); await Promise.resolve(); await Promise.resolve();
  const first = h.calls[0];
  expect(render().find(n => n.type === 'fieldset').props.disabled).toBe(true);
  render().find(n => n.props?.label === 'Prix du bien (FC)').props.onChange({ target: { value: '900' } });
  h.fail = false; submit(); await Promise.resolve();
  expect(h.calls[1]).toEqual(first);
});
it('does not offer paused vehicles or a stale unavailable catalogue', async () => {
  completeOffer(); render().find(n => n.type === 'select').props.onChange({ target: { value: 'vehicle' } });
  expect(button('Proposer ce contrat').props.disabled).toBe(true); submit();
  render().find(n => n.type === 'select').props.onChange({ target: { value: 'helmet' } });
  h.products.isError = true; expect(button('Proposer ce contrat').props.disabled).toBe(true); submit();
  await Promise.resolve(); expect(h.calls).toHaveLength(0);
});
it('read-only users cannot prepare contracts or bypass controls via stale handlers', async () => {
  completeOffer(); const handler = render().find(n => n.props?.id === 'new-credit').props.onSubmit;
  h.access.canManage = false;
  expect(render().some(n => n.props?.id === 'new-credit')).toBe(false);
  expect(button('Préparer l’offre').props.disabled).toBe(true);
  handler({ preventDefault() {} }); await Promise.resolve(); expect(h.calls).toHaveLength(0);
});
it('requires an explicit valid percentage instead of silently selecting a default', async () => {
  for (const value of ['', '0', '-1', '95.01', '1.001', '1e1']) {
    completeOffer();
    render().find(n => n.props?.label === 'Remboursement par trajet (%)').props.onChange({ target: { value } });
    submit(); await Promise.resolve();
  }
  expect(h.calls).toHaveLength(0);
});
it('offers a vehicle through the same form when enabled, with its own agreed rate', async () => {
  completeOffer();
  h.products.currentData.items.find((p: any) => p.kind === 'vehicle').enabled = true;
  render().find(n => n.type === 'select').props.onChange({ target: { value: 'vehicle' } });
  render().find(n => n.props?.label === 'Remboursement par trajet (%)').props.onChange({ target: { value: '15' } });
  submit(); await Promise.resolve();
  expect(h.calls[0]).toMatchObject({ assetKind: 'vehicle', repaymentBps: 1500 });
});

it('records separate fees and minimum schedule without changing the repayment rate', async () => {
  completeOffer();
  render().find(n => n.props?.label === 'Frais de crédit fixes (FC)').props.onChange({ target: { value: '50' } });
  render().find(n => n.props?.label === 'Nombre d’échéances minimums (facultatif)').props.onChange({ target: { value: '4' } });
  render().find(n => n.props?.['aria-label'] === 'Périodicité').props.onChange({ target: { value: 'week' } });
  submit(); await Promise.resolve();
  expect(h.calls[0]).toMatchObject({ cashPriceMinor: 50000, creditFeeMinor: 5000, principalMinor: 55000, installmentCount: 4, installmentPeriod: 'week', repaymentBps: 750 });
});
it('rejects undisclosed fees and excessive schedules', async () => {
  completeOffer();
  render().find(n => n.props?.label === 'Frais de crédit fixes (FC)').props.onChange({ target: { value: '' } });
  submit(); await Promise.resolve(); expect(h.calls).toHaveLength(0);
  completeOffer();
  render().find(n => n.props?.label === 'Nombre d’échéances minimums (facultatif)').props.onChange({ target: { value: '121' } });
  submit(); await Promise.resolve(); expect(h.calls).toHaveLength(0);
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
const h = vi.hoisted(() => ({ slots: [] as any[], cursor: 0, calls: [] as any[], data: undefined as any, fail: false }));
vi.mock('react', async original => {
  const real = await original<typeof import('react')>();
  return { ...real,
    useState: (initial: any) => { const i = h.cursor++; if (!(i in h.slots)) h.slots[i] = initial; return [h.slots[i], (v: any) => h.slots[i] = v]; },
    useRef: (v: any) => { const i = h.cursor++; return h.slots[i] ?? (h.slots[i] = { current: v }); },
  };
});
vi.mock('./ui', () => ({ Alert: 'Alert', Button: 'Button', TextField: 'Input' }));
vi.mock('./sheet', () => ({ Sheet: 'Sheet' }));
vi.mock('./registry-ui', () => ({ Retry: 'Retry' }));
vi.mock('@/lib/api/fleet-applications', () => ({
  useFleetApplicationsQuery: () => ({ currentData: h.data, refetch: vi.fn() }),
  useReviewFleetApplicationMutation: () => [(dto: any) => ({ unwrap: async () => { h.calls.push(dto); if (h.fail) throw { data: { message: 'Indisponible' } }; } }), { isLoading: false }],
}));
import { FleetApplications } from './fleet-applications';
const nodes = (tree: any): any[] => tree == null || typeof tree === 'boolean' ? [] : Array.isArray(tree) ? tree.flatMap(nodes) : [tree, ...nodes(tree.props?.children)];
const render = (canReview = true) => { h.cursor = 0; return nodes(FleetApplications({ organizationId: 'org', canReview })); };
const button = (tree: any[], label: string) => tree.find(n => n.type === 'Button' && n.props.children === label);
beforeEach(() => {
  h.slots = []; h.calls = []; h.fail = false;
  h.data = { total: 1, page: 1, limit: 20, items: [{ id: 'a', status: 'PENDING', firstName: 'Test', lastName: 'Candidate', applicantActive: true, message: 'Présentation', createdAt: '2026-11-18' }] };
});
describe('fleet application review', () => {
  it('requires confirmation, preserves note and prevents double submission', async () => {
    button(render(), 'Accepter').props.onClick(); expect(h.calls).toHaveLength(0);
    render().find(n => n.type === 'Input').props.onChange({ target: { value: 'Bienvenue' } });
    const action = button(render(), 'Confirmer la réponse');
    action.props.onClick(); action.props.onClick(); await Promise.resolve(); await Promise.resolve();
    expect(h.calls).toEqual([{ organizationId: 'org', id: 'a', status: 'ACCEPTED', note: 'Bienvenue' }]);
  });
  it('hides actions in read-only mode or after a final decision', () => {
    expect(button(render(false), 'Accepter')).toBeUndefined();
    h.data.items[0].status = 'REJECTED'; expect(button(render(), 'Refuser')).toBeUndefined();
  });
  it('blocks acceptance of inactive applicants and retains errors for retry', async () => {
    h.data.items[0].applicantActive = false; expect(button(render(), 'Accepter').props.disabled).toBe(true);
    button(render(), 'Refuser').props.onClick(); h.fail = true;
    button(render(), 'Confirmer la réponse').props.onClick(); await Promise.resolve(); await Promise.resolve();
    expect(render()).toContain('Indisponible');
  });
});

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
const h = vi.hoisted(() => ({ error: undefined as unknown, card: {
  cardId: '0b3c4c3e-6f0e-4a57-9a43-6d2a7b0e9f11', valid: true, firstName: 'Aline', lastName: 'Kabeya', photoUrl: null,
  organization: 'Gombe', role: 'FIELD_AGENT', memberSince: '2026-11-01', identityStatus: 'approved', requirements: { photo: true, names: true, identity: true },
  organizationActive: true, eligibleRole: true, namesLocked: true, administrationManaged: true, issuanceStatus: 'ACTIVE', updatedAt: null,
} }));
vi.mock('@/lib/api/api', () => ({
  errorCode: () => null,
  useFieldCardQuery: () => ({ currentData: h.card, error: h.error, isFetching: false, refetch: vi.fn() }),
  useFieldRequestsQuery: () => ({ currentData: { items: [], page: 1, hasMore: false } }),
  useCreateFieldRequestMutation: () => [vi.fn(), { reset: vi.fn() }],
}));
vi.mock('@/components/field-activity', () => ({ FieldPageHeader: () => null }));
import { FieldCardPage } from './field-card';

describe('agent card consultation', () => {
  it('offers a correction request without any profile editor or upload field', () => {
    h.error = undefined;
    const html = renderToStaticMarkup(createElement(FieldCardPage, { organizationId: 'org' }));
    expect(html).toContain('Demander une modification');
    expect(html).not.toContain('type="file"');
    expect(html).not.toContain('Changer ma photo');
    expect(html).not.toContain('Enregistrer la photo');
  });
  it('masks a cached card after an API failure', () => {
    h.error = { status: 403 };
    const html = renderToStaticMarkup(createElement(FieldCardPage, { organizationId: 'org' }));
    expect(html).toContain('QR temporairement masqué');
    expect(html).not.toContain('QR de vérification de la carte');
    expect(html).not.toContain('Montrer ma carte');
  });
});

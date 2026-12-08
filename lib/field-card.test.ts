import { describe, expect, it } from 'vitest';
import { cardNumber, cardRoleLabel, centerSquare, fieldCardState, identityStep, verificationUrl } from './field-card';
import type { FieldAgentCard } from './api/types';

const issued: FieldAgentCard = { cardId: '0b3c4c3e-6f0e-4a57-9a43-6d2a7b0e9f11', valid: true, firstName: 'Aline', lastName: 'Kabeya', photoUrl: 'https://example.test/photo.jpg', organization: 'Équipe terrain', role: 'FIELD_AGENT', memberSince: '2026-11-01', identityStatus: 'approved', requirements: { photo: true, names: true, identity: true }, organizationActive: true, eligibleRole: true, namesLocked: true, administrationManaged: true, issuanceStatus: 'ACTIVE', updatedAt: '2026-12-08' };

describe('carte d’agent', () => {
  it('requires explicit admin activation, even when an older API reports a valid personal profile', () => {
    expect(fieldCardState(issued).kind).toBe('active');
    expect(fieldCardState({ ...issued, issuanceStatus: 'DRAFT' }).kind).toBe('awaiting');
    expect(fieldCardState({ ...issued, issuanceStatus: 'REVOKED' }).kind).toBe('suspended');
    expect(fieldCardState({ ...issued, issuanceStatus: undefined } as unknown as FieldAgentCard).kind).toBe('awaiting');
  });

  it('removes presentation after a failed revalidation or suspension', () => {
    expect(fieldCardState(issued, true).kind).toBe('unavailable');
    expect(fieldCardState({ ...issued, organizationActive: false }).kind).toBe('suspended');
    expect(fieldCardState({ ...issued, eligibleRole: false }).kind).toBe('ineligible');
    expect(fieldCardState({ ...issued, valid: false }).kind).not.toBe('active');
    expect(fieldCardState({ ...issued, cardId: null }).kind).not.toBe('active');
  });
  it.each(['not_started', 'pending', 'rejected'] as const)('shows an admin-activated card with identity status %s', identityStatus => {
    expect(fieldCardState({ ...issued, identityStatus, requirements: { ...issued.requirements, identity: false } }).kind).toBe('active');
  });
  it('construit le lien de vérification et un numéro lisible', () => {
    const id = '0b3c4c3e-6f0e-4a57-9a43-6d2a7b0e9f11';
    expect(verificationUrl('https://partenaires.zwanga.app/', id)).toBe(`https://partenaires.zwanga.app/verifier/${id}`);
    expect(cardNumber(id)).toBe('ZW-0B3C-4C3E');
  });

  it('nomme le rôle et guide chaque statut d’identité', () => {
    expect(cardRoleLabel('FIELD_AGENT')).toBe('Agent de terrain');
    expect(cardRoleLabel('DRIVER')).toBe('Chauffeur');
    expect(cardRoleLabel('FIELD_SUPERVISOR')).toBe('Superviseur terrain');
    expect(identityStep('approved').done).toBe(true);
    for (const status of ['not_started', 'pending', 'rejected'] as const) {
      expect(identityStep(status).done).toBe(false);
      expect(identityStep(status).hint).not.toBe('');
    }
  });

  it('recadre une photo au centre, en portrait comme en paysage', () => {
    expect(centerSquare(3000, 4000)).toEqual({ sx: 0, sy: 500, side: 3000 });
    expect(centerSquare(1920, 1080)).toEqual({ sx: 420, sy: 0, side: 1080 });
  });
});

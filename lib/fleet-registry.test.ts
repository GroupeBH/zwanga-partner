import { describe, expect, it } from 'vitest';
import {
  contractAmount, formatDay, formatFc, groupContracts, isUuid, normalizePlate, parseFc, registryCounts, registryState, serverMessage, termsTemplate,
} from './fleet-registry';
import { canOpen, isRegistryFleet, visibleSections } from './navigation';
import type { FeatureCode, Permission } from './domain/catalog';

describe('real fleet registry rules', () => {
  it('derives one readable state from the registry status and the open assignment', () => {
    expect(registryState({ status: 'SUBMITTED', assignmentStatus: null })).toBe('REVIEW');
    expect(registryState({ status: 'AVAILABLE', assignmentStatus: null })).toBe('AVAILABLE');
    expect(registryState({ status: 'AVAILABLE', assignmentStatus: 'PENDING' })).toBe('INVITED');
    expect(registryState({ status: 'AVAILABLE', assignmentStatus: 'ACTIVE' })).toBe('ASSIGNED');
    expect(registryState({ status: 'PAUSED', assignmentStatus: null })).toBe('PAUSED');
    expect(registryCounts([
      { status: 'SUBMITTED', assignmentStatus: null }, { status: 'AVAILABLE', assignmentStatus: 'ACTIVE' }, { status: 'AVAILABLE', assignmentStatus: 'ACTIVE' },
    ])).toEqual({ REVIEW: 1, AVAILABLE: 0, INVITED: 0, ASSIGNED: 2, PAUSED: 0 });
  });

  it('shows integer CDF minor amounts as francs and accepts only whole francs as input', () => {
    expect(formatFc('4000000')).toMatch(/^40\s000\sFC$/);
    expect(formatFc(null)).toMatch(/^0\sFC$/);
    expect(formatFc('not-a-number')).toBe('—');
    expect(parseFc('40 000')).toBe(4_000_000);
    expect(parseFc('40000')).toBe(4_000_000);
    for (const bad of ['', '0', '12,5', '-3', 'abc', '100000000000']) expect(parseFc(bad)).toBeNull();
  });

  it('describes a contract amount without inventing one for legacy contracts', () => {
    expect(contractAmount({ periodicAmountMinor: '4000000', paymentPeriod: 'WEEKLY' })).toMatch(/^40\s000\sFC par semaine$/);
    expect(contractAmount({ periodicAmountMinor: null, paymentPeriod: null })).toBe('Sans montant périodique');
    expect(termsTemplate(3_000_000, 'DAILY')).toMatch(/30\s000\sFC par jour/);
    expect(termsTemplate(3_000_000, 'DAILY').length).toBeGreaterThanOrEqual(20);
  });

  it('normalises plates like the server and validates driver identifiers', () => {
    expect(normalizePlate(' 4821 aq 01 ')).toBe('4821AQ01');
    expect(isUuid('a0000000-0000-4000-8000-000000000001')).toBe(true);
    expect(isUuid('0810000001')).toBe(false);
    expect(formatDay('2026-11-01')).toBe('1 nov. 2026');
  });

  it('groups contracts by state and keeps unknown states out of the active list', () => {
    const groups = groupContracts([{ id: 'a', status: 'ACTIVE' }, { id: 'b', status: 'PENDING' }, { id: 'c', status: 'ENDED' }, { id: 'd', status: 'CANCELLED' }, { id: 'e', status: 'ODD' }]);
    expect(groups.ACTIVE.map((c) => c.id)).toEqual(['a']);
    expect(groups.PENDING.map((c) => c.id)).toEqual(['b']);
    expect(groups.ENDED.map((c) => c.id)).toEqual(['c', 'e']);
    expect(groups.CANCELLED.map((c) => c.id)).toEqual(['d']);
  });

  it('relays the server’s own user-facing message, else a cautious fallback', () => {
    expect(serverMessage({ data: { message: 'Véhicule ou conducteur déjà affecté.' } })).toBe('Véhicule ou conducteur déjà affecté.');
    expect(serverMessage({ data: { message: ['a', 'b'] } })).toBe('a b');
    expect(serverMessage({ status: 'FETCH_ERROR' })).toMatch(/non confirmée/);
  });

  it('opens drivers for a real fleet, never the simulated map or earnings', () => {
    const real = { permissions: ['organization.read', 'vehicles.read', 'vehicles.request', 'vehicles.assign_driver', 'fleet.payments.confirm'] as Permission[], features: ['fleet.registry'] as FeatureCode[] };
    expect(isRegistryFleet(real)).toBe(true);
    expect(canOpen('chauffeurs', real)).toBe(true);
    expect(visibleSections(real)).toEqual(['vehicules', 'chauffeurs']);
    expect(canOpen('chauffeurs', { permissions: ['vehicles.read'], features: [] })).toBe(false);
    expect(canOpen('chauffeurs', { permissions: ['organization.read'], features: ['fleet.registry'] })).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { isAuthPhoneValid, isPinValid } from './auth/phone';
import { safeNextPath } from './auth/redirect';
import { translate, translateDynamic } from './i18n';
import { lifecycleIndex } from './lifecycle';
import { canOpen, visibleSections } from './navigation';

describe('isAuthPhoneValid (same rule as the mobile app)', () => {
  it.each(['0812345678', '+243812345678', '00243812345678', '243812345678'])('accepts %s', (phone) => {
    expect(isAuthPhoneValid(phone)).toBe(true);
  });
  it.each(['', '12345', '+0123456', 'abc', '08123456789012'])('rejects %s', (phone) => {
    expect(isAuthPhoneValid(phone)).toBe(false);
  });
  it('checks a 4-digit PIN', () => {
    expect(isPinValid('0420')).toBe(true);
    expect(isPinValid('42')).toBe(false);
  });
});

describe('safeNextPath', () => {
  it('keeps internal portal destinations', () => {
    expect(safeNextPath('/organisations/nouvelle')).toBe('/organisations/nouvelle');
    expect(safeNextPath('/o/abc/filleuls')).toBe('/o/abc/filleuls');
  });
  it('keeps the activity chosen on the home page', () => {
    const suite = new URLSearchParams('suite=%2Forganisations%2Fnouvelle%3Ftype%3DFLEET_OWNER').get('suite');
    expect(safeNextPath(suite)).toBe('/organisations/nouvelle?type=FLEET_OWNER');
  });
  it.each(['https://evil.example', '//evil.example', '/\\evil.example', '/api/auth/logout', '/organisationsX', null])(
    'falls back for %s',
    (value) => {
      expect(safeNextPath(value)).toBe('/organisations');
    },
  );
});

describe('i18n', () => {
  it('falls back to French when a translation is missing', () => {
    expect(translate('ln', 'login.title')).toBe('Connexion');
    expect(translate('fr', 'dashboard.hello', { name: 'Ada' })).toBe('Bonjour Ada');
    expect(translateDynamic('sw', 'status.ACTIVE')).toBe('Actif');
    expect(translateDynamic('fr', 'status.UNKNOWN')).toBe('status.UNKNOWN');
  });
});

describe('navigation (§10.4)', () => {
  it('shows only the sections allowed by the API', () => {
    expect(visibleSections({ permissions: ['referrals.read', 'earnings.read'] })).toEqual(['filleuls', 'gains']);
    expect(canOpen('retirer', { permissions: ['earnings.read'] })).toBe(false);
    expect(canOpen('gains', { permissions: ['fleet_earnings.read'] })).toBe(true);
    expect(visibleSections({ permissions: ['recruits.read_own', 'issues.create'] })).toEqual(['terrain', 'rapports', 'zones', 'parrainage', 'carte', 'equipe']);
    // Un superviseur voit « Mon équipe », qui remplace la liste « Membres ».
    expect(visibleSections({ permissions: ['recruits.read_team', 'organization.members.read'] })).toEqual(['terrain', 'rapports', 'zones', 'parrainage', 'carte', 'equipe']);
  });
});

describe('lifecycle', () => {
  it('places each status in the numbered steps', () => {
    expect(lifecycleIndex('PROSPECT')).toBe(0);
    expect(lifecycleIndex('DOCUMENTS_REQUIRED')).toBe(1);
    expect(lifecycleIndex('ACTIVE')).toBe(4);
    expect(lifecycleIndex('SUSPENDED')).toBeNull();
  });
});

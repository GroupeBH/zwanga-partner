import { describe, expect, it } from 'vitest';
import { isTrustedMutation } from './csrf';
import { normalizeBackendPath } from './proxy-rules';
import { jwtLifetimeSeconds } from './session';

describe('normalizeBackendPath', () => {
  it('only lets the partners API through', () => {
    expect(normalizeBackendPath(['partners', 'me', 'organizations'])).toBe('partners/me/organizations');
    expect(normalizeBackendPath(['users', 'me'])).toBeNull();
    expect(normalizeBackendPath(['admin', 'users'])).toBeNull();
    expect(normalizeBackendPath(['auth', 'login'])).toBeNull();
  });

  it('opens only the messaging routes needed to write to a referral', () => {
    const id = '22222222-2222-4222-8222-222222222222';
    expect(normalizeBackendPath(['conversations', 'direct'], 'POST')).toBe('conversations/direct');
    expect(normalizeBackendPath(['conversations', id, 'messages'], 'POST')).toBe(`conversations/${id}/messages`);
    expect(normalizeBackendPath(['conversations', id, 'messages', 'page'], 'GET')).toBe(`conversations/${id}/messages/page`);
    expect(normalizeBackendPath(['conversations'], 'GET')).toBeNull();
    expect(normalizeBackendPath(['conversations', 'direct'], 'GET')).toBeNull();
    expect(normalizeBackendPath(['conversations', id], 'DELETE')).toBeNull();
    expect(normalizeBackendPath(['conversations', id, 'participants'], 'POST')).toBeNull();
    expect(normalizeBackendPath(['conversations', 'messages', id], 'DELETE')).toBeNull();
  });

  it('reads the referral link but never writes the account through the relay', () => {
    expect(normalizeBackendPath(['referrals', 'me'], 'GET')).toBe('referrals/me');
    expect(normalizeBackendPath(['referrals', 'me'], 'POST')).toBeNull();
    expect(normalizeBackendPath(['referrals', 'me', 'withdrawals'], 'POST')).toBeNull();
    // Photo et noms passent par /api/profile, qui filtre les champs (jamais le téléphone).
    expect(normalizeBackendPath(['users', 'me'], 'PUT')).toBeNull();
    expect(normalizeBackendPath(['users', 'me'], 'GET')).toBeNull();
  });

  it('rejects traversal and encoded separators', () => {
    expect(normalizeBackendPath(['partners', '..', 'admin'])).toBeNull();
    expect(normalizeBackendPath(['partners', '%2e%2e'])).toBeNull();
    expect(normalizeBackendPath(['partners', 'a\\b'])).toBeNull();
    expect(normalizeBackendPath(['partners', ''])).toBeNull();
    expect(normalizeBackendPath([])).toBeNull();
  });
});

describe('isTrustedMutation', () => {
  const request = (method: string, headers: Record<string, string> = {}) =>
    new Request('https://partners.zwanga.cd/api/backend/partners/organizations', { method, headers });

  it('lets reads through', () => {
    expect(isTrustedMutation(request('GET'))).toBe(true);
  });

  it('requires the anti-CSRF header on writes', () => {
    expect(isTrustedMutation(request('POST'))).toBe(false);
    expect(isTrustedMutation(request('POST', { 'x-zp-csrf': '1' }))).toBe(true);
  });

  it('rejects a write coming from another site', () => {
    expect(isTrustedMutation(request('POST', { 'x-zp-csrf': '1', origin: 'https://evil.example' }))).toBe(false);
    expect(isTrustedMutation(request('POST', { 'x-zp-csrf': '1', origin: 'https://partners.zwanga.cd' }))).toBe(true);
  });
});

describe('jwtLifetimeSeconds', () => {
  it('reads exp without trusting the token', () => {
    const now = Date.UTC(2026, 10, 2);
    const payload = Buffer.from(JSON.stringify({ exp: now / 1000 + 3600 })).toString('base64url');
    expect(jwtLifetimeSeconds(`h.${payload}.s`, now)).toBe(3600);
    expect(jwtLifetimeSeconds('demo-at.opaque', now)).toBe(86400);
  });
});

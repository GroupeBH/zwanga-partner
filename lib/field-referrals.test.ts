import { describe, expect, it } from 'vitest';
import { formatEarned, formatTokens, referralName, referralStatus, whatsappGreeting, whatsappLink } from './field-referrals';

const base = { driverStatus: 'active', identityStatus: 'approved', completedTrips: 0 } as const;

describe('filleuls', () => {
  it('distingue conducteur confirmé, conducteur actif, parcours en cours et passager', () => {
    expect(referralStatus(base).label).toBe('Conducteur confirmé');
    expect(referralStatus({ ...base, completedTrips: 4 }).label).toBe('Conducteur actif');
    expect(referralStatus({ ...base, driverStatus: 'identity_required', identityStatus: 'rejected' }).label).toBe('Identité refusée');
    expect(referralStatus({ ...base, driverStatus: 'identity_required', identityStatus: 'not_started' }).label).toBe('Identité à vérifier');
    expect(referralStatus({ ...base, driverStatus: 'not_requested' }).label).toBe('Passager');
    // Un compte suspendu n'est jamais présenté comme actif, même avec des trajets.
    expect(referralStatus({ ...base, driverStatus: 'restricted', completedTrips: 9 }).label).toBe('Compte indisponible');
  });

  it('affiche les noms abrégés et les gains', () => {
    expect(referralName({ firstName: 'Grâce', lastNameInitial: 'K.' })).toBe('Grâce K.');
    expect(referralName({ firstName: '', lastNameInitial: '' })).toBe('Filleul Zwanga');
    expect(formatTokens(1)).toBe('1 jeton');
    expect(formatTokens(12.5)).toBe('12,5 jetons');
    expect(formatEarned({ rewardCount: 0, earnedTokens: 0, pendingTokens: 0, releasedTokens: 0, reversedTokens: 0, earnedAmount: 0, currency: null })).toBeNull();
  });

  it('construit un lien WhatsApp avec le message encodé et refuse un numéro douteux', () => {
    expect(whatsappLink('243812345678', 'Bonjour Grâce, c’est Aline & co ?')).toBe(`https://wa.me/243812345678?text=${encodeURIComponent('Bonjour Grâce, c’est Aline & co ?')}`);
    expect(whatsappLink('243812345678', '   ')).toBe('https://wa.me/243812345678');
    for (const number of ['', '+243812345678', '0812345678', '1234', '243812345678?text=x', 'javascript:alert(1)']) expect(whatsappLink(number, 'Bonjour')).toBeNull();
  });

  it('prépare un premier message au nom de l’agent', () => {
    expect(whatsappGreeting('Grâce', 'Aline')).toBe('Bonjour Grâce, c’est Aline, de l’équipe terrain Zwanga.');
    expect(whatsappGreeting(null, ' ')).toBe('Bonjour, c’est votre agent, de l’équipe terrain Zwanga.');
  });
});

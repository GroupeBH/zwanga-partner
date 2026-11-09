import { describe, expect, it } from 'vitest';
import { matchesLead } from './field-workspace';

const lead = { firstName: 'Grâce', lastName: 'Kasongo', phone: '+243812345678', city: 'Lingwala' };

describe('recherche de conducteur', () => {
  it('ignore les accents, la casse et l’ordre des mots', () => {
    expect(matchesLead(lead, 'grace')).toBe(true);
    expect(matchesLead(lead, 'KASONGO gr')).toBe(true);
    expect(matchesLead(lead, 'lingwala')).toBe(true);
    expect(matchesLead(lead, 'Mbala')).toBe(false);
  });

  it('retrouve un numéro saisi avec ou sans espaces', () => {
    expect(matchesLead(lead, '0812345678')).toBe(true);
    expect(matchesLead(lead, '0999')).toBe(false);
    expect(matchesLead(lead, '812 345 678')).toBe(true);
    expect(matchesLead(lead, '345678')).toBe(true);
    expect(matchesLead(lead, '  ')).toBe(true);
  });
});

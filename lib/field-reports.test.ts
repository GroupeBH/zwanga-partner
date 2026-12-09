import { describe, expect, it } from 'vitest';
import {
  EMPTY_DRAFT, addDays, canEdit, dayName, draftFrom, draftProblem, kinshasaDay, missingDays, moment, readDraft, reportTitle, sameContent, stamp,
} from './field-reports';

const TODAY = '2026-12-09';

describe('rapports terrain', () => {
  it('calcule le jour à Kinshasa (UTC+1), pas en UTC', () => {
    expect(kinshasaDay(new Date('2026-12-08T23:30:00Z'))).toBe('2026-12-09');
    expect(kinshasaDay(new Date('2026-12-08T22:30:00Z'))).toBe('2026-12-08');
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
  });

  it('laisse modifier un rapport jusqu’à 7 jours après sa date', () => {
    expect(canEdit({ reportDate: '2026-12-02' }, TODAY)).toBe(true);
    expect(canEdit({ reportDate: '2026-12-01' }, TODAY)).toBe(false);
    // La date limite du serveur prime sur le calcul local.
    expect(canEdit({ reportDate: '2026-12-08', editableUntil: '2026-12-08' }, TODAY)).toBe(false);
  });

  it('propose de rattraper les seuls jours de l’agent encore modifiables', () => {
    const reports = [
      { agentId: 'moi', reportDate: '2026-12-08' },
      { agentId: 'moi', reportDate: '2026-12-05' },
      { agentId: 'collegue', reportDate: '2026-12-07' },
      { agentId: 'moi', reportDate: '2026-11-20' },
    ];
    expect(missingDays(reports, 'moi', TODAY)).toEqual(['2026-12-07', '2026-12-06', '2026-12-04', '2026-12-03', '2026-12-02']);
  });

  it('nomme les jours comme un agent les dit', () => {
    expect(dayName(TODAY, TODAY)).toBe('aujourd’hui');
    expect(dayName('2026-12-08', TODAY)).toBe('hier');
    expect(dayName('2026-12-07', TODAY)).toBe('lundi 7 décembre');
    expect(reportTitle(TODAY, TODAY)).toBe('Rapport du jour');
    expect(reportTitle('2026-12-08', TODAY)).toBe('Rapport d’hier');
    expect(reportTitle('2026-12-05', TODAY)).toBe('Rapport du samedi 5 décembre');
  });

  it('affiche seulement la dernière modification, avec son heure à Kinshasa', () => {
    const now = new Date('2026-12-09T10:00:00Z');
    expect(moment('2026-12-09T08:05:00Z', now)).toBe('aujourd’hui à 09:05');
    expect(moment('2026-12-08T17:05:00Z', now)).toBe('hier à 18:05');
    expect(moment('2026-12-03T17:05:00Z', now)).toBe('le 3 déc. à 18:05');
    const sent = { updatedAt: '2026-12-08T17:05:00Z', createdAt: '2026-12-08T17:05:00Z', modifiedAt: null };
    expect(stamp(sent, now)).toBe('Envoyé hier à 18:05');
    expect(stamp({ ...sent, modifiedAt: '2026-12-09T08:05:00Z' }, now)).toBe('Modifié aujourd’hui à 09:05');
    expect(stamp({ updatedAt: '2026-12-08T17:05:00Z' }, now)).toBe('Enregistré hier à 18:05');
  });

  it('compare et valide le brouillon comme le serveur', () => {
    const saved = draftFrom({ contactsCount: 4, zone: 'Gombe', summary: 'Quatre conducteurs rencontrés.', obstacles: null });
    expect(sameContent(saved, { ...saved, summary: '  Quatre conducteurs rencontrés.  ', contactsCount: '04' })).toBe(true);
    expect(sameContent(saved, { ...saved, obstacles: 'Pluie' })).toBe(false);
    expect(draftProblem(EMPTY_DRAFT)).toBe('summary');
    expect(draftProblem({ ...saved, contactsCount: '' })).toBe('contacts');
    expect(draftProblem({ ...saved, summary: '   court   ' })).toBe('summary');
    expect(draftProblem(saved)).toBeNull();
  });

  it('ignore un brouillon illisible', () => {
    expect(readDraft(JSON.stringify({ contactsCount: '3', zone: '', summary: 'Texte du brouillon', obstacles: '' }))?.summary).toBe('Texte du brouillon');
    expect(readDraft('{"contactsCount":3}')).toBeNull();
    expect(readDraft('pas du json')).toBeNull();
    expect(readDraft(null)).toBeNull();
  });
});

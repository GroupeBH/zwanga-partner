import { describe, expect, it } from 'vitest';
import { capacity, exclusionText, gsmFriendly, hasLink, previewSms, renderSms, smsErrorText, smsLength, unicodeChars } from './field-sms';

const PREFIX = 'Grace (agent Zwanga) : ';
const SUFFIX = ' Stop SMS: https://zwanga.app/s/Ab3dE9xK';

describe('longueur des SMS (mêmes règles que le serveur)', () => {
  it.each([
    ['', 0],
    ['hello', 1],
    ['éèà€', 1],
    ['🚗'.repeat(40), 2],
    ['ê' + 'a'.repeat(70), 2],
    ['^'.repeat(81), 2],
    ['a'.repeat(160), 1],
    ['a'.repeat(161), 2],
  ])('%j compte %i SMS', (text, segments) => {
    expect(smsLength(text).segments).toBe(segments);
  });

  it('donne la capacité de deux SMS selon l’encodage', () => {
    expect(capacity('gsm', 2)).toBe(306);
    expect(capacity('unicode', 2)).toBe(134);
    expect(capacity('gsm', 1)).toBe(160);
  });

  it('insère le prénom comme le serveur, et l’omet proprement sans prénom', () => {
    expect(renderSms('Bonjour {prenom}, à bientôt !', 'Jean Paul', ' Stop')).toBe('Bonjour Jean, à bientôt! Stop');
    expect(renderSms('Bonjour {prenom}, à bientôt', null, ' Stop')).toBe('Bonjour, à bientôt Stop');
  });

  it('retire seulement les accents absents de l’alphabet SMS', () => {
    expect(gsmFriendly('Grâce Bénédicte François Ç')).toBe('Grace Bénédicte Francois Ç');
    expect(unicodeChars('Être prêt 🚗 é')).toEqual(['Ê', 'ê', '🚗']);
  });
});

describe('contrôle du message', () => {
  it.each(['www.exemple.com', 'https://x.y', 'bit.ly/abc', 'Ouvrez zwanga.app', 'wa.me/243'])('refuse le lien %j', (text) => {
    expect(hasLink(text)).toBe(true);
  });
  it.each(['Rendez-vous à 8h.', 'Prix : 5.000 FC', 'Bonjour.Me voici', 'Merci !'])('accepte %j', (text) => {
    expect(hasLink(text)).toBe(false);
  });

  it('prévisualise le SMS du premier filleul et compte pour le prénom le plus long', () => {
    const preview = previewSms({ prefix: PREFIX, message: 'Bonjour {prenom} !', suffix: SUFFIX, names: ['Al', 'Bienvenu'], maxSegments: 2 });
    expect(preview.sample).toBe(`${PREFIX}Bonjour Al!${SUFFIX}`);
    expect(preview).toMatchObject({ segments: 1, total: 2, encoding: 'gsm', problem: null });
    expect(preview.remaining).toBe(306 - `${PREFIX}Bonjour Bienvenu!${SUFFIX}`.length);
  });

  it('signale message vide, accolades inconnues, liens et longueur', () => {
    const check = (message: string, names: string[] = ['Al']) => previewSms({ prefix: PREFIX, message, suffix: SUFFIX, names, maxSegments: 2 }).problem;
    expect(check('   ')).toBe('empty');
    expect(check('Bonjour {nom}')).toBe('placeholder');
    expect(check('Voir www.site.cd')).toBe('link');
    expect(check('a'.repeat(260))).toBe('tooLong');
    expect(check('ê' + 'a'.repeat(60) + ' {prenom}', ['Al'])).toBe(null);
    expect(check('ê' + 'a'.repeat(60) + ' {prenom}', ['Bienvenu-Emmanuel'])).toBe('tooLong');
  });

  it('traduit les codes du serveur sans afficher son texte', () => {
    expect(smsErrorText('SMS_FIELD_DAILY_LIMIT', { remainingToday: 4 })).toContain('encore envoyer 4 SMS');
    expect(smsErrorText('SMS_FIELD_DAILY_LIMIT', { remainingToday: 0 })).toContain('atteint');
    expect(smsErrorText('SMS_DISABLED')).toContain('pas encore activé');
    expect(smsErrorText(null)).toContain('ne partira qu’une fois');
  });

  it('accorde le motif d’exclusion avec le nombre de filleuls', () => {
    expect(exclusionText('frequencyCap', 1)).toBe('1 filleul déjà contacté par SMS ces derniers jours');
    expect(exclusionText('frequencyCap', 4)).toBe('4 filleuls déjà contactés par SMS ces derniers jours');
    expect(exclusionText('optedOut', 2)).toBe('2 filleuls ayant refusé les SMS de Zwanga');
    expect(exclusionText('noPhone', 1)).toBe('1 filleul sans numéro de téléphone');
  });
});

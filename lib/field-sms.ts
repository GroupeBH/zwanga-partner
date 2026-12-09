import type { FieldSmsExclusion, FieldSmsStatus } from './api/types';

/**
 * Mêmes règles que le serveur (zwanga-backend sms.policy / field-sms.service) : le compteur
 * affiché à l'agent correspond à ce que Zwanga facturera et acceptera.
 */
export const GSM_BASIC =
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà';
export const GSM_EXTENDED = '^{}\\[~]|€\f';
const GSM = GSM_BASIC + GSM_EXTENDED;

/** Lien de désinscription d'exemple quand le serveur n'en donne pas : même longueur que le vrai. */
export const DEFAULT_SUFFIX = ' Stop SMS: https://zwanga.app/s/Ab3dE9xK';

export function smsLength(text: string) {
  let units = 0;
  let unicode = false;
  for (const char of text) {
    if (GSM_BASIC.includes(char)) units++;
    else if (GSM_EXTENDED.includes(char)) units += 2;
    else unicode = true;
  }
  if (unicode) units = text.length;
  const single = unicode ? 70 : 160;
  const multi = unicode ? 67 : 153;
  let segments = Math.ceil(units / multi);
  if (units <= single) segments = units === 0 ? 0 : 1;
  return { encoding: unicode ? ('unicode' as const) : ('gsm' as const), units, segments };
}

/** Capacité de `segments` SMS : 306 caractères simples sur deux SMS, 134 avec accents spéciaux ou émojis. */
export function capacity(encoding: 'gsm' | 'unicode', segments: number): number {
  const gsm = encoding === 'gsm';
  if (segments <= 1) return gsm ? 160 : 70;
  return (gsm ? 153 : 67) * segments;
}

export function renderSms(message: string, firstName: string | null, suffix: string): string {
  let name = '';
  for (const char of (firstName ?? '').trim().split(/\s+/u)[0]) {
    if (name.length + char.length > 20) break;
    name += char;
  }
  return (
    message
      .replace(/\s*\{prenom\}/gi, (match) => (name ? match.replace(/\{prenom\}/i, () => name) : ''))
      .replace(/\s+([,.;!?])/g, '$1')
      .trimEnd() + suffix
  );
}

/** « â », « ç », « ê »… deviennent « a », « c », « e » : le SMS reste à 160 caractères au lieu de 70. */
export function gsmFriendly(value: string): string {
  let out = '';
  for (const char of value) {
    if (GSM.includes(char)) {
      out += char;
      continue;
    }
    const plain = char.normalize('NFD').replace(/[̀-ͯ]/g, '');
    out += plain && [...plain].every((c) => GSM.includes(c)) ? plain : char;
  }
  return out;
}

/** Caractères du message qui obligent l'encodage Unicode (sans doublon, dans l'ordre). */
export const unicodeChars = (message: string) => [...new Set([...message].filter((char) => !GSM.includes(char)))];

const LINK_TLDS = ['com', 'net', 'org', 'cd', 'app', 'io', 'me', 'ly', 'co', 'info', 'biz', 'xyz', 'link', 'site', 'online', 'top', 'click', 'fr', 'be', 'africa', 'store', 'shop', 'live', 'gl', 'gle', 'tk'];
const LINKS = [/\b[A-Za-z][\w+.-]*:\/\//, /\b[wW]{3}\./, new RegExp(String.raw`\b[\w-]+\.(?:${LINK_TLDS.join('|')})\b`)];
export const hasLink = (message: string) => LINKS.some((link) => link.test(message));

export type MessageProblem = 'empty' | 'placeholder' | 'link' | 'tooLong' | null;

export interface SmsPreview {
  /** Texte reçu par le premier filleul choisi, lien de désinscription compris. */
  readonly sample: string;
  /** SMS par filleul pour le prénom le plus long de la sélection. */
  readonly segments: number;
  /** SMS au total, tous filleuls choisis. */
  readonly total: number;
  readonly encoding: 'gsm' | 'unicode';
  /** Caractères encore disponibles avant de dépasser la limite, pour le prénom le plus long. */
  readonly remaining: number;
  readonly problem: MessageProblem;
}

export function previewSms(input: { prefix: string; message: string; suffix: string | null; names: readonly (string | null)[]; maxSegments: number }): SmsPreview {
  const suffix = input.suffix ?? DEFAULT_SUFFIX;
  const message = input.message.replace(/\r\n?/g, '\n').trim();
  const text = input.prefix + message;
  const names = input.names.length ? input.names.map((name) => (name ? gsmFriendly(name) : null)) : [null];
  let worst = smsLength(renderSms(text, names[0], suffix));
  let total = 0;
  for (const name of names) {
    const length = smsLength(renderSms(text, name, suffix));
    total += length.segments;
    if (length.segments > worst.segments || (length.segments === worst.segments && length.units > worst.units)) worst = length;
  }
  let problem: MessageProblem = null;
  if (!message) problem = 'empty';
  else if (/[{}]/.test(message.replace(/\{prenom\}/gi, ''))) problem = 'placeholder';
  else if (hasLink(message)) problem = 'link';
  else if (worst.segments > input.maxSegments) problem = 'tooLong';
  return {
    sample: renderSms(text, names[0], suffix),
    segments: worst.segments,
    total,
    encoding: worst.encoding,
    remaining: capacity(worst.encoding, input.maxSegments) - worst.units,
    problem,
  };
}

export const PROBLEM_TEXT: Record<Exclude<MessageProblem, null>, string> = {
  empty: 'Écrivez votre message.',
  placeholder: 'Seul {prenom} est accepté entre accolades.',
  link: 'Les liens ne sont pas autorisés dans un SMS d’agent.',
  tooLong: 'Message trop long : raccourcissez-le.',
};

const EXCLUSION_TEXT: Record<FieldSmsExclusion, (s: '' | 's') => string> = {
  frequencyCap: (s) => `déjà contacté${s} par SMS ces derniers jours`,
  optedOut: () => 'ayant refusé les SMS de Zwanga',
  unverifiedPhone: () => 'dont le numéro n’est pas encore vérifié',
  noPhone: () => 'sans numéro de téléphone',
  invalidPhone: () => 'dont le numéro est invalide',
  inactiveAccount: () => 'dont le compte est suspendu ou fermé',
  notReferral: () => 'ne faisant plus partie de vos filleuls',
  duplicates: () => 'partageant le numéro d’un autre filleul',
};

/** « 1 filleul déjà contacté… », « 4 filleuls déjà contactés… » : l’accord suit le nombre. */
export function exclusionText(reason: FieldSmsExclusion, count: number): string {
  const s = count > 1 ? 's' : '';
  return `${count} filleul${s} ${EXCLUSION_TEXT[reason](s)}`;
}

/** Messages du portail pour les codes métier du serveur : le texte du backend n'est jamais affiché. */
export function smsErrorText(code: string | null, status?: Pick<FieldSmsStatus, 'remainingToday'>): string {
  switch (code) {
    case 'SMS_DISABLED':
    case 'SMS_NOT_CONFIGURED': return 'L’envoi de SMS n’est pas encore activé par Zwanga.';
    case 'SMS_FIELD_DAILY_LIMIT': return status && status.remainingToday > 0
      ? `Limite du jour : vous pouvez encore envoyer ${status.remainingToday} SMS aujourd’hui. Réduisez la sélection.`
      : 'Vous avez atteint votre limite de SMS pour aujourd’hui. Réessayez demain.';
    case 'SMS_MESSAGE_TOO_LONG': return 'Avec le prénom de certains filleuls, le message dépasse la longueur autorisée. Raccourcissez-le.';
    case 'SMS_LINKS_FORBIDDEN': return PROBLEM_TEXT.link;
    case 'SMS_UNKNOWN_PLACEHOLDER': return PROBLEM_TEXT.placeholder;
    case 'SMS_INVALID_MESSAGE': return PROBLEM_TEXT.empty;
    case 'SMS_FORBIDDEN': return 'Votre espace doit être actif pour envoyer des SMS.';
    case 'SMS_RATE_LIMITED': return 'Trop d’envois rapprochés. Patientez une minute.';
    case 'SMS_IDEMPOTENCY_CONFLICT': return 'Cet envoi a déjà été traité. Fermez puis rouvrez la fenêtre.';
    default: return 'Le SMS n’a pas pu être envoyé. Vérifiez votre connexion puis réessayez : il ne partira qu’une fois.';
  }
}

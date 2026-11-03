import fr from './messages/fr.json';
import ln from './messages/ln.json';
import sw from './messages/sw.json';

/**
 * §10.2 — français au lancement ; lingala et swahili avant la phase 2.
 * Une clé absente d'une traduction retombe sur le français : un écran n'est jamais vide.
 */
export const LOCALES = ['fr', 'ln', 'sw'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'fr';
export const LOCALE_COOKIE = 'zp_locale';

export const LOCALE_LABELS: Record<Locale, string> = { fr: 'Français', ln: 'Lingála', sw: 'Kiswahili' };

type Leaves<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

export type Messages = typeof fr;
export type MessageKey = Leaves<Messages>;

type Dictionary = { [key: string]: string | Dictionary };

const TRANSLATIONS: Record<Locale, Dictionary> = { fr, ln, sw };

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

function lookup(dictionary: Dictionary, key: string): string | undefined {
  let node: string | Dictionary | undefined = dictionary;
  for (const part of key.split('.')) {
    if (typeof node !== 'object') return undefined;
    node = node[part];
  }
  return typeof node === 'string' ? node : undefined;
}

export function translate(locale: Locale, key: MessageKey, vars?: Record<string, string | number>): string {
  const template = lookup(TRANSLATIONS[locale], key) ?? lookup(fr, key) ?? key;
  return vars ? template.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`)) : template;
}

/** Clés dynamiques (statuts, rôles…) : vérifiées à l'exécution, repli sur la clé brute. */
export function translateDynamic(locale: Locale, key: string): string {
  return lookup(TRANSLATIONS[locale], key) ?? lookup(fr, key) ?? key;
}

/**
 * Montants en unités mineures entières (bigint) avec code devise ISO 4217.
 * Jamais de float : chaque division passe par un mode d'arrondi explicite (§8.2, §13.1).
 */

export const CURRENCIES = {
  CDF: { exponent: 2 },
  USD: { exponent: 2 },
} as const;

export type CurrencyCode = keyof typeof CURRENCIES;

export type RoundingMode = 'HALF_UP' | 'HALF_EVEN' | 'DOWN' | 'UP';

export interface Money {
  readonly amountMinor: bigint;
  readonly currency: CurrencyCode;
}

/** Politique d'arrondi versionnée : la version est conservée avec chaque calcul. */
export interface RoundingPolicy {
  readonly version: string;
  readonly modes: Readonly<Record<CurrencyCode, RoundingMode>>;
}

export const ROUNDING_POLICIES: Readonly<Record<string, RoundingPolicy>> = {
  'rounding.v1': {
    version: 'rounding.v1',
    modes: { CDF: 'HALF_UP', USD: 'HALF_UP' },
  },
};

export const CURRENT_ROUNDING_POLICY = ROUNDING_POLICIES['rounding.v1'];

export class CurrencyMismatchError extends Error {
  constructor(left: CurrencyCode, right: CurrencyCode) {
    super(`Devises incompatibles : ${left} et ${right} (aucune conversion implicite)`);
    this.name = 'CurrencyMismatchError';
  }
}

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && Object.hasOwn(CURRENCIES, value);
}

export function money(amountMinor: bigint | number, currency: CurrencyCode): Money {
  if (typeof amountMinor === 'number' && !Number.isSafeInteger(amountMinor)) {
    throw new RangeError(`Montant mineur non entier ou hors limites : ${amountMinor}`);
  }
  if (!isCurrencyCode(currency)) {
    throw new RangeError(`Devise inconnue : ${String(currency)}`);
  }
  return Object.freeze({ amountMinor: BigInt(amountMinor), currency });
}

export function zero(currency: CurrencyCode): Money {
  return money(0n, currency);
}

interface ParsedDecimal {
  readonly digits: bigint;
  readonly scale: number;
}

function parseDecimal(value: string): ParsedDecimal {
  const match = /^(-)?(\d+)(?:\.(\d+))?$/.exec(value.trim());
  if (!match) throw new RangeError(`Décimal invalide : "${value}"`);
  const [, sign, whole, fraction = ''] = match;
  const digits = BigInt(whole + fraction) * (sign ? -1n : 1n);
  return { digits, scale: fraction.length };
}

/** "5000" ou "2.50" vers unités mineures ; refuse plus de décimales que la devise n'en a. */
export function fromMajor(value: string, currency: CurrencyCode): Money {
  const { exponent } = CURRENCIES[currency];
  const { digits, scale } = parseDecimal(value);
  if (scale > exponent) {
    throw new RangeError(`${currency} n'accepte que ${exponent} décimales : "${value}"`);
  }
  return money(digits * 10n ** BigInt(exponent - scale), currency);
}

export function toMajorString(m: Money): string {
  const { exponent } = CURRENCIES[m.currency];
  const negative = m.amountMinor < 0n;
  const abs = negative ? -m.amountMinor : m.amountMinor;
  const base = 10n ** BigInt(exponent);
  const whole = (abs / base).toString();
  const fraction = exponent > 0 ? '.' + (abs % base).toString().padStart(exponent, '0') : '';
  return `${negative ? '-' : ''}${whole}${fraction}`;
}

function assertSameCurrency(a: Money, b: Money): void {
  if (a.currency !== b.currency) throw new CurrencyMismatchError(a.currency, b.currency);
}

export function add(a: Money, b: Money): Money {
  assertSameCurrency(a, b);
  return money(a.amountMinor + b.amountMinor, a.currency);
}

export function subtract(a: Money, b: Money): Money {
  assertSameCurrency(a, b);
  return money(a.amountMinor - b.amountMinor, a.currency);
}

export function negate(m: Money): Money {
  return money(-m.amountMinor, m.currency);
}

export function compare(a: Money, b: Money): -1 | 0 | 1 {
  assertSameCurrency(a, b);
  return a.amountMinor === b.amountMinor ? 0 : a.amountMinor < b.amountMinor ? -1 : 1;
}

export function sum(items: readonly Money[], currency: CurrencyCode): Money {
  return items.reduce((total, item) => add(total, item), zero(currency));
}

/** Division entière avec arrondi explicite ; gère les signes sans dépendre de la troncature JS. */
export function divideRounded(numerator: bigint, denominator: bigint, mode: RoundingMode): bigint {
  if (denominator === 0n) throw new RangeError('Division par zéro');
  const negative = numerator < 0n !== denominator < 0n;
  const n = numerator < 0n ? -numerator : numerator;
  const d = denominator < 0n ? -denominator : denominator;
  let quotient = n / d;
  const remainder = n % d;
  if (remainder !== 0n) {
    const twice = remainder * 2n;
    const roundAway =
      mode === 'UP' ||
      (mode === 'HALF_UP' && twice >= d) ||
      (mode === 'HALF_EVEN' && (twice > d || (twice === d && quotient % 2n === 1n)));
    if (roundAway) quotient += 1n;
  }
  return negative ? -quotient : quotient;
}

export const BASIS_POINTS_PER_UNIT = 10_000n;

/** Pourcentage exprimé en points de base (1 % = 100 bps, 10 % = 1000 bps). */
export function applyBasisPoints(m: Money, basisPoints: number, mode: RoundingMode): Money {
  if (!Number.isSafeInteger(basisPoints)) {
    throw new RangeError(`Points de base non entiers : ${basisPoints}`);
  }
  return money(
    divideRounded(m.amountMinor * BigInt(basisPoints), BASIS_POINTS_PER_UNIT, mode),
    m.currency,
  );
}

/**
 * Répartit un montant selon des poids (méthode du plus fort reste).
 * La somme des parts est toujours exactement égale au montant d'origine.
 */
export function allocate(m: Money, weights: readonly number[]): Money[] {
  if (weights.length === 0) throw new RangeError('Aucun poids fourni');
  if (weights.some((w) => !Number.isSafeInteger(w) || w < 0)) {
    throw new RangeError('Les poids doivent être des entiers positifs');
  }
  const total = weights.reduce((acc, w) => acc + BigInt(w), 0n);
  if (total === 0n) throw new RangeError('La somme des poids est nulle');

  const negative = m.amountMinor < 0n;
  const amount = negative ? -m.amountMinor : m.amountMinor;
  const shares = weights.map((w) => (amount * BigInt(w)) / total);
  const remainders = weights.map((w, index) => ({
    index,
    remainder: (amount * BigInt(w)) % total,
  }));
  let leftover = amount - shares.reduce((acc, s) => acc + s, 0n);
  remainders.sort((a, b) =>
    a.remainder === b.remainder ? a.index - b.index : a.remainder > b.remainder ? -1 : 1,
  );
  for (const { index } of remainders) {
    if (leftover === 0n) break;
    shares[index] += 1n;
    leftover -= 1n;
  }
  return shares.map((s) => money(negative ? -s : s, m.currency));
}

/** Taux de change tracé (source et date), jamais appliqué implicitement (§8.2). */
export interface ExchangeRate {
  readonly base: CurrencyCode;
  readonly quote: CurrencyCode;
  /** Décimal : 1 unité de base = `rate` unités de la devise de cotation. */
  readonly rate: string;
  readonly source: string;
  readonly effectiveDate: string;
}

export function convert(m: Money, rate: ExchangeRate, mode: RoundingMode): Money {
  if (m.currency !== rate.base) throw new CurrencyMismatchError(m.currency, rate.base);
  const { digits, scale } = parseDecimal(rate.rate);
  if (digits <= 0n) throw new RangeError(`Taux invalide : ${rate.rate}`);
  const fromExp = CURRENCIES[rate.base].exponent;
  const toExp = CURRENCIES[rate.quote].exponent;
  const numerator = m.amountMinor * digits * 10n ** BigInt(toExp);
  const denominator = 10n ** BigInt(scale + fromExp);
  return money(divideRounded(numerator, denominator, mode), rate.quote);
}

/** Affichage localisé, toujours avec la devise (§10.2). */
export function formatMoney(m: Money, locale = 'fr-CD'): string {
  const { exponent } = CURRENCIES[m.currency];
  const formatter = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: m.currency,
    minimumFractionDigits: m.amountMinor % 10n ** BigInt(exponent) === 0n ? 0 : exponent,
    maximumFractionDigits: exponent,
  });
  // Intl accepte une chaîne décimale exacte, ce qui évite tout passage par un float.
  return formatter.format(toMajorString(m) as unknown as number);
}

/** Sérialisation JSON : bigint n'est pas sérialisable nativement. */
export interface MoneyDto {
  readonly amountMinor: string;
  readonly currency: CurrencyCode;
}

export function toDto(m: Money): MoneyDto {
  return { amountMinor: m.amountMinor.toString(), currency: m.currency };
}

export function fromDto(dto: MoneyDto): Money {
  if (!/^-?\d+$/.test(dto.amountMinor)) {
    throw new RangeError(`Montant mineur invalide : ${dto.amountMinor}`);
  }
  return money(BigInt(dto.amountMinor), dto.currency);
}

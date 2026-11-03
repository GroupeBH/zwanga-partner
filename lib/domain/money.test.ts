import {
  add,
  allocate,
  applyBasisPoints,
  convert,
  CurrencyMismatchError,
  divideRounded,
  formatMoney,
  fromDto,
  fromMajor,
  money,
  sum,
  toDto,
  toMajorString,
} from './money';
import { describe, expect, it } from 'vitest';

describe('money', () => {
  it('stores major amounts as exact minor units', () => {
    expect(fromMajor('5000', 'CDF').amountMinor).toBe(500000n);
    expect(fromMajor('2.5', 'USD').amountMinor).toBe(250n);
    expect(toMajorString(money(-5n, 'USD'))).toBe('-0.05');
  });

  it('rejects floats and extra decimals', () => {
    expect(() => money(1.5, 'CDF')).toThrow(RangeError);
    expect(() => fromMajor('1.234', 'USD')).toThrow(RangeError);
    expect(() => fromMajor('1e3', 'USD')).toThrow(RangeError);
  });

  it('never mixes currencies implicitly', () => {
    expect(() => add(money(1, 'CDF'), money(1, 'USD'))).toThrow(CurrencyMismatchError);
    expect(sum([money(1, 'USD'), money(2, 'USD')], 'USD').amountMinor).toBe(3n);
  });

  it.each([
    [5n, 2n, 'HALF_UP', 3n],
    [-5n, 2n, 'HALF_UP', -3n],
    [5n, 2n, 'HALF_EVEN', 2n],
    [7n, 2n, 'HALF_EVEN', 4n],
    [5n, 2n, 'DOWN', 2n],
    [-5n, 2n, 'DOWN', -2n],
    [4n, 3n, 'UP', 2n],
  ] as const)('divideRounded(%s, %s, %s) = %s', (n, d, mode, expected) => {
    expect(divideRounded(n, d, mode)).toBe(expected);
  });

  // Matrice §6.1 : course de 5 000 CDF → 50 CDF ; abonnement 2 $ à 10 % → 0,20 $ ; pack 50 $ à 1 % → 0,50 $
  it('reproduces the referral matrix examples', () => {
    expect(applyBasisPoints(fromMajor('5000', 'CDF'), 100, 'HALF_UP')).toEqual(fromMajor('50', 'CDF'));
    expect(applyBasisPoints(fromMajor('2', 'USD'), 1000, 'HALF_UP')).toEqual(fromMajor('0.20', 'USD'));
    expect(applyBasisPoints(fromMajor('50', 'USD'), 100, 'HALF_UP')).toEqual(fromMajor('0.50', 'USD'));
  });

  it('allocates without losing or creating a single minor unit', () => {
    const parts = allocate(money(100, 'CDF'), [1, 1, 1]);
    expect(parts.map((p) => p.amountMinor)).toEqual([34n, 33n, 33n]);
    expect(sum(parts, 'CDF').amountMinor).toBe(100n);
    const negative = allocate(money(-10, 'USD'), [70, 30]);
    expect(negative.map((p) => p.amountMinor)).toEqual([-7n, -3n]);
  });

  it('converts with an explicit, traced rate', () => {
    const rate = { base: 'USD', quote: 'CDF', rate: '2850.5', source: 'BCC', effectiveDate: '2026-11-02' } as const;
    expect(convert(fromMajor('2', 'USD'), rate, 'HALF_UP')).toEqual(fromMajor('5701', 'CDF'));
    expect(() => convert(fromMajor('2', 'CDF'), rate, 'HALF_UP')).toThrow(CurrencyMismatchError);
  });

  it('round-trips through its JSON form', () => {
    const m = money(123456789012345678901234567890n, 'CDF');
    expect(fromDto(toDto(m))).toEqual(m);
    expect(() => fromDto({ amountMinor: '1.5', currency: 'CDF' })).toThrow(RangeError);
  });

  it('always shows the currency', () => {
    expect(formatMoney(fromMajor('5000', 'CDF'))).toMatch(/5\s?000.*(CDF|FC)/);
    expect(formatMoney(fromMajor('0.2', 'USD'))).toMatch(/0,20.*\$/);
  });
});

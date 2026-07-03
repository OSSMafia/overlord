import { describe, expect, it } from 'vitest';
import { annualEquivalentMinor, formatMoney, monthlyEquivalentMinor, toMinor } from './money';

describe('monthlyEquivalentMinor', () => {
  it('passes through a monthly cost unchanged', () => {
    expect(monthlyEquivalentMinor(10_000, 'monthly')).toBe(10_000);
  });

  it('divides a quarterly cost across three months', () => {
    expect(monthlyEquivalentMinor(30_000, 'quarterly')).toBe(10_000);
  });

  it('divides an annual cost across twelve months', () => {
    expect(monthlyEquivalentMinor(120_000, 'annual')).toBe(10_000);
  });

  it('treats one-time obligations as zero recurring burden', () => {
    expect(monthlyEquivalentMinor(500_000, 'one_time')).toBe(0);
  });
});

describe('annualEquivalentMinor', () => {
  it('annualizes each cycle', () => {
    expect(annualEquivalentMinor(10_000, 'monthly')).toBe(120_000);
    expect(annualEquivalentMinor(30_000, 'quarterly')).toBe(120_000);
    expect(annualEquivalentMinor(120_000, 'annual')).toBe(120_000);
  });
});

describe('toMinor', () => {
  it('converts decimal strings to integer minor units', () => {
    expect(toMinor('123.45')).toBe(12_345);
    expect(toMinor(99.99)).toBe(9_999);
    expect(toMinor('0')).toBe(0);
  });

  it('rounds to avoid float drift', () => {
    expect(toMinor('19.99')).toBe(1_999);
  });

  it('throws on non-numeric input', () => {
    expect(() => toMinor('abc')).toThrow();
  });
});

describe('formatMoney', () => {
  it('formats minor units as a currency string', () => {
    expect(formatMoney(12_345, 'USD')).toBe('$123.45');
  });
});

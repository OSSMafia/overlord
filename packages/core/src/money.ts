import type { BillingCycle } from './enums';

/**
 * Money is stored as integer minor units (e.g. cents) plus a currency code.
 * Single reporting currency (no FX) per product decision — the currency field
 * is retained for display and future-proofing only.
 */
export interface Money {
  /** Integer minor units. 12345 = 123.45 in a 2-decimal currency. */
  amountMinor: number;
  currency: string;
}

/** How many times per year a given billing cycle recurs. one_time => 0 (non-recurring). */
export const CYCLES_PER_YEAR: Record<BillingCycle, number> = {
  monthly: 12,
  quarterly: 4,
  annual: 1,
  one_time: 0,
};

/**
 * Normalize a recurring obligation to its monthly-equivalent minor-unit cost,
 * used by the cost rollup and dashboard. one_time obligations return 0 (they
 * are not a recurring monthly burden).
 */
export function monthlyEquivalentMinor(amountMinor: number, cycle: BillingCycle): number {
  const perYear = CYCLES_PER_YEAR[cycle];
  if (perYear === 0) return 0;
  return Math.round((amountMinor * perYear) / 12);
}

/** Annualized minor-unit cost of a recurring obligation. */
export function annualEquivalentMinor(amountMinor: number, cycle: BillingCycle): number {
  return amountMinor * CYCLES_PER_YEAR[cycle];
}

export function formatMoney(
  amountMinor: number,
  currency = 'USD',
  locale = 'en-US',
  minorDigits = 2,
): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
  }).format(amountMinor / 10 ** minorDigits);
}

/** Parse a user-entered decimal string ("123.45") into integer minor units. */
export function toMinor(value: string | number, minorDigits = 2): number {
  const n = typeof value === 'string' ? Number.parseFloat(value) : value;
  if (!Number.isFinite(n)) throw new Error(`Invalid monetary value: ${value}`);
  return Math.round(n * 10 ** minorDigits);
}

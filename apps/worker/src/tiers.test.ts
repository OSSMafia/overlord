import { describe, expect, it } from 'vitest';
import { selectTier } from './tiers';

const TIERS = [60, 30, 7] as const;

describe('selectTier', () => {
  it('picks the tightest crossed tier', () => {
    expect(selectTier(5, TIERS)).toBe(7);
    expect(selectTier(7, TIERS)).toBe(7);
    expect(selectTier(20, TIERS)).toBe(30);
    expect(selectTier(45, TIERS)).toBe(60);
  });

  it('returns undefined when outside every tier', () => {
    expect(selectTier(90, TIERS)).toBeUndefined();
  });
});

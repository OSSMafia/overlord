/**
 * Given days-until-due and a set of reminder tiers (days before due), return
 * the tightest tier the item has crossed into, or undefined if none.
 * e.g. tiers [60,30,7], 5 days out → 7; 20 days out → 30; 90 days out → undefined.
 */
export function selectTier(daysUntil: number, tiers: readonly number[]): number | undefined {
  return [...tiers].sort((a, b) => a - b).find((t) => daysUntil <= t);
}

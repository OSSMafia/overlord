import 'server-only';
import { annualEquivalentMinor, monthlyEquivalentMinor, type BillingCycle } from '@overlord/core';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';

export interface CostSummary {
  monthlyTotalMinor: number;
  annualTotalMinor: number;
  subscriptionsMonthlyMinor: number;
  systemsMonthlyMinor: number;
  engagementsMonthlyMinor: number;
  byVendor: { name: string; monthlyMinor: number }[];
  currency: string;
}

export async function getCostSummary(): Promise<CostSummary> {
  const db = getDb();

  const subs = await db
    .select({
      amountMinor: schema.subscriptions.amountMinor,
      cycle: schema.subscriptions.billingCycle,
      vendor: schema.vendors.name,
    })
    .from(schema.subscriptions)
    .innerJoin(schema.vendors, eq(schema.vendors.id, schema.subscriptions.vendorId))
    .where(eq(schema.subscriptions.status, 'active'));

  const byVendorMap = new Map<string, number>();
  let subscriptionsMonthlyMinor = 0;
  // Annual is summed from exact annual equivalents (not monthly×12) to avoid
  // compounding the per-item monthly rounding across quarterly/annual cycles.
  let subscriptionsAnnualMinor = 0;
  for (const s of subs) {
    const m = monthlyEquivalentMinor(s.amountMinor, s.cycle as BillingCycle);
    subscriptionsMonthlyMinor += m;
    subscriptionsAnnualMinor += annualEquivalentMinor(s.amountMinor, s.cycle as BillingCycle);
    byVendorMap.set(s.vendor, (byVendorMap.get(s.vendor) ?? 0) + m);
  }

  const systems = await db
    .select({ cost: schema.systems.monthlyCostMinor })
    .from(schema.systems)
    .where(eq(schema.systems.status, 'active'));
  const systemsMonthlyMinor = systems.reduce((sum, s) => sum + (s.cost ?? 0), 0);
  const systemsAnnualMinor = systemsMonthlyMinor * 12; // stored figure is already monthly

  const engagements = await db
    .select({ obligation: schema.engagements.obligationMinor, cadence: schema.engagements.cadence })
    .from(schema.engagements)
    .where(eq(schema.engagements.status, 'active'));
  const engagementsMonthlyMinor = engagements.reduce(
    (sum, e) =>
      sum +
      (e.obligation
        ? monthlyEquivalentMinor(e.obligation, (e.cadence ?? 'monthly') as BillingCycle)
        : 0),
    0,
  );
  const engagementsAnnualMinor = engagements.reduce(
    (sum, e) =>
      sum +
      (e.obligation
        ? annualEquivalentMinor(e.obligation, (e.cadence ?? 'monthly') as BillingCycle)
        : 0),
    0,
  );

  const monthlyTotalMinor =
    subscriptionsMonthlyMinor + systemsMonthlyMinor + engagementsMonthlyMinor;

  return {
    monthlyTotalMinor,
    annualTotalMinor: subscriptionsAnnualMinor + systemsAnnualMinor + engagementsAnnualMinor,
    subscriptionsMonthlyMinor,
    systemsMonthlyMinor,
    engagementsMonthlyMinor,
    byVendor: [...byVendorMap.entries()]
      .map(([name, monthlyMinor]) => ({ name, monthlyMinor }))
      .sort((a, b) => b.monthlyMinor - a.monthlyMinor),
    currency: process.env.APP_REPORTING_CURRENCY ?? 'USD',
  };
}

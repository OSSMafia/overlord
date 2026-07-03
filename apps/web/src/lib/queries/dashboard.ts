import 'server-only';
import { monthlyEquivalentMinor, type BillingCycle } from '@overlord/core';
import { and, eq, gte, lte, sql } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';

export interface DashboardData {
  monthlySpendMinor: number;
  activeVendors: number;
  activeContractors: number;
  upcomingRenewals: number;
  openVulns: { critical: number; high: number; medium: number; low: number };
}

/** Aggregate the headline numbers for the dashboard tiles. */
export async function getDashboardData(): Promise<DashboardData> {
  const db = getDb();

  const subs = await db
    .select({
      amountMinor: schema.subscriptions.amountMinor,
      cycle: schema.subscriptions.billingCycle,
    })
    .from(schema.subscriptions)
    .where(eq(schema.subscriptions.status, 'active'));
  const monthlySpendMinor = subs.reduce(
    (sum, s) => sum + monthlyEquivalentMinor(s.amountMinor, s.cycle as BillingCycle),
    0,
  );

  const [vendorRow] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.vendors)
    .where(eq(schema.vendors.status, 'active'));

  const [contractorRow] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.contractors)
    .where(eq(schema.contractors.status, 'active'));

  const today = new Date();
  const in60 = new Date(today.getTime() + 60 * 86_400_000);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const [renewalRow] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.subscriptions)
    .where(
      and(
        eq(schema.subscriptions.status, 'active'),
        gte(schema.subscriptions.renewalDate, iso(today)),
        lte(schema.subscriptions.renewalDate, iso(in60)),
      ),
    );

  const vulnRows = await db
    .select({ severity: schema.vulnerabilities.severity, n: sql<number>`count(*)::int` })
    .from(schema.vulnerabilities)
    .where(eq(schema.vulnerabilities.status, 'open'))
    .groupBy(schema.vulnerabilities.severity);
  const openVulns = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const r of vulnRows) openVulns[r.severity] = r.n;

  return {
    monthlySpendMinor,
    activeVendors: vendorRow?.n ?? 0,
    activeContractors: contractorRow?.n ?? 0,
    upcomingRenewals: renewalRow?.n ?? 0,
    openVulns,
  };
}

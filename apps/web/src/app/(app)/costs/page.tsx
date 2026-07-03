import { formatMoney } from '@overlord/core';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/page-header';
import { getCostSummary } from '@/features/costs/queries';

export const dynamic = 'force-dynamic';

export default async function CostsPage() {
  const c = await getCostSummary();
  const money = (m: number) => formatMoney(m, c.currency);
  const max = Math.max(1, ...c.byVendor.map((v) => v.monthlyMinor));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Costs"
        description="Recurring spend normalized to monthly equivalents across subscriptions, systems and engagements."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Monthly total" value={money(c.monthlyTotalMinor)} hint="All recurring spend" />
        <Stat label="Annual total" value={money(c.annualTotalMinor)} hint="Monthly × 12" />
        <Stat
          label="Subscriptions"
          value={money(c.subscriptionsMonthlyMinor)}
          hint="Vendor subscriptions / mo"
        />
        <Stat
          label="Systems + contractors"
          value={money(c.systemsMonthlyMinor + c.engagementsMonthlyMinor)}
          hint="Cloud + engagements / mo"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Monthly spend by vendor</CardTitle>
        </CardHeader>
        <CardContent>
          {c.byVendor.length === 0 ? (
            <p className="text-sm text-[var(--color-fg-muted)]">
              No active subscriptions yet. Add vendors and subscriptions to see spend.
            </p>
          ) : (
            <ul className="space-y-2">
              {c.byVendor.map((v) => (
                <li key={v.name} className="flex items-center gap-3 text-sm">
                  <span className="w-40 truncate">{v.name}</span>
                  <span className="h-3 flex-1 overflow-hidden rounded bg-[var(--color-muted)]">
                    <span
                      className="block h-full rounded bg-[var(--color-primary)]"
                      style={{ width: `${Math.max(2, (v.monthlyMinor / max) * 100)}%` }}
                    />
                  </span>
                  <span className="w-24 text-right tabular-nums">{money(v.monthlyMinor)}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="text-sm text-[var(--color-fg-muted)]">{label}</div>
        <div className="mt-2 text-2xl font-semibold tracking-tight">{value}</div>
        <div className="mt-1 text-xs text-[var(--color-fg-muted)]">{hint}</div>
      </CardContent>
    </Card>
  );
}

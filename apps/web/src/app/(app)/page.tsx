import { formatMoney } from '@overlord/core';
import { AlertTriangle, CalendarClock, Store, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/page-header';
import { getDashboardData } from '@/lib/queries/dashboard';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const data = await getDashboardData();
  const currency = process.env.APP_REPORTING_CURRENCY ?? 'USD';

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Spend, renewals, and supply-chain risk at a glance."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          icon={<Store className="h-4 w-4" />}
          label="Monthly spend"
          value={formatMoney(data.monthlySpendMinor, currency)}
          hint={`${data.activeVendors} active vendors`}
        />
        <Stat
          icon={<CalendarClock className="h-4 w-4" />}
          label="Renewals (60d)"
          value={String(data.upcomingRenewals)}
          hint="Subscriptions due to renew"
        />
        <Stat
          icon={<Users className="h-4 w-4" />}
          label="Contractors"
          value={String(data.activeContractors)}
          hint="Active engagements"
        />
        <Stat
          icon={<AlertTriangle className="h-4 w-4" />}
          label="Open CVEs"
          value={String(
            data.openVulns.critical +
              data.openVulns.high +
              data.openVulns.medium +
              data.openVulns.low,
          )}
          hint="Across projects & images"
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Vulnerabilities by severity</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Badge tone="critical">Critical {data.openVulns.critical}</Badge>
            <Badge tone="danger">High {data.openVulns.high}</Badge>
            <Badge tone="warning">Medium {data.openVulns.medium}</Badge>
            <Badge tone="neutral">Low {data.openVulns.low}</Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Getting started</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-[var(--color-fg-muted)]">
            Add vendors and subscriptions to populate spend. Connect the GitHub App and run a
            security sync to surface dependency CVEs.
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Stat({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center gap-2 text-[var(--color-fg-muted)]">
          {icon}
          <span className="text-sm">{label}</span>
        </div>
        <div className="mt-2 text-2xl font-semibold tracking-tight">{value}</div>
        <div className="mt-1 text-xs text-[var(--color-fg-muted)]">{hint}</div>
      </CardContent>
    </Card>
  );
}

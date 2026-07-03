import { X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/page-header';
import { revokeGrant } from '@/features/access/actions';
import { GrantForm } from '@/features/access/grant-form';
import { grantOptions, listGrants, type GrantRow } from '@/features/access/queries';

export const dynamic = 'force-dynamic';

export default async function AccessPage() {
  const [grants, options] = await Promise.all([listGrants(), grantOptions()]);

  const internal = grants.filter((g) => g.subjectKind === 'internal');
  const byContractor = new Map<string, GrantRow[]>();
  for (const g of grants.filter((x) => x.subjectKind === 'external')) {
    const key = g.contractor ?? 'Unknown contractor';
    byContractor.set(key, [...(byContractor.get(key) ?? []), g]);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Access Map"
        description="Who — internal staff and contractors — can access which systems and vendor platforms."
      />

      <Card>
        <CardHeader>
          <CardTitle>Grant access</CardTitle>
        </CardHeader>
        <CardContent>
          <GrantForm options={options} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Internal staff ({internal.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <GrantList grants={internal} empty="No internal access grants." />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Contractor access (offboarding view)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {byContractor.size === 0 ? (
            <p className="text-sm text-[var(--color-fg-muted)]">No contractor access grants.</p>
          ) : (
            [...byContractor.entries()].map(([org, rows]) => (
              <div key={org}>
                <div className="mb-2 text-sm font-medium">{org}</div>
                <GrantList grants={rows} empty="" />
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function GrantList({ grants, empty }: { grants: GrantRow[]; empty: string }) {
  if (grants.length === 0)
    return empty ? <p className="text-sm text-[var(--color-fg-muted)]">{empty}</p> : null;
  return (
    <ul className="divide-y divide-[var(--color-border)]">
      {grants.map((g) => (
        <li key={g.id} className="flex items-center justify-between py-2 text-sm">
          <span>
            <span className="font-medium">{g.subject}</span>
            <span className="mx-2 text-[var(--color-fg-muted)]">→</span>
            <span>{g.target}</span>
            {g.accessLevel ? (
              <Badge tone="neutral" className="ml-2">
                {g.accessLevel}
              </Badge>
            ) : null}
          </span>
          <form action={revokeGrant}>
            <input type="hidden" name="id" value={g.id} />
            <button
              type="submit"
              aria-label="Revoke"
              className="flex items-center gap-1 text-xs text-[var(--color-fg-muted)] hover:text-[var(--color-danger)]"
            >
              <X className="h-3.5 w-3.5" /> Revoke
            </button>
          </form>
        </li>
      ))}
    </ul>
  );
}

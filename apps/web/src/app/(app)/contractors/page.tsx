import { Plus, Users } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/page-header';
import { listContractors } from '@/features/contractors/queries';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function ContractorsPage() {
  const contractors = await listContractors();

  return (
    <div>
      <PageHeader
        title="Contractors"
        description="Contractor organizations — open one for engagements, staff and meetings."
        action={
          <Link href="/contractors/new" className={cn(buttonVariants(), 'gap-2')}>
            <Plus className="h-4 w-4" /> New contractor
          </Link>
        }
      />

      {contractors.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 p-12 text-center">
          <Users className="h-8 w-8 text-[var(--color-fg-muted)]" />
          <p className="text-sm text-[var(--color-fg-muted)]">No contractors yet.</p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="border-b border-[var(--color-border)] text-left text-[var(--color-fg-muted)]">
              <tr>
                <th className="px-4 py-3 font-medium">Organization</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Engagement</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {contractors.map((c) => (
                <tr
                  key={c.id}
                  className="border-b border-[var(--color-border)] last:border-0 hover:bg-[var(--color-muted)]"
                >
                  <td className="px-4 py-3 font-medium">
                    <Link href={`/contractors/${c.id}`} className="hover:underline">
                      {c.orgName}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-[var(--color-fg-muted)]">{c.category ?? '—'}</td>
                  <td className="px-4 py-3 text-[var(--color-fg-muted)]">{c.engagementType}</td>
                  <td className="px-4 py-3">
                    <Badge tone={c.status === 'active' ? 'success' : 'neutral'}>{c.status}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

import Link from 'next/link';
import { Plus, Store } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/page-header';
import { listVendors } from '@/features/vendors/queries';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function VendorsPage() {
  const vendors = await listVendors();

  return (
    <div>
      <PageHeader
        title="Vendors"
        description="Software vendors, their subscriptions and cost obligations."
        action={
          <Link href="/vendors/new" className={cn(buttonVariants(), 'gap-2')}>
            <Plus className="h-4 w-4" /> New vendor
          </Link>
        }
      />

      {vendors.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-3 p-12 text-center">
          <Store className="h-8 w-8 text-[var(--color-fg-muted)]" />
          <p className="text-sm text-[var(--color-fg-muted)]">No vendors yet.</p>
          <Link href="/vendors/new" className={cn(buttonVariants())}>
            Add your first vendor
          </Link>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="border-b border-[var(--color-border)] text-left text-[var(--color-fg-muted)]">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Subscriptions</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {vendors.map((v) => (
                <tr
                  key={v.id}
                  className="border-b border-[var(--color-border)] last:border-0 hover:bg-[var(--color-muted)]"
                >
                  <td className="px-4 py-3 font-medium">
                    <Link href={`/vendors/${v.id}`} className="hover:underline">
                      {v.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-[var(--color-fg-muted)]">{v.category ?? '—'}</td>
                  <td className="px-4 py-3 tabular-nums">{v.subscriptionCount}</td>
                  <td className="px-4 py-3">
                    <Badge tone={v.status === 'active' ? 'success' : 'neutral'}>{v.status}</Badge>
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

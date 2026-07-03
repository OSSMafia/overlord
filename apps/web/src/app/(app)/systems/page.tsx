import { Plus, Server } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/page-header';
import { listSystems } from '@/features/systems/queries';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function SystemsPage() {
  const systems = await listSystems();
  return (
    <div>
      <PageHeader
        title="Systems"
        description="Internal systems and cloud accounts (Azure, AWS, DigitalOcean…)."
        action={
          <Link href="/systems/new" className={cn(buttonVariants(), 'gap-2')}>
            <Plus className="h-4 w-4" /> New system
          </Link>
        }
      />
      {systems.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 p-12 text-center">
          <Server className="h-8 w-8 text-[var(--color-fg-muted)]" />
          <Link href="/systems/new" className={cn(buttonVariants())}>
            Add your first system
          </Link>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="border-b border-[var(--color-border)] text-left text-[var(--color-fg-muted)]">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Provider</th>
                <th className="px-4 py-3 font-medium">Environment</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {systems.map((s) => (
                <tr
                  key={s.id}
                  className="border-b border-[var(--color-border)] last:border-0 hover:bg-[var(--color-muted)]"
                >
                  <td className="px-4 py-3 font-medium">
                    <Link href={`/systems/${s.id}`} className="hover:underline">
                      {s.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-[var(--color-fg-muted)]">{s.provider}</td>
                  <td className="px-4 py-3 text-[var(--color-fg-muted)]">{s.environment ?? '—'}</td>
                  <td className="px-4 py-3">
                    <Badge tone={s.status === 'active' ? 'success' : 'neutral'}>{s.status}</Badge>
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

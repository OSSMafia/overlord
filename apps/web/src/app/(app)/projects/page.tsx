import { FolderGit2, Plus } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/page-header';
import { listProjects } from '@/features/projects/queries';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function ProjectsPage() {
  const projects = await listProjects();
  return (
    <div>
      <PageHeader
        title="Projects"
        description="Projects and the vendors, contractors, systems and repos they depend on."
        action={
          <Link href="/projects/new" className={cn(buttonVariants(), 'gap-2')}>
            <Plus className="h-4 w-4" /> New project
          </Link>
        }
      />
      {projects.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 p-12 text-center">
          <FolderGit2 className="h-8 w-8 text-[var(--color-fg-muted)]" />
          <Link href="/projects/new" className={cn(buttonVariants())}>
            Create your first project
          </Link>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="border-b border-[var(--color-border)] text-left text-[var(--color-fg-muted)]">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Target date</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {projects.map((p) => (
                <tr
                  key={p.id}
                  className="border-b border-[var(--color-border)] last:border-0 hover:bg-[var(--color-muted)]"
                >
                  <td className="px-4 py-3 font-medium">
                    <Link href={`/projects/${p.id}`} className="hover:underline">
                      {p.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-[var(--color-fg-muted)]">{p.targetDate ?? '—'}</td>
                  <td className="px-4 py-3">
                    <Badge tone={p.status === 'active' ? 'success' : 'neutral'}>{p.status}</Badge>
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

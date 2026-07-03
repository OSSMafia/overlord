import { Github } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/page-header';
import { listRepositories } from '@/features/github/queries';

export const dynamic = 'force-dynamic';

export default async function GithubPage() {
  const repos = await listRepositories();

  return (
    <div>
      <PageHeader
        title="GitHub"
        description="Repositories synced from your GitHub App — open a repo for pull requests and members."
      />

      {repos.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 p-12 text-center">
          <Github className="h-8 w-8 text-[var(--color-fg-muted)]" />
          <p className="text-sm text-[var(--color-fg-muted)]">
            No repositories yet. Configure the GitHub App in{' '}
            <Link href="/settings" className="underline">
              Settings → GitHub
            </Link>{' '}
            and run a sync.
          </p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="border-b border-[var(--color-border)] text-left text-[var(--color-fg-muted)]">
              <tr>
                <th className="px-4 py-3 font-medium">Repository</th>
                <th className="px-4 py-3 font-medium">Visibility</th>
                <th className="px-4 py-3 font-medium">Default branch</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {repos.map((r) => (
                <tr
                  key={r.id}
                  className="border-b border-[var(--color-border)] last:border-0 hover:bg-[var(--color-muted)]"
                >
                  <td className="px-4 py-3 font-medium">
                    <Link href={`/github/${r.id}`} className="hover:underline">
                      {r.fullName}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-[var(--color-fg-muted)]">{r.visibility ?? '—'}</td>
                  <td className="px-4 py-3 text-[var(--color-fg-muted)]">
                    {r.defaultBranch ?? '—'}
                  </td>
                  <td className="px-4 py-3">
                    {r.archived ? (
                      <Badge tone="neutral">archived</Badge>
                    ) : (
                      <Badge tone="success">active</Badge>
                    )}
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

import { GitPullRequest } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs } from '@/components/ui/tabs';
import { PageHeader } from '@/components/page-header';
import { RemoveMemberButton } from '@/features/github/remove-member-button';
import { getRepository } from '@/features/github/queries';
import type { CollaboratorSummary, PullRequestSummary } from '@overlord/integrations/github';
import { getGithubClient } from '@/lib/github';

export const dynamic = 'force-dynamic';

export default async function RepoDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const repo = await getRepository(id);
  if (!repo) notFound();

  const gh = await getGithubClient();
  let openPrs: PullRequestSummary[] = [];
  let closedPrs: PullRequestSummary[] = [];
  let members: CollaboratorSummary[] = [];
  let error: string | null = null;

  if (gh) {
    try {
      [openPrs, closedPrs, members] = await Promise.all([
        gh.listPullRequests(repo.fullName, 'open'),
        gh.listPullRequests(repo.fullName, 'closed'),
        gh.listCollaborators(repo.fullName),
      ]);
    } catch (e) {
      error = e instanceof Error ? e.message : 'Failed to load live GitHub data';
    }
  } else {
    error = 'GitHub is not configured.';
  }

  return (
    <div>
      <PageHeader
        title={repo.fullName}
        description={`${repo.visibility ?? ''} · default branch ${repo.defaultBranch ?? 'main'}`}
        action={
          <Link href="/github" className="text-sm text-[var(--color-fg-muted)] hover:underline">
            ← All repositories
          </Link>
        }
      />

      {error ? (
        <Card className="mb-4">
          <CardContent className="p-4 text-sm text-[var(--color-warning)]">{error}</CardContent>
        </Card>
      ) : null}

      <Tabs
        tabs={[
          {
            id: 'open',
            label: `Open PRs (${openPrs.length})`,
            content: <PrList prs={openPrs} empty="No open pull requests." />,
          },
          {
            id: 'closed',
            label: `Closed PRs (${closedPrs.length})`,
            content: <PrList prs={closedPrs} empty="No closed pull requests." />,
          },
          {
            id: 'members',
            label: `Members (${members.length})`,
            content: <MemberList repoId={repo.id} members={members} />,
          },
        ]}
      />
    </div>
  );
}

function PrList({ prs, empty }: { prs: PullRequestSummary[]; empty: string }) {
  if (prs.length === 0) return <p className="p-4 text-sm text-[var(--color-fg-muted)]">{empty}</p>;
  return (
    <Card className="overflow-hidden">
      <ul className="divide-y divide-[var(--color-border)]">
        {prs.map((pr) => (
          <li key={pr.number} className="flex items-center gap-3 px-4 py-3">
            <GitPullRequest className="h-4 w-4 shrink-0 text-[var(--color-fg-muted)]" />
            <div className="min-w-0 flex-1">
              <a
                href={pr.url}
                target="_blank"
                rel="noreferrer"
                className="truncate font-medium hover:underline"
              >
                #{pr.number} {pr.title}
              </a>
              <div className="text-xs text-[var(--color-fg-muted)]">by {pr.author}</div>
            </div>
            {pr.merged ? (
              <Badge tone="success">merged</Badge>
            ) : pr.draft ? (
              <Badge tone="neutral">draft</Badge>
            ) : (
              <Badge tone={pr.state === 'open' ? 'warning' : 'neutral'}>{pr.state}</Badge>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function MemberList({ repoId, members }: { repoId: string; members: CollaboratorSummary[] }) {
  if (members.length === 0)
    return <p className="p-4 text-sm text-[var(--color-fg-muted)]">No collaborators.</p>;
  return (
    <Card className="overflow-hidden">
      <ul className="divide-y divide-[var(--color-border)]">
        {members.map((m) => (
          <li key={m.login} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <span className="font-medium">{m.login}</span>
              <Badge tone="neutral" className="ml-2">
                {m.permission}
              </Badge>
            </div>
            <RemoveMemberButton repoId={repoId} login={m.login} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

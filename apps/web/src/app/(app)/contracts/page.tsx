import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/page-header';
import { UploadDocumentForm } from '@/features/documents/forms';
import { listDocuments } from '@/features/documents/queries';

export const dynamic = 'force-dynamic';

function reviewTone(status: string | null) {
  if (status === 'complete') return 'success' as const;
  if (status === 'running' || status === 'pending') return 'warning' as const;
  if (status === 'failed') return 'danger' as const;
  return 'neutral' as const;
}

export default async function ContractsPage() {
  const docs = await listDocuments();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contracts"
        description="MSAs, SOWs and NDAs with versioning and Claude review."
      />

      {docs.length > 0 ? (
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="border-b border-[var(--color-border)] text-left text-[var(--color-fg-muted)]">
              <tr>
                <th className="px-4 py-3 font-medium">Title</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Versions</th>
                <th className="px-4 py-3 font-medium">Review</th>
              </tr>
            </thead>
            <tbody>
              {docs.map((d) => (
                <tr
                  key={d.id}
                  className="border-b border-[var(--color-border)] last:border-0 hover:bg-[var(--color-muted)]"
                >
                  <td className="px-4 py-3 font-medium">
                    <Link href={`/contracts/${d.id}`} className="hover:underline">
                      {d.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-[var(--color-fg-muted)]">{d.docType}</td>
                  <td className="px-4 py-3 tabular-nums">{d.versionCount}</td>
                  <td className="px-4 py-3">
                    {d.latestReviewStatus ? (
                      <Badge tone={reviewTone(d.latestReviewStatus)}>{d.latestReviewStatus}</Badge>
                    ) : (
                      <span className="text-[var(--color-fg-muted)]">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Upload a contract</CardTitle>
        </CardHeader>
        <CardContent>
          <UploadDocumentForm />
        </CardContent>
      </Card>
    </div>
  );
}

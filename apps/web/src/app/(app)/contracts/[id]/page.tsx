import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { DocumentReview } from '@overlord/db';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';
import { PageHeader } from '@/components/page-header';
import { DocumentMetaForm, ReviewButton, UploadVersionForm } from '@/features/documents/forms';
import { getDocument } from '@/features/documents/queries';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

interface ReviewResult {
  summary?: string;
  parties?: string[];
  effectiveDate?: string;
  expiryDate?: string;
  governingLaw?: string;
  terminationSummary?: string;
  keyObligations?: string[];
  riskFlags?: { severity: string; clause: string; note: string }[];
}

export default async function ContractDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const doc = await getDocument(id);
  if (!doc) notFound();

  return (
    <div className="space-y-6">
      <PageHeader
        title={doc.title}
        description={`${doc.docType} · ${doc.versions.length} version(s)`}
        action={
          <Link href="/contracts" className="text-sm text-[var(--color-fg-muted)] hover:underline">
            ← All contracts
          </Link>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent>
          <DocumentMetaForm
            document={{
              id: doc.id,
              title: doc.title,
              docType: doc.docType,
              effectiveDate: doc.effectiveDate,
              expiryDate: doc.expiryDate,
              valueMinor: doc.valueMinor,
            }}
          />
        </CardContent>
      </Card>

      {[...doc.versions].reverse().map((v) => (
        <Card key={v.id}>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>
              Version {v.versionNumber}
              {v.note ? (
                <span className="ml-2 font-normal text-[var(--color-fg-muted)]">— {v.note}</span>
              ) : null}
            </CardTitle>
            <div className="flex items-center gap-2">
              <a
                href={`/api/documents/${v.id}/content`}
                target="_blank"
                rel="noreferrer"
                className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
              >
                Open PDF
              </a>
              <ReviewButton versionId={v.id} hasReview={!!v.review} />
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <object
              data={`/api/documents/${v.id}/content`}
              type="application/pdf"
              className="h-96 w-full rounded border border-[var(--color-border)]"
            >
              <p className="p-4 text-sm text-[var(--color-fg-muted)]">
                Preview unavailable —{' '}
                <a href={`/api/documents/${v.id}/content`} className="underline">
                  open the PDF
                </a>
                .
              </p>
            </object>

            <ReviewPanel review={v.review} />
          </CardContent>
        </Card>
      ))}

      <Card>
        <CardHeader>
          <CardTitle>Add a new version</CardTitle>
        </CardHeader>
        <CardContent>
          <UploadVersionForm documentId={doc.id} />
        </CardContent>
      </Card>
    </div>
  );
}

function ReviewPanel({ review }: { review: DocumentReview | null }) {
  if (!review) {
    return (
      <p className="text-sm text-[var(--color-fg-muted)]">
        No Claude review yet. Use “Review with Claude” to analyze this version.
      </p>
    );
  }
  if (review.status === 'pending' || review.status === 'running') {
    return (
      <div className="flex items-center gap-2 text-sm text-[var(--color-fg-muted)]">
        <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--color-warning)]" />
        Review in progress… (you can leave this page and come back)
      </div>
    );
  }
  if (review.status === 'failed') {
    return (
      <p className="text-sm text-[var(--color-danger)]">
        Review failed: {review.error ?? 'unknown error'}. Use “Re-review with Claude” to retry.
      </p>
    );
  }

  const r = (review.result ?? {}) as ReviewResult;
  return (
    <div className="space-y-3 rounded-[var(--radius)] border border-[var(--color-border)] bg-[var(--color-muted)] p-4">
      <div className="flex items-center gap-2">
        <Badge tone="success">Reviewed by {review.model}</Badge>
        {review.tokensUsed ? (
          <span className="text-xs text-[var(--color-fg-muted)]">{review.tokensUsed} tokens</span>
        ) : null}
      </div>
      {r.summary ? <p className="text-sm">{r.summary}</p> : null}
      <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
        <Field label="Parties" value={r.parties?.join(', ')} />
        <Field label="Governing law" value={r.governingLaw} />
        <Field label="Effective" value={r.effectiveDate} />
        <Field label="Expiry" value={r.expiryDate} />
        <Field label="Termination" value={r.terminationSummary} span />
      </dl>
      {r.keyObligations?.length ? (
        <div className="text-sm">
          <div className="font-medium">Key obligations</div>
          <ul className="ml-4 list-disc text-[var(--color-fg-muted)]">
            {r.keyObligations.map((o, i) => (
              <li key={i}>{o}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {r.riskFlags?.length ? (
        <div className="space-y-1.5">
          <div className="text-sm font-medium">Risk flags</div>
          {r.riskFlags.map((f, i) => (
            <div key={i} className="flex items-start gap-2 text-sm">
              <Badge
                tone={
                  f.severity === 'high' ? 'danger' : f.severity === 'medium' ? 'warning' : 'neutral'
                }
              >
                {f.severity}
              </Badge>
              <span>
                <span className="font-medium">{f.clause}:</span>{' '}
                <span className="text-[var(--color-fg-muted)]">{f.note}</span>
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function Field({ label, value, span }: { label: string; value?: string; span?: boolean }) {
  if (!value) return null;
  return (
    <div className={span ? 'col-span-2' : ''}>
      <dt className="text-xs text-[var(--color-fg-muted)]">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

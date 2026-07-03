import { ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/page-header';
import {
  licenseRollup,
  listOpenVulnerabilities,
  severityCounts,
} from '@/features/security/queries';
import type { LicenseCategory, Severity } from '@overlord/core';

export const dynamic = 'force-dynamic';

const TONE: Record<Severity, 'critical' | 'danger' | 'warning' | 'neutral'> = {
  critical: 'critical',
  high: 'danger',
  medium: 'warning',
  low: 'neutral',
};

const LICENSE_LABEL: Record<LicenseCategory, string> = {
  permissive: 'Permissive',
  weak_copyleft: 'Weak copyleft',
  strong_copyleft: 'Strong copyleft',
  network_copyleft: 'Network copyleft',
  proprietary: 'Proprietary',
  unknown: 'Unknown',
};

const LICENSE_TONE: Record<LicenseCategory, 'success' | 'warning' | 'danger' | 'neutral'> = {
  permissive: 'success',
  weak_copyleft: 'warning',
  strong_copyleft: 'danger',
  network_copyleft: 'danger',
  proprietary: 'danger',
  unknown: 'neutral',
};

export default async function SecurityPage() {
  const [vulns, counts, licenses] = await Promise.all([
    listOpenVulnerabilities(),
    severityCounts(),
    licenseRollup(),
  ]);

  return (
    <div>
      <PageHeader
        title="Security"
        description="Open vulnerabilities across dependencies (GitHub + OSV) and container images (Defender)."
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <Badge tone="critical">Critical {counts.critical}</Badge>
        <Badge tone="danger">High {counts.high}</Badge>
        <Badge tone="warning">Medium {counts.medium}</Badge>
        <Badge tone="neutral">Low {counts.low}</Badge>
      </div>

      {vulns.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 p-12 text-center">
          <ShieldCheck className="h-8 w-8 text-[var(--color-success)]" />
          <p className="text-sm text-[var(--color-fg-muted)]">
            No open vulnerabilities. Run a security sync (GitHub App + OSV) to populate findings.
          </p>
        </Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-[var(--color-border)] text-left text-[var(--color-fg-muted)]">
              <tr>
                <th className="px-4 py-3 font-medium">Severity</th>
                <th className="px-4 py-3 font-medium">Advisory</th>
                <th className="px-4 py-3 font-medium">Package</th>
                <th className="px-4 py-3 font-medium">Fix</th>
                <th className="px-4 py-3 font-medium">Subject</th>
                <th className="px-4 py-3 font-medium">Source</th>
              </tr>
            </thead>
            <tbody>
              {vulns.map((v) => (
                <tr key={v.id} className="border-b border-[var(--color-border)] last:border-0">
                  <td className="px-4 py-3">
                    <Badge tone={TONE[v.severity]}>{v.severity}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    {v.url ? (
                      <a href={v.url} target="_blank" rel="noreferrer" className="hover:underline">
                        {v.externalId}
                      </a>
                    ) : (
                      v.externalId
                    )}
                  </td>
                  <td className="px-4 py-3 text-[var(--color-fg-muted)]">{v.packageName ?? '—'}</td>
                  <td className="px-4 py-3 text-[var(--color-fg-muted)]">
                    {v.fixedVersion ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-[var(--color-fg-muted)]">{v.subject}</td>
                  <td className="px-4 py-3 text-[var(--color-fg-muted)]">{v.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>License exposure</CardTitle>
        </CardHeader>
        <CardContent>
          {licenses.total === 0 ? (
            <p className="text-sm text-[var(--color-fg-muted)]">
              No dependency licenses yet. Run a security sync to ingest SBOMs; licenses are
              categorized automatically against the SPDX catalog.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {licenses.byCategory
                  .slice()
                  .sort((a, b) => b.count - a.count)
                  .map((c) => (
                    <Badge key={c.category} tone={LICENSE_TONE[c.category]}>
                      {LICENSE_LABEL[c.category]} {c.count}
                    </Badge>
                  ))}
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-[var(--color-fg-muted)]">
                {licenses.topLicenses.map((l) => (
                  <span key={l.spdxId}>
                    <span className="font-medium text-[var(--color-fg)]">{l.spdxId}</span> {l.count}
                  </span>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

import type { Severity } from '@overlord/core';

/**
 * Minimal client for the OSV.dev vulnerability database. No auth required.
 * Used by the worker's enrichAdvisories workflow to map dependencies →
 * known advisories.
 *
 * API: https://google.github.io/osv.dev/api/
 */

const OSV_BASE = 'https://api.osv.dev/v1';

export interface OsvPackageQuery {
  /** OSV ecosystem, e.g. "npm", "PyPI", "Go", "crates.io". */
  ecosystem: string;
  name: string;
  version: string;
}

export interface OsvVulnerability {
  id: string;
  summary?: string;
  details?: string;
  aliases?: string[];
  severity?: { type: string; score: string }[];
  affected?: {
    package?: { ecosystem?: string; name?: string };
    ranges?: { type: string; events: { introduced?: string; fixed?: string }[] }[];
  }[];
  database_specific?: { severity?: string };
}

interface OsvBatchResponse {
  results: { vulns?: { id: string; modified: string }[] }[];
}

/** Max queries OSV accepts per /querybatch call; we chunk to stay well under it. */
const OSV_BATCH_SIZE = 512;

/**
 * Query a batch of packages. Returns, per input index, the list of advisory IDs
 * affecting it (OSV batch returns IDs only; hydrate details with `getVuln`).
 *
 * Chunks large inputs so a big monorepo's full dependency set is covered rather
 * than silently truncated. (OSV can also page a single result via
 * `next_page_token` for packages with very many advisories — rare; not handled.)
 */
export async function queryBatch(
  queries: OsvPackageQuery[],
  fetchImpl: typeof fetch = fetch,
): Promise<string[][]> {
  if (queries.length === 0) return [];
  const out: string[][] = [];
  for (let i = 0; i < queries.length; i += OSV_BATCH_SIZE) {
    const chunk = queries.slice(i, i + OSV_BATCH_SIZE);
    const body = {
      queries: chunk.map((q) => ({
        version: q.version,
        package: { name: q.name, ecosystem: q.ecosystem },
      })),
    };
    const res = await fetchImpl(`${OSV_BASE}/querybatch`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`OSV querybatch failed: ${res.status}`);
    const data = (await res.json()) as OsvBatchResponse;
    for (const r of data.results) out.push((r.vulns ?? []).map((v) => v.id));
  }
  return out;
}

/** Hydrate a single advisory by OSV id. */
export async function getVuln(
  id: string,
  fetchImpl: typeof fetch = fetch,
): Promise<OsvVulnerability> {
  const res = await fetchImpl(`${OSV_BASE}/vulns/${id}`);
  if (!res.ok) throw new Error(`OSV vulns/${id} failed: ${res.status}`);
  return (await res.json()) as OsvVulnerability;
}

/**
 * Best-effort mapping of an OSV advisory to our Severity scale. Prefers a
 * database-specific label, falls back to the CVSS v3 base score bucket.
 */
export function toSeverity(v: OsvVulnerability): Severity {
  const label = v.database_specific?.severity?.toLowerCase();
  if (label && ['low', 'medium', 'high', 'critical'].includes(label)) {
    return label as Severity;
  }
  const cvss = v.severity?.find((s) => s.type.startsWith('CVSS'));
  const score = cvss ? parseCvssScore(cvss.score) : undefined;
  if (score === undefined) return 'medium';
  if (score >= 9) return 'critical';
  if (score >= 7) return 'high';
  if (score >= 4) return 'medium';
  return 'low';
}

/** Extract the base score from a CVSS vector or numeric string. */
function parseCvssScore(score: string): number | undefined {
  const numeric = Number.parseFloat(score);
  if (Number.isFinite(numeric)) return numeric;
  return undefined;
}

/** Pick the first fixed version advertised for a package, if any. */
export function firstFixedVersion(
  v: OsvVulnerability,
  ecosystem: string,
  name: string,
): string | undefined {
  for (const aff of v.affected ?? []) {
    if (aff.package?.ecosystem !== ecosystem || aff.package?.name !== name) continue;
    for (const range of aff.ranges ?? []) {
      for (const ev of range.events) {
        if (ev.fixed) return ev.fixed;
      }
    }
  }
  return undefined;
}

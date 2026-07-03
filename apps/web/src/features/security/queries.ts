import 'server-only';
import { desc, eq, isNotNull, sql } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import type { LicenseCategory, Severity } from '@overlord/core';

export interface VulnRow {
  id: string;
  source: string;
  externalId: string;
  severity: Severity;
  packageName: string | null;
  fixedVersion: string | null;
  title: string | null;
  url: string | null;
  subject: string;
}

export async function listOpenVulnerabilities(limit = 200): Promise<VulnRow[]> {
  const db = getDb();
  const rows = await db
    .select({
      id: schema.vulnerabilities.id,
      source: schema.vulnerabilities.source,
      externalId: schema.vulnerabilities.externalId,
      severity: schema.vulnerabilities.severity,
      packageName: schema.vulnerabilities.packageName,
      fixedVersion: schema.vulnerabilities.fixedVersion,
      title: schema.vulnerabilities.title,
      url: schema.vulnerabilities.url,
      repoName: schema.repositories.fullName,
      imageRepo: schema.containerImages.repository,
    })
    .from(schema.vulnerabilities)
    .leftJoin(schema.repositories, eq(schema.repositories.id, schema.vulnerabilities.repositoryId))
    .leftJoin(schema.containerImages, eq(schema.containerImages.id, schema.vulnerabilities.imageId))
    .where(eq(schema.vulnerabilities.status, 'open'))
    .orderBy(desc(schema.vulnerabilities.severity), desc(schema.vulnerabilities.lastSeen))
    .limit(limit);

  return rows.map((r) => ({
    id: r.id,
    source: r.source,
    externalId: r.externalId,
    severity: r.severity,
    packageName: r.packageName,
    fixedVersion: r.fixedVersion,
    title: r.title,
    url: r.url,
    subject: r.repoName ?? r.imageRepo ?? '—',
  }));
}

export async function severityCounts(): Promise<Record<Severity, number>> {
  const db = getDb();
  const rows = await db
    .select({ severity: schema.vulnerabilities.severity, n: sql<number>`count(*)::int` })
    .from(schema.vulnerabilities)
    .where(eq(schema.vulnerabilities.status, 'open'))
    .groupBy(schema.vulnerabilities.severity);
  const out: Record<Severity, number> = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const r of rows) out[r.severity] = r.n;
  return out;
}

export interface LicenseRollup {
  byCategory: { category: LicenseCategory; count: number }[];
  topLicenses: { spdxId: string; category: LicenseCategory; count: number }[];
  total: number;
}

/** Dependency counts grouped by license category + the most common licenses. */
export async function licenseRollup(): Promise<LicenseRollup> {
  const db = getDb();
  const byCat = await db
    .select({ category: schema.licenses.category, count: sql<number>`count(*)::int` })
    .from(schema.dependencies)
    .innerJoin(schema.licenses, eq(schema.licenses.spdxId, schema.dependencies.licenseSpdx))
    .where(isNotNull(schema.dependencies.licenseSpdx))
    .groupBy(schema.licenses.category);

  const top = await db
    .select({
      spdxId: schema.dependencies.licenseSpdx,
      category: schema.licenses.category,
      count: sql<number>`count(*)::int`,
    })
    .from(schema.dependencies)
    .innerJoin(schema.licenses, eq(schema.licenses.spdxId, schema.dependencies.licenseSpdx))
    .where(isNotNull(schema.dependencies.licenseSpdx))
    .groupBy(schema.dependencies.licenseSpdx, schema.licenses.category)
    .orderBy(desc(sql`count(*)`))
    .limit(8);

  return {
    byCategory: byCat.map((r) => ({ category: r.category, count: r.count })),
    topLicenses: top.map((r) => ({
      spdxId: r.spdxId ?? '—',
      category: r.category,
      count: r.count,
    })),
    total: byCat.reduce((s, r) => s + r.count, 0),
  };
}

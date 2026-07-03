import { and, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import { categorizeLicense, SEVERITY_RANK, type Severity } from '@overlord/core';
import { getDb, schema, settings } from '@overlord/db';
import { createGithubClient } from '@overlord/integrations/github';
import { firstFixedVersion, getVuln, queryBatch, toSeverity } from '@overlord/integrations/osv';
import { assertDefenderConfig, createDefenderClient } from '@overlord/integrations/defender';
import { getBlob } from '@overlord/integrations/blob';
import { reviewDocument } from '@overlord/integrations/claude';
import { getEmailClient } from '@overlord/integrations/email';
import { postToTeams } from '@overlord/integrations/teams';

/**
 * Activities are the only place workflows touch the outside world (DB,
 * integrations). They must be idempotent — workflows may retry them.
 */

export interface RenewalItem {
  kind: 'subscription' | 'contract';
  id: string;
  title: string;
  dueDate: string;
  daysUntil: number;
}

/**
 * Find subscriptions renewing / contracts expiring within `withinDays`, that we
 * haven't already notified for at this reminder tier (dedupe by key).
 */
export async function findUpcomingRenewals(withinDays: number): Promise<RenewalItem[]> {
  const db = getDb();
  const today = new Date();
  const horizon = new Date(today.getTime() + withinDays * 86_400_000);
  const iso = (d: Date) => d.toISOString().slice(0, 10);

  const subs = await db
    .select({
      id: schema.subscriptions.id,
      title: schema.subscriptions.name,
      dueDate: schema.subscriptions.renewalDate,
    })
    .from(schema.subscriptions)
    .where(
      and(
        eq(schema.subscriptions.status, 'active'),
        gte(schema.subscriptions.renewalDate, iso(today)),
        lte(schema.subscriptions.renewalDate, iso(horizon)),
      ),
    );

  const docs = await db
    .select({
      id: schema.documents.id,
      title: schema.documents.title,
      dueDate: schema.documents.expiryDate,
    })
    .from(schema.documents)
    .where(
      and(
        gte(schema.documents.expiryDate, iso(today)),
        lte(schema.documents.expiryDate, iso(horizon)),
      ),
    );

  const daysUntil = (due: string) =>
    Math.round((new Date(due).getTime() - today.getTime()) / 86_400_000);

  return [
    ...subs
      .filter((s): s is typeof s & { dueDate: string } => s.dueDate != null)
      .map((s) => ({
        kind: 'subscription' as const,
        id: s.id,
        title: s.title,
        dueDate: s.dueDate,
        daysUntil: daysUntil(s.dueDate),
      })),
    ...docs
      .filter((d): d is typeof d & { dueDate: string } => d.dueDate != null)
      .map((d) => ({
        kind: 'contract' as const,
        id: d.id,
        title: d.title,
        dueDate: d.dueDate,
        daysUntil: daysUntil(d.dueDate),
      })),
  ];
}

/**
 * Create an in-app notification if one with the same dedupe key doesn't exist.
 * Returns the new notification id, or null when it was a duplicate (so callers
 * can drive email/Teams delivery only for genuinely new alerts).
 */
export async function emitNotification(input: {
  type: (typeof schema.notifications.$inferInsert)['type'];
  severity: Severity;
  title: string;
  body?: string;
  entityType?: string;
  entityId?: string;
  dedupeKey: string;
}): Promise<string | null> {
  const db = getDb();
  const existing = await db
    .select({ id: schema.notifications.id })
    .from(schema.notifications)
    .where(eq(schema.notifications.dedupeKey, input.dedupeKey))
    .limit(1);
  if (existing.length > 0) return null;

  const [row] = await db
    .insert(schema.notifications)
    .values({
      type: input.type,
      severity: input.severity,
      channel: 'in_app',
      title: input.title,
      body: input.body,
      entityType: input.entityType,
      entityId: input.entityId,
      dedupeKey: input.dedupeKey,
    })
    .returning({ id: schema.notifications.id });
  return row?.id ?? null;
}

/**
 * Deliver a freshly-created notification to owners + admins over email (and
 * Teams, when a webhook is configured). Best-effort: a delivery failure is
 * logged, never thrown, so a mail/Teams outage can't fail the workflow. Stamps
 * `sentAt` once at least one channel succeeds.
 */
export async function deliverAlert(notificationId: string): Promise<void> {
  const db = getDb();
  const [n] = await db
    .select()
    .from(schema.notifications)
    .where(eq(schema.notifications.id, notificationId))
    .limit(1);
  if (!n || n.sentAt) return;

  const recipients = await db
    .select({ email: schema.appUsers.email })
    .from(schema.appUsers)
    .where(
      and(inArray(schema.appUsers.role, ['owner', 'admin']), eq(schema.appUsers.status, 'active')),
    );
  const to = recipients.map((r) => r.email).filter((e): e is string => !!e);

  const html = renderAlertHtml(n.title, n.body);
  let delivered = false;

  if (to.length > 0) {
    try {
      const sender = await settings.getGraphSenderAddress();
      await getEmailClient(sender).send({ to, subject: n.title, html });
      delivered = true;
    } catch (err) {
      console.error(`deliverAlert: email failed for ${notificationId}`, err);
    }
  }

  const teams = await deliverToTeams(n.title, n.body).catch((err) => {
    console.error(`deliverAlert: Teams failed for ${notificationId}`, err);
    return false;
  });
  delivered = delivered || teams;

  if (delivered) {
    await db
      .update(schema.notifications)
      .set({ sentAt: new Date() })
      .where(eq(schema.notifications.id, notificationId));
  }
}

/** Post an alert to a configured Teams incoming webhook, if one is set. */
async function deliverToTeams(title: string, body: string | null): Promise<boolean> {
  const webhookUrl = await settings.getTeamsWebhookUrl();
  if (!webhookUrl) return false;
  await postToTeams(webhookUrl, title, body);
  return true;
}

function renderAlertHtml(title: string, body: string | null): string {
  const safe = (s: string) => s.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<div style="font-family:system-ui,sans-serif"><h2 style="margin:0 0 8px">${safe(
    title,
  )}</h2>${body ? `<p style="margin:0;color:#444">${safe(body)}</p>` : ''}<p style="margin-top:16px;font-size:12px;color:#888">Overlord — vendor &amp; supply-chain management</p></div>`;
}

/** Minimum severity (as a rank) below which CVE alerts are suppressed. From DB settings. */
export async function cveAlertThreshold(): Promise<number> {
  const raw: Severity = await settings.getCveAlertMinSeverity();
  return SEVERITY_RANK[raw] ?? SEVERITY_RANK.high;
}

// ── GitHub sync ──────────────────────────────────────────────────────────

/** Sync org repos + collaborators from the GitHub App into the DB. */
export async function syncGithubRepos(): Promise<number> {
  const cfg = await settings.loadGithubConfig();
  if (!cfg) return 0;
  const db = getDb();
  const gh = createGithubClient(cfg);

  const repos = await gh.listRepositories();
  for (const r of repos) {
    const [row] = await db
      .insert(schema.repositories)
      .values({
        githubId: r.githubId,
        fullName: r.fullName,
        defaultBranch: r.defaultBranch,
        visibility: r.visibility,
        archived: r.archived,
        lastSyncedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: schema.repositories.githubId,
        set: {
          fullName: r.fullName,
          defaultBranch: r.defaultBranch,
          visibility: r.visibility,
          archived: r.archived,
          lastSyncedAt: new Date(),
        },
      })
      .returning({ id: schema.repositories.id });

    const members = await gh.listRepoMembers(r.fullName).catch(() => []);
    for (const m of members) {
      await db
        .insert(schema.repoMembers)
        .values({ repositoryId: row!.id, login: m.login, permission: m.permission })
        .onConflictDoUpdate({
          target: [schema.repoMembers.repositoryId, schema.repoMembers.login],
          set: { permission: m.permission },
        });
    }
  }
  return repos.length;
}

// ── Dependency ingestion (SBOM + Dependabot) ───────────────────────────────

export async function ingestDependencies(): Promise<number> {
  const cfg = await settings.loadGithubConfig();
  if (!cfg) return 0;
  const db = getDb();
  const gh = createGithubClient(cfg);
  const repos = await db
    .select({ id: schema.repositories.id, fullName: schema.repositories.fullName })
    .from(schema.repositories);

  let count = 0;
  for (const repo of repos) {
    const sbom = await gh.getSbom(repo.fullName).catch(() => []);

    // Ensure every license id the SBOM references exists in the catalog before
    // inserting dependencies — otherwise the licenseSpdx FK rejects any license
    // outside the seeded set (SPDX expressions, LicenseRef, brand-new ids).
    const seen = new Set<string>();
    const newLicenses = sbom
      .map((p) => p.licenseSpdx)
      .filter((id): id is string => !!id && !seen.has(id) && !!seen.add(id))
      .map((id) => ({
        spdxId: id.slice(0, 120),
        name: id.slice(0, 200),
        category: categorizeLicense(id),
      }));
    if (newLicenses.length > 0) {
      await db.insert(schema.licenses).values(newLicenses).onConflictDoNothing();
    }

    for (const pkg of sbom) {
      const licenseSpdx = pkg.licenseSpdx ? pkg.licenseSpdx.slice(0, 120) : null;
      await db
        .insert(schema.dependencies)
        .values({
          repositoryId: repo.id,
          ecosystem: pkg.ecosystem,
          packageName: pkg.name,
          version: pkg.version,
          licenseSpdx,
          source: 'sbom',
          direct: pkg.direct,
        })
        .onConflictDoUpdate({
          target: [
            schema.dependencies.repositoryId,
            schema.dependencies.ecosystem,
            schema.dependencies.packageName,
            schema.dependencies.version,
          ],
          set: { licenseSpdx },
        });
      count++;
    }

    const alerts = await gh.listDependabotAlerts(repo.fullName).catch(() => []);
    for (const a of alerts) {
      await upsertVulnerability({
        source: 'github',
        externalId: a.externalId,
        severity: a.severity,
        packageName: a.packageName,
        affectedRange: a.affectedRange,
        fixedVersion: a.fixedVersion,
        repositoryId: repo.id,
        title: a.title,
        url: a.url,
      });
    }
  }
  return count;
}

// ── OSV advisory enrichment + new-CVE alerts ───────────────────────────────

const OSV_ECOSYSTEM: Record<string, string> = {
  npm: 'npm',
  pypi: 'PyPI',
  pip: 'PyPI',
  go: 'Go',
  golang: 'Go',
  cargo: 'crates.io',
  'crates.io': 'crates.io',
  maven: 'Maven',
  gem: 'RubyGems',
  rubygems: 'RubyGems',
  nuget: 'NuGet',
  composer: 'Packagist',
};

export async function enrichAdvisories(): Promise<number> {
  const db = getDb();
  const deps = await db
    .select({
      repositoryId: schema.dependencies.repositoryId,
      ecosystem: schema.dependencies.ecosystem,
      packageName: schema.dependencies.packageName,
      version: schema.dependencies.version,
    })
    .from(schema.dependencies);

  const queryable = deps
    .map((d) => ({
      ...d,
      osvEco: OSV_ECOSYSTEM[d.ecosystem.toLowerCase()],
    }))
    .filter((d): d is typeof d & { osvEco: string; version: string } => !!d.osvEco && !!d.version);
  if (queryable.length === 0) return 0;

  const threshold = await cveAlertThreshold();
  const batch = await queryBatch(
    queryable.map((d) => ({ ecosystem: d.osvEco, name: d.packageName, version: d.version })),
  );

  let newCount = 0;
  for (let i = 0; i < queryable.length; i++) {
    const dep = queryable[i]!;
    for (const advisoryId of batch[i] ?? []) {
      const vuln = await getVuln(advisoryId).catch(() => null);
      if (!vuln) continue;
      const severity = toSeverity(vuln);
      const externalId = vuln.aliases?.find((a) => a.startsWith('CVE-')) ?? vuln.id;

      const created = await upsertVulnerability({
        source: 'osv',
        externalId,
        severity,
        packageName: dep.packageName,
        fixedVersion: firstFixedVersion(vuln, dep.osvEco, dep.packageName),
        repositoryId: dep.repositoryId ?? undefined,
        title: vuln.summary ?? advisoryId,
        url: `https://osv.dev/vulnerability/${vuln.id}`,
      });

      if (created && (SEVERITY_RANK[severity] ?? 0) >= threshold) {
        newCount++;
        const notificationId = await emitNotification({
          type: 'cve_new',
          severity,
          title: `New ${severity} CVE in ${dep.packageName}: ${externalId}`,
          body: vuln.summary,
          entityType: 'repository',
          entityId: dep.repositoryId ?? undefined,
          dedupeKey: `cve:${externalId}:${dep.repositoryId}:${dep.packageName}`,
        });
        if (notificationId) await deliverAlert(notificationId);
      }
    }
  }
  return newCount;
}

// ── Container findings (Defender for Cloud) ────────────────────────────────

export async function syncContainerFindings(): Promise<number> {
  let cfg;
  try {
    cfg = assertDefenderConfig(process.env);
  } catch {
    return 0; // not configured
  }
  const db = getDb();
  const findings = await createDefenderClient(cfg).listContainerFindings();

  let count = 0;
  for (const f of findings) {
    const [img] = await db
      .insert(schema.containerImages)
      .values({
        registry: f.registry,
        repository: f.repository,
        digest: f.digest,
        lastScannedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [
          schema.containerImages.registry,
          schema.containerImages.repository,
          schema.containerImages.digest,
        ],
        set: { lastScannedAt: new Date() },
      })
      .returning({ id: schema.containerImages.id });

    await upsertVulnerability({
      source: 'defender',
      externalId: f.externalId,
      severity: f.severity,
      packageName: f.packageName,
      fixedVersion: f.fixedVersion,
      imageId: img!.id,
      title: f.title,
      url: f.url,
    });
    count++;
  }
  return count;
}

/** Idempotent vulnerability upsert; returns true if a new row was inserted. */
async function upsertVulnerability(v: {
  source: 'github' | 'osv' | 'defender';
  externalId: string;
  severity: Severity;
  packageName?: string;
  affectedRange?: string;
  fixedVersion?: string;
  repositoryId?: string;
  imageId?: string;
  title?: string;
  url?: string;
}): Promise<boolean> {
  const db = getDb();
  const existing = await db
    .select({ id: schema.vulnerabilities.id })
    .from(schema.vulnerabilities)
    .where(
      and(
        eq(schema.vulnerabilities.source, v.source),
        eq(schema.vulnerabilities.externalId, v.externalId),
        v.repositoryId
          ? eq(schema.vulnerabilities.repositoryId, v.repositoryId)
          : v.imageId
            ? eq(schema.vulnerabilities.imageId, v.imageId)
            : sql`true`,
        v.packageName ? eq(schema.vulnerabilities.packageName, v.packageName) : sql`true`,
      ),
    )
    .limit(1);

  if (existing[0]) {
    await db
      .update(schema.vulnerabilities)
      .set({ severity: v.severity, fixedVersion: v.fixedVersion, lastSeen: new Date() })
      .where(eq(schema.vulnerabilities.id, existing[0].id));
    return false;
  }

  await db.insert(schema.vulnerabilities).values({
    source: v.source,
    externalId: v.externalId,
    severity: v.severity,
    packageName: v.packageName,
    affectedRange: v.affectedRange,
    fixedVersion: v.fixedVersion,
    repositoryId: v.repositoryId,
    imageId: v.imageId,
    title: v.title,
    url: v.url,
  });
  return true;
}

// ── Claude document review (durable, DB-tracked) ───────────────────────────

/** Perform a document review and persist the outcome to `document_reviews`. */
export async function performDocumentReview(reviewId: string): Promise<void> {
  const db = getDb();
  const [review] = await db
    .select()
    .from(schema.documentReviews)
    .where(eq(schema.documentReviews.id, reviewId))
    .limit(1);
  if (!review) throw new Error(`Review ${reviewId} not found`);

  await db
    .update(schema.documentReviews)
    .set({ status: 'running', startedAt: new Date() })
    .where(eq(schema.documentReviews.id, reviewId));

  const [version] = await db
    .select()
    .from(schema.documentVersions)
    .where(eq(schema.documentVersions.id, review.documentVersionId))
    .limit(1);
  if (!version) throw new Error(`Version ${review.documentVersionId} not found`);

  const [doc] = await db
    .select({ docType: schema.documents.docType })
    .from(schema.documents)
    .where(eq(schema.documents.id, review.documentId))
    .limit(1);

  const claude = await settings.loadClaudeConfig();
  if (!claude.apiKey) throw new Error('Claude API key is not configured');

  const blob = await getBlob(version.blobKey);
  const outcome = await reviewDocument({
    pdfBase64: blob.data.toString('base64'),
    docType: doc?.docType ?? 'document',
    apiKey: claude.apiKey,
    model: review.model,
  });

  await db
    .update(schema.documentReviews)
    .set({
      status: 'complete',
      summary: outcome.result.summary,
      result: outcome.result,
      tokensUsed: outcome.tokensUsed,
      completedAt: new Date(),
    })
    .where(eq(schema.documentReviews.id, reviewId));
}

/** Mark a review failed with an error message (called by the workflow on error). */
export async function markReviewFailed(reviewId: string, error: string): Promise<void> {
  const db = getDb();
  await db
    .update(schema.documentReviews)
    .set({ status: 'failed', error: error.slice(0, 2000), completedAt: new Date() })
    .where(eq(schema.documentReviews.id, reviewId));
}

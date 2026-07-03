import { proxyActivities } from '@temporalio/workflow';
import type * as activities from './activities';
import { REMINDER_TIERS } from './constants';
import { selectTier } from './tiers';

const { findUpcomingRenewals, emitNotification, deliverAlert } = proxyActivities<typeof activities>(
  {
    startToCloseTimeout: '2 minutes',
    retry: { maximumAttempts: 3 },
  },
);

/**
 * Scan for subscriptions renewing / contracts expiring within the widest
 * reminder tier and emit a tiered, deduped notification for each. Scheduled
 * daily via a Temporal Schedule (see client.ts / register-schedules).
 */
export async function renewalReminders(): Promise<{ notified: number }> {
  const widest = Math.max(...REMINDER_TIERS);
  const items = await findUpcomingRenewals(widest);

  let notified = 0;
  for (const item of items) {
    // Which tier does this fall into? Use the tightest tier it has crossed.
    const tier = selectTier(item.daysUntil, REMINDER_TIERS);
    if (tier === undefined) continue;

    const notificationId = await emitNotification({
      type: item.kind === 'subscription' ? 'renewal_due' : 'contract_expiring',
      severity: tier <= 7 ? 'high' : 'medium',
      title:
        item.kind === 'subscription'
          ? `Renewal due in ${item.daysUntil}d: ${item.title}`
          : `Contract expiring in ${item.daysUntil}d: ${item.title}`,
      body: `Due ${item.dueDate}.`,
      entityType: item.kind,
      entityId: item.id,
      dedupeKey: `${item.kind}:${item.id}:tier:${tier}`,
    });
    if (notificationId) {
      notified++;
      await deliverAlert(notificationId);
    }
  }
  return { notified };
}

const { syncGithubRepos, ingestDependencies, enrichAdvisories } = proxyActivities<
  typeof activities
>({
  startToCloseTimeout: '10 minutes',
  retry: { maximumAttempts: 3 },
});

/** Daily supply-chain sync: repos → dependencies → advisory enrichment. */
export async function securitySync(): Promise<{ repos: number; deps: number; advisories: number }> {
  const repos = await syncGithubRepos();
  const deps = await ingestDependencies();
  const advisories = await enrichAdvisories();
  return { repos, deps, advisories };
}

const { syncContainerFindings } = proxyActivities<typeof activities>({
  startToCloseTimeout: '10 minutes',
  retry: { maximumAttempts: 3 },
});

/** Daily container image findings sync from Defender for Cloud. */
export async function containerSync(): Promise<{ findings: number }> {
  const findings = await syncContainerFindings();
  return { findings };
}

const { performDocumentReview, markReviewFailed } = proxyActivities<typeof activities>({
  startToCloseTimeout: '15 minutes',
  retry: { maximumAttempts: 2 },
});

/**
 * Durable Claude document review. The `document_reviews` row (status/workflowId)
 * is written by the caller before this starts; the review activity updates it to
 * `complete`, and any failure is recorded as `failed` here so the DB always
 * reflects a terminal state — the user can navigate away and return.
 */
export async function reviewDocument(reviewId: string): Promise<{ ok: boolean }> {
  try {
    await performDocumentReview(reviewId);
    return { ok: true };
  } catch (err) {
    await markReviewFailed(reviewId, err instanceof Error ? err.message : String(err));
    return { ok: false };
  }
}

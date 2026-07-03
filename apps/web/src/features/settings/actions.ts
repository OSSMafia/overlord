'use server';

import { SEVERITIES } from '@overlord/core';
import { settings } from '@overlord/db';
import { restartWorker } from '@overlord/integrations/containerapps';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { writeAudit } from '@/lib/db';
import { resetTemporalClient, syncTemporalSchedules } from '@/lib/temporal';
import { requireCapability } from '@/lib/session';

export interface ActionState {
  ok?: boolean;
  error?: string;
  message?: string;
}

const Setup = z.object({
  graphSenderAddress: z.string().trim().email().or(z.literal('')),
  reportingCurrency: z.string().trim().min(3).max(3).toUpperCase(),
});

/** First-run setup: capture org-level settings, then mark setup complete. */
export async function completeSetup(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireCapability('manage_integrations');
  const parsed = Setup.safeParse({
    graphSenderAddress: formData.get('graphSenderAddress'),
    reportingCurrency: formData.get('reportingCurrency'),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };

  await settings.setSetting('graph_sender_address', parsed.data.graphSenderAddress, user.appUserId);
  await settings.setSetting('reporting_currency', parsed.data.reportingCurrency, user.appUserId);
  await settings.setSetting('setup_complete', true, user.appUserId);
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'setup',
    entityType: 'settings.setup',
  });
  redirect('/');
}

const General = z.object({
  cveAlertMinSeverity: z.enum(SEVERITIES),
  reportingCurrency: z.string().trim().min(3).max(3).toUpperCase(),
  graphSenderAddress: z.string().trim().email().or(z.literal('')),
});

export async function updateGeneralSettings(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireCapability('manage_integrations');
  const parsed = General.safeParse({
    cveAlertMinSeverity: formData.get('cveAlertMinSeverity'),
    reportingCurrency: formData.get('reportingCurrency'),
    graphSenderAddress: formData.get('graphSenderAddress'),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };

  const { cveAlertMinSeverity, reportingCurrency, graphSenderAddress } = parsed.data;
  await settings.setSetting('cve_alert_min_severity', cveAlertMinSeverity, user.appUserId);
  await settings.setSetting('reporting_currency', reportingCurrency, user.appUserId);
  await settings.setSetting('graph_sender_address', graphSenderAddress, user.appUserId);

  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'update',
    entityType: 'settings.general',
    diff: { cveAlertMinSeverity, reportingCurrency },
  });
  revalidatePath('/settings');
  return { ok: true, message: 'Settings saved.' };
}

const Github = z.object({
  appId: z.string().trim().max(64),
  installationId: z.string().trim().max(64),
  org: z.string().trim().max(120),
  privateKey: z.string().trim(),
  webhookSecret: z.string().trim(),
});

export async function updateGithubIntegration(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireCapability('manage_integrations');
  const parsed = Github.safeParse({
    appId: formData.get('appId'),
    installationId: formData.get('installationId'),
    org: formData.get('org'),
    privateKey: formData.get('privateKey'),
    webhookSecret: formData.get('webhookSecret'),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  const { appId, installationId, org, privateKey, webhookSecret } = parsed.data;

  const id = await settings.upsertIntegration(
    'github',
    { appId, installationId, org },
    user.appUserId,
    true,
  );
  // Secrets are write-only: only persist when a new value was entered.
  if (privateKey) await settings.setSecret(id, 'github', 'private_key', privateKey);
  if (webhookSecret) await settings.setSecret(id, 'github', 'webhook_secret', webhookSecret);

  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'update',
    entityType: 'settings.integration.github',
    entityId: id,
    diff: { appId, org, privateKeyRotated: !!privateKey, webhookSecretRotated: !!webhookSecret },
  });
  revalidatePath('/settings');
  return { ok: true, message: 'GitHub integration saved.' };
}

const SCHEDULE_NAMES = ['securitySync', 'containerSync', 'renewalReminders'] as const;

export async function updateSchedules(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireCapability('manage_integrations');
  const specs = SCHEDULE_NAMES.map((name) => ({
    name,
    cron: String(formData.get(`cron.${name}`) ?? '').trim() || '0 9 * * *',
    timezone: String(formData.get(`tz.${name}`) ?? '').trim() || 'UTC',
    enabled: formData.get(`enabled.${name}`) === 'on',
  }));

  await settings.saveSchedules(specs, user.appUserId);
  const res = await syncTemporalSchedules(specs);

  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'update',
    entityType: 'settings.schedules',
    diff: { specs },
  });
  revalidatePath('/settings');
  return {
    ok: true,
    message: res.error
      ? `Saved. Schedules will register once Temporal is reachable (${res.error}).`
      : `Saved; ${res.registered} schedule(s) registered.`,
  };
}

const Teams = z.object({
  enabled: z.union([z.literal('on'), z.literal('')]).optional(),
  webhookUrl: z.string().trim(),
});

export async function updateTeamsIntegration(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireCapability('manage_integrations');
  const parsed = Teams.safeParse({
    enabled: formData.get('enabled') ?? '',
    webhookUrl: formData.get('webhookUrl') ?? '',
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  const { enabled, webhookUrl } = parsed.data;
  if (webhookUrl && !/^https:\/\//i.test(webhookUrl)) {
    return { error: 'Webhook URL must be an https:// address.' };
  }

  const id = await settings.upsertIntegration('teams', {}, user.appUserId, enabled === 'on');
  if (webhookUrl) await settings.setSecret(id, 'teams', 'webhook_url', webhookUrl);

  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'update',
    entityType: 'settings.integration.teams',
    entityId: id,
    diff: { enabled: enabled === 'on', webhookUrlRotated: !!webhookUrl },
  });
  revalidatePath('/settings');
  return { ok: true, message: 'Teams settings saved.' };
}

const Claude = z.object({
  model: z.string().trim().min(1).max(80),
  apiKey: z.string().trim(),
});

export async function updateClaudeIntegration(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireCapability('manage_integrations');
  const parsed = Claude.safeParse({
    model: formData.get('model'),
    apiKey: formData.get('apiKey'),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  const { model, apiKey } = parsed.data;

  const id = await settings.upsertIntegration('claude', { model }, user.appUserId, true);
  if (apiKey) await settings.setSecret(id, 'claude', 'api_key', apiKey);

  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'update',
    entityType: 'settings.integration.claude',
    entityId: id,
    diff: { model, apiKeyRotated: !!apiKey },
  });
  revalidatePath('/settings');
  return { ok: true, message: 'Claude settings saved.' };
}

const Temporal = z.object({
  address: z.string().trim().min(1).max(200),
  namespace: z.string().trim().min(1).max(120),
  taskQueue: z.string().trim().min(1).max(120),
  apiKey: z.string().trim(),
});

export async function updateTemporalIntegration(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireCapability('manage_integrations');
  const parsed = Temporal.safeParse({
    address: formData.get('address'),
    namespace: formData.get('namespace'),
    taskQueue: formData.get('taskQueue'),
    apiKey: formData.get('apiKey'),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  const { address, namespace, taskQueue, apiKey } = parsed.data;

  const id = await settings.upsertIntegration(
    'temporal',
    { address, namespace, taskQueue },
    user.appUserId,
    true,
  );
  if (apiKey) await settings.setSecret(id, 'temporal', 'api_key', apiKey);

  // Drop the web client cache and restart the worker so both reconnect.
  resetTemporalClient();
  const restart = await restartWorker();

  // Now that Temporal is configured, seed default schedules (once) and register
  // them so the recurring syncs/reminders just work.
  await settings.seedDefaultSchedulesIfAbsent(user.appUserId);
  await syncTemporalSchedules(await settings.loadSchedules());

  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'update',
    entityType: 'settings.integration.temporal',
    entityId: id,
    diff: {
      address,
      namespace,
      taskQueue,
      apiKeyRotated: !!apiKey,
      workerRestarted: restart.restarted,
    },
  });
  revalidatePath('/settings');
  return {
    ok: true,
    message: restart.restarted
      ? 'Temporal settings saved; worker restarting.'
      : `Temporal settings saved. ${restart.reason ?? 'Restart the worker to apply.'}`,
  };
}

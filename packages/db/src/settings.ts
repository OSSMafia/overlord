import { SEVERITIES, type IntegrationKind, type Severity } from '@overlord/core';
import { decryptSecret, encryptSecret, getEncryptionKey } from '@overlord/core/crypto';
import type { GithubAppConfig } from '@overlord/integrations/github';
import { and, eq } from 'drizzle-orm';
import { getDb } from './client';
import * as schema from './schema/index';

/**
 * Runtime configuration + integration credentials, backed by Postgres.
 * Shared by the web app and the worker. Non-secret values live in
 * `app_settings`/`integrations`; secrets live encrypted in the DB or in Key
 * Vault (referenced from `integration_secrets`).
 */

// ── tiny TTL cache for hot reads; invalidated on any write ──
const CACHE_TTL_MS = 30_000;
const cache = new Map<string, { value: unknown; expires: number }>();
function cached<T>(key: string): T | undefined {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value as T;
  cache.delete(key);
  return undefined;
}
function putCache(key: string, value: unknown) {
  cache.set(key, { value, expires: Date.now() + CACHE_TTL_MS });
}
function clearCache() {
  cache.clear();
}

// ── app_settings ──────────────────────────────────────────────────────────

export async function getSettingRaw(key: string): Promise<unknown> {
  const c = cached<unknown>(`setting:${key}`);
  if (c !== undefined) return c;
  const db = getDb();
  const rows = await db
    .select({ value: schema.appSettings.value })
    .from(schema.appSettings)
    .where(eq(schema.appSettings.key, key))
    .limit(1);
  const value = rows[0]?.value;
  // Only cache present values — never cache a "missing" read, so a setting set
  // moments later isn't shadowed by a stale miss for the whole TTL.
  if (value !== undefined) putCache(`setting:${key}`, value);
  return value;
}

export async function setSetting(key: string, value: unknown, actorId?: string): Promise<void> {
  const db = getDb();
  await db
    .insert(schema.appSettings)
    .values({ key, value, updatedById: actorId ?? null })
    .onConflictDoUpdate({
      target: schema.appSettings.key,
      set: { value, updatedById: actorId ?? null, updatedAt: new Date() },
    });
  clearCache();
}

export async function getCveAlertMinSeverity(): Promise<Severity> {
  const v = await getSettingRaw('cve_alert_min_severity');
  return typeof v === 'string' && (SEVERITIES as readonly string[]).includes(v)
    ? (v as Severity)
    : 'high';
}

export async function getGraphSenderAddress(): Promise<string | undefined> {
  const v = await getSettingRaw('graph_sender_address');
  return typeof v === 'string' && v ? v : undefined;
}

export async function getReportingCurrency(): Promise<string> {
  const v = await getSettingRaw('reporting_currency');
  return typeof v === 'string' && v ? v : (process.env.APP_REPORTING_CURRENCY ?? 'USD');
}

export async function isInitialized(): Promise<boolean> {
  return (await getSettingRaw('initialized_at')) != null;
}

export async function markInitialized(actorId?: string): Promise<void> {
  if (await isInitialized()) return;
  await setSetting('initialized_at', new Date().toISOString(), actorId);
}

// ── scheduled workflows ─────────────────────────────────────────────────────

export interface ScheduleSpec {
  name: string; // Temporal workflow type (must exist in the worker)
  cron: string;
  timezone: string;
  enabled: boolean;
}

/** Sensible cron defaults, seeded once Temporal is configured. */
export const DEFAULT_SCHEDULES: ScheduleSpec[] = [
  { name: 'securitySync', cron: '0 9 * * *', timezone: 'UTC', enabled: true },
  { name: 'containerSync', cron: '0 10 * * *', timezone: 'UTC', enabled: true },
  { name: 'renewalReminders', cron: '0 8 * * *', timezone: 'UTC', enabled: true },
];

export async function loadSchedules(): Promise<ScheduleSpec[]> {
  const v = await getSettingRaw('schedules');
  return Array.isArray(v) && v.length ? (v as ScheduleSpec[]) : DEFAULT_SCHEDULES;
}

export async function saveSchedules(specs: ScheduleSpec[], actorId?: string): Promise<void> {
  await setSetting('schedules', specs, actorId);
}

/** Seed the default schedule config if none exists yet (called on Temporal init). */
export async function seedDefaultSchedulesIfAbsent(actorId?: string): Promise<void> {
  const v = await getSettingRaw('schedules');
  if (!Array.isArray(v) || v.length === 0) {
    await setSetting('schedules', DEFAULT_SCHEDULES, actorId);
  }
}

// ── integrations ────────────────────────────────────────────────────────────

export interface IntegrationRow {
  id: string;
  kind: IntegrationKind;
  enabled: boolean;
  config: Record<string, unknown>;
}

export async function getIntegration(kind: IntegrationKind): Promise<IntegrationRow | undefined> {
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.integrations)
    .where(eq(schema.integrations.kind, kind))
    .limit(1);
  const row = rows[0];
  if (!row) return undefined;
  return {
    id: row.id,
    kind: row.kind,
    enabled: row.enabled,
    config: (row.config ?? {}) as Record<string, unknown>,
  };
}

/** Create or update an integration's non-secret config; returns its id. */
export async function upsertIntegration(
  kind: IntegrationKind,
  config: Record<string, unknown>,
  actorId?: string,
  enabled = true,
): Promise<string> {
  const db = getDb();
  const [row] = await db
    .insert(schema.integrations)
    .values({ kind, config, enabled, updatedById: actorId ?? null })
    .onConflictDoUpdate({
      target: schema.integrations.kind,
      set: { config, enabled, updatedById: actorId ?? null, updatedAt: new Date() },
    })
    .returning({ id: schema.integrations.id });
  clearCache();
  return row!.id;
}

// ── integration secrets (db_encrypted | key_vault) ──────────────────────────

function keyVaultConfigured(): boolean {
  return !!process.env.AZURE_KEY_VAULT_NAME;
}

function kvSecretName(kind: string, name: string): string {
  // Key Vault secret names allow alphanumerics and dashes only.
  return `${kind}-${name}`.replace(/[^a-zA-Z0-9-]/g, '-');
}

/** Store a secret using Key Vault when configured, else AES-GCM in Postgres. */
export async function setSecret(
  integrationId: string,
  kind: string,
  name: string,
  plaintext: string,
): Promise<void> {
  const db = getDb();
  if (keyVaultConfigured()) {
    const { setKeyVaultSecret } = await import('@overlord/integrations/keyvault');
    const secretName = kvSecretName(kind, name);
    await setKeyVaultSecret(secretName, plaintext);
    await db
      .insert(schema.integrationSecrets)
      .values({ integrationId, name, storage: 'key_vault', keyVaultSecret: secretName })
      .onConflictDoUpdate({
        target: [schema.integrationSecrets.integrationId, schema.integrationSecrets.name],
        set: {
          storage: 'key_vault',
          keyVaultSecret: secretName,
          ciphertext: null,
          updatedAt: new Date(),
        },
      });
  } else {
    const ciphertext = encryptSecret(plaintext, getEncryptionKey());
    await db
      .insert(schema.integrationSecrets)
      .values({ integrationId, name, storage: 'db_encrypted', ciphertext })
      .onConflictDoUpdate({
        target: [schema.integrationSecrets.integrationId, schema.integrationSecrets.name],
        set: { storage: 'db_encrypted', ciphertext, keyVaultSecret: null, updatedAt: new Date() },
      });
  }
}

export async function readSecret(integrationId: string, name: string): Promise<string | undefined> {
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.integrationSecrets)
    .where(
      and(
        eq(schema.integrationSecrets.integrationId, integrationId),
        eq(schema.integrationSecrets.name, name),
      ),
    )
    .limit(1);
  const row = rows[0];
  if (!row) return undefined;
  if (row.storage === 'key_vault') {
    if (!row.keyVaultSecret) return undefined;
    const { getKeyVaultSecret } = await import('@overlord/integrations/keyvault');
    return getKeyVaultSecret(row.keyVaultSecret);
  }
  if (!row.ciphertext) return undefined;
  return decryptSecret(row.ciphertext, getEncryptionKey());
}

/** Whether a named secret exists (without decrypting) — for "Configured ✓" UI. */
export async function hasSecret(integrationId: string, name: string): Promise<boolean> {
  const db = getDb();
  const rows = await db
    .select({ id: schema.integrationSecrets.id })
    .from(schema.integrationSecrets)
    .where(
      and(
        eq(schema.integrationSecrets.integrationId, integrationId),
        eq(schema.integrationSecrets.name, name),
      ),
    )
    .limit(1);
  return rows.length > 0;
}

// ── resolved integration configs ────────────────────────────────────────────

export interface TemporalSettings {
  address: string;
  namespace: string;
  taskQueue: string;
  apiKey?: string;
}

/** Temporal config from DB, falling back to env for first boot. */
export async function loadTemporalConfig(): Promise<TemporalSettings> {
  const integ = await getIntegration('temporal');
  const cfg = integ?.config ?? {};
  const apiKey = integ ? await readSecret(integ.id, 'api_key') : undefined;
  return {
    address: (cfg.address as string) ?? process.env.TEMPORAL_ADDRESS ?? 'localhost:7233',
    namespace: (cfg.namespace as string) ?? process.env.TEMPORAL_NAMESPACE ?? 'overlord',
    taskQueue: (cfg.taskQueue as string) ?? process.env.TEMPORAL_TASK_QUEUE ?? 'overlord',
    apiKey: apiKey ?? process.env.TEMPORAL_API_KEY ?? undefined,
  };
}

/** GitHub App config from DB (returns undefined if not configured). */
export async function loadGithubConfig(): Promise<GithubAppConfig | undefined> {
  const integ = await getIntegration('github');
  if (!integ || !integ.enabled) return undefined;
  const { appId, installationId, org } = integ.config as Record<string, string | undefined>;
  const privateKey = await readSecret(integ.id, 'private_key');
  if (!appId || !installationId || !org || !privateKey) return undefined;
  return { appId, installationId, org, privateKey };
}

export async function getGithubWebhookSecret(): Promise<string | undefined> {
  const integ = await getIntegration('github');
  if (!integ) return undefined;
  return readSecret(integ.id, 'webhook_secret');
}

/** Teams incoming-webhook URL (stored as a write-only secret), when enabled. */
export async function getTeamsWebhookUrl(): Promise<string | undefined> {
  const integ = await getIntegration('teams');
  if (!integ || !integ.enabled) return undefined;
  return readSecret(integ.id, 'webhook_url');
}

export interface ClaudeSettings {
  apiKey?: string;
  model: string;
  enabled: boolean;
}

/** Claude API config from DB. Default model Opus 4.8; key from Key Vault/db. */
export async function loadClaudeConfig(): Promise<ClaudeSettings> {
  const integ = await getIntegration('claude');
  const model = (integ?.config as Record<string, string | undefined>)?.model ?? 'claude-opus-4-8';
  const apiKey = integ ? await readSecret(integ.id, 'api_key') : undefined;
  return { apiKey, model, enabled: !!integ?.enabled };
}

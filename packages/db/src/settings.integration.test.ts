import { generateEncryptionKey } from '@overlord/core/crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { getDb } from './client';
import { and, eq } from 'drizzle-orm';
import * as schema from './schema/index';
import {
  getCveAlertMinSeverity,
  hasSecret,
  readSecret,
  setSecret,
  setSetting,
  upsertIntegration,
} from './settings';

/**
 * Integration tests — require a live Postgres (DATABASE_URL). Skipped in the
 * plain `pnpm test` run when no DB is configured; exercised in CI against the
 * Postgres service. Uses the db_encrypted backend (no Key Vault).
 */
const hasDb = !!process.env.DATABASE_URL;

describe.skipIf(!hasDb)('settings service (db_encrypted)', () => {
  beforeAll(() => {
    process.env.OVERLORD_ENCRYPTION_KEY ??= generateEncryptionKey();
    delete process.env.AZURE_KEY_VAULT_NAME; // force db_encrypted backend
  });

  it('stores and reads a secret, encrypting it at rest', async () => {
    const id = await upsertIntegration('blob', { note: 'test' });
    const plaintext = 'super-secret-value-123';
    await setSecret(id, 'blob', 'test_secret', plaintext);

    expect(await readSecret(id, 'test_secret')).toBe(plaintext);
    expect(await hasSecret(id, 'test_secret')).toBe(true);

    // Ciphertext at rest must not contain the plaintext.
    const db = getDb();
    const rows = await db
      .select({
        ciphertext: schema.integrationSecrets.ciphertext,
        storage: schema.integrationSecrets.storage,
      })
      .from(schema.integrationSecrets)
      .where(
        and(
          eq(schema.integrationSecrets.integrationId, id),
          eq(schema.integrationSecrets.name, 'test_secret'),
        ),
      );
    expect(rows[0]?.storage).toBe('db_encrypted');
    expect(rows[0]?.ciphertext ?? '').not.toContain(plaintext);
    expect(rows[0]?.ciphertext ?? '').toMatch(/^v1\./);
  });

  it('round-trips a typed app setting', async () => {
    await setSetting('cve_alert_min_severity', 'critical');
    expect(await getCveAlertMinSeverity()).toBe('critical');
    await setSetting('cve_alert_min_severity', 'medium');
    expect(await getCveAlertMinSeverity()).toBe('medium');
  });

  it('defaults CVE severity to high when unset/invalid', async () => {
    await setSetting('cve_alert_min_severity', 'not-a-severity');
    expect(await getCveAlertMinSeverity()).toBe('high');
  });
});

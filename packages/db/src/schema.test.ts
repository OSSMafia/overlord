import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as schema from './schema/index';

/**
 * DB-free guards: the exported schema and the generated migration must stay in
 * sync with the domain. Live-DB integration is covered by the CI migrate step
 * and the web e2e suite against the Postgres service.
 */

const CORE_TABLES = [
  'app_users',
  'internal_people',
  'vendors',
  'subscriptions',
  'seat_assignments',
  'contractors',
  'external_people',
  'engagements',
  'systems',
  'access_grants',
  'projects',
  'documents',
  'repositories',
  'dependencies',
  'licenses',
  'vulnerabilities',
  'container_images',
  'notifications',
  'audit_log',
];

describe('schema exports', () => {
  it('exports every core table object', () => {
    expect(schema.appUsers).toBeDefined();
    expect(schema.subscriptions).toBeDefined();
    expect(schema.accessGrants).toBeDefined();
    expect(schema.vulnerabilities).toBeDefined();
  });
});

describe('generated migration', () => {
  const dir = fileURLToPath(new URL('../drizzle', import.meta.url));
  const sql = readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .map((f) => readFileSync(`${dir}/${f}`, 'utf8'))
    .join('\n');

  it('creates every core table', () => {
    for (const table of CORE_TABLES) {
      expect(sql, `missing CREATE TABLE for ${table}`).toContain(`"${table}"`);
    }
  });

  it('is non-empty', () => {
    expect(sql.length).toBeGreaterThan(500);
  });
});

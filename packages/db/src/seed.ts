import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { categorizeLicense, type LicenseCategory } from '@overlord/core';
import { sql } from 'drizzle-orm';
import { createDb } from './client';
import { internalPeople, licenses, subscriptions, vendors } from './schema/index';

/**
 * The full SPDX license list (regenerate with scripts/gen-spdx.mjs), categorized
 * automatically. Seeding all ~700 ids means real SBOM licenses resolve against
 * the FK without anyone hand-managing a catalog.
 */
function loadSpdxCatalog(): { spdxId: string; name: string; category: LicenseCategory }[] {
  const path = join(dirname(fileURLToPath(import.meta.url)), 'data', 'spdx-licenses.json');
  const { licenses: list } = JSON.parse(readFileSync(path, 'utf8')) as {
    licenses: { id: string; name: string }[];
  };
  return list.map((l) => ({
    spdxId: l.id,
    name: l.name.slice(0, 200),
    category: categorizeLicense(l.id),
  }));
}

async function main() {
  const { db, sql: conn } = createDb();

  // 1. License catalog — full SPDX list, idempotent (chunked to keep the
  //    parameter count per statement well under Postgres's limit).
  const catalog = loadSpdxCatalog();
  for (let i = 0; i < catalog.length; i += 500) {
    await db
      .insert(licenses)
      .values(catalog.slice(i, i + 500))
      .onConflictDoNothing();
  }

  // Note: no owner is seeded here. The first person to sign in via Entra on a
  // fresh install is claimed as owner (see apps/web/src/auth.ts).

  // 2. A little demo data when the DB is empty, to make the UI non-blank.
  const rows = await db.select({ count: sql<number>`count(*)::int` }).from(vendors);
  const count = rows[0]?.count ?? 0;
  if (count === 0) {
    const [alice] = await db
      .insert(internalPeople)
      .values({ name: 'Alice Chen', email: 'alice@example.com', department: 'Engineering' })
      .returning();
    const [github] = await db
      .insert(vendors)
      .values({ name: 'GitHub', website: 'https://github.com', category: 'DevTools' })
      .returning();
    if (github) {
      await db.insert(subscriptions).values({
        vendorId: github.id,
        name: 'GitHub Enterprise',
        billingCycle: 'annual',
        amountMinor: 2_100_000,
        seatsTotal: 50,
      });
    }
    console.log(`Seeded demo data (person=${alice?.id}, vendor=${github?.id}).`);
  }

  await conn.end();
  console.log('Seed complete.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

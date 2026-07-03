import 'server-only';
import { asc } from 'drizzle-orm';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';

export async function listRepositories() {
  const db = getDb();
  return db
    .select({
      id: schema.repositories.id,
      fullName: schema.repositories.fullName,
      visibility: schema.repositories.visibility,
      archived: schema.repositories.archived,
      defaultBranch: schema.repositories.defaultBranch,
      lastSyncedAt: schema.repositories.lastSyncedAt,
    })
    .from(schema.repositories)
    .orderBy(asc(schema.repositories.fullName));
}

export async function getRepository(id: string) {
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.repositories)
    .where(eq(schema.repositories.id, id))
    .limit(1);
  return rows[0];
}

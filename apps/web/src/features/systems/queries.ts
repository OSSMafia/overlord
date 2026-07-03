import 'server-only';
import { asc, eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';

export async function listSystems() {
  const db = getDb();
  return db
    .select({
      id: schema.systems.id,
      name: schema.systems.name,
      provider: schema.systems.provider,
      environment: schema.systems.environment,
      status: schema.systems.status,
    })
    .from(schema.systems)
    .orderBy(asc(schema.systems.name));
}

export async function getSystem(id: string) {
  const db = getDb();
  const rows = await db.select().from(schema.systems).where(eq(schema.systems.id, id)).limit(1);
  return rows[0];
}

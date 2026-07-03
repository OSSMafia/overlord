import 'server-only';
import { asc, eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';

/** Active internal people, for owner/seat-holder selects. */
export async function listInternalPeople() {
  const db = getDb();
  return db
    .select({
      id: schema.internalPeople.id,
      name: schema.internalPeople.name,
      email: schema.internalPeople.email,
      department: schema.internalPeople.department,
      title: schema.internalPeople.title,
      status: schema.internalPeople.status,
    })
    .from(schema.internalPeople)
    .where(eq(schema.internalPeople.status, 'active'))
    .orderBy(asc(schema.internalPeople.name));
}

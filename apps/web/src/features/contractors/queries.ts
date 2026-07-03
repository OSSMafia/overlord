import 'server-only';
import { asc, eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';

export async function listContractors() {
  const db = getDb();
  return db
    .select({
      id: schema.contractors.id,
      orgName: schema.contractors.orgName,
      category: schema.contractors.category,
      engagementType: schema.contractors.engagementType,
      status: schema.contractors.status,
    })
    .from(schema.contractors)
    .orderBy(asc(schema.contractors.orgName));
}

export async function getContractor(id: string) {
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.contractors)
    .where(eq(schema.contractors.id, id))
    .limit(1);
  return rows[0];
}

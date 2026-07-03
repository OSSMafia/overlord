import 'server-only';
import { asc, eq, isNull } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';

export interface GrantRow {
  id: string;
  subject: string;
  subjectKind: 'internal' | 'external';
  contractor: string | null;
  target: string;
  accessLevel: string | null;
}

export async function listGrants(): Promise<GrantRow[]> {
  const db = getDb();
  const rows = await db
    .select({
      id: schema.accessGrants.id,
      accessLevel: schema.accessGrants.accessLevel,
      internalName: schema.internalPeople.name,
      externalName: schema.externalPeople.name,
      contractor: schema.contractors.orgName,
      systemName: schema.systems.name,
      subName: schema.subscriptions.name,
    })
    .from(schema.accessGrants)
    .leftJoin(
      schema.internalPeople,
      eq(schema.internalPeople.id, schema.accessGrants.internalPersonId),
    )
    .leftJoin(
      schema.externalPeople,
      eq(schema.externalPeople.id, schema.accessGrants.externalPersonId),
    )
    .leftJoin(schema.contractors, eq(schema.contractors.id, schema.externalPeople.contractorId))
    .leftJoin(schema.systems, eq(schema.systems.id, schema.accessGrants.systemId))
    .leftJoin(schema.subscriptions, eq(schema.subscriptions.id, schema.accessGrants.subscriptionId))
    .where(isNull(schema.accessGrants.revokedAt));

  return rows.map((r) => ({
    id: r.id,
    subject: r.internalName ?? r.externalName ?? 'unknown',
    subjectKind: r.internalName ? 'internal' : 'external',
    contractor: r.contractor,
    target: r.systemName ?? r.subName ?? 'unknown',
    accessLevel: r.accessLevel,
  }));
}

export async function grantOptions() {
  const db = getDb();
  const [internal, external, systems, subs] = await Promise.all([
    db
      .select({ id: schema.internalPeople.id, name: schema.internalPeople.name })
      .from(schema.internalPeople)
      .orderBy(asc(schema.internalPeople.name)),
    db
      .select({
        id: schema.externalPeople.id,
        name: schema.externalPeople.name,
        org: schema.contractors.orgName,
      })
      .from(schema.externalPeople)
      .leftJoin(schema.contractors, eq(schema.contractors.id, schema.externalPeople.contractorId))
      .orderBy(asc(schema.externalPeople.name)),
    db
      .select({ id: schema.systems.id, name: schema.systems.name })
      .from(schema.systems)
      .orderBy(asc(schema.systems.name)),
    db
      .select({ id: schema.subscriptions.id, name: schema.subscriptions.name })
      .from(schema.subscriptions)
      .orderBy(asc(schema.subscriptions.name)),
  ]);
  return { internal, external, systems, subs };
}

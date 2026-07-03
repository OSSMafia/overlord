import { getDb, schema } from '@overlord/db';

export { getDb, schema };

/** Write an audit-log row. Called by every mutating server action. */
export async function writeAudit(input: {
  actorId: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId?: string;
  diff?: unknown;
}): Promise<void> {
  const db = getDb();
  await db.insert(schema.auditLog).values({
    actorId: input.actorId === '00000000-0000-0000-0000-000000000000' ? null : input.actorId,
    actorEmail: input.actorEmail,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    diff: input.diff ?? null,
  });
}

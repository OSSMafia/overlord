'use server';

import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getDb, schema, writeAudit } from '@/lib/db';
import { requireCapability } from '@/lib/session';

export interface ActionState {
  ok?: boolean;
  error?: string;
}

// Subject/target selects encode "<kind>:<uuid>".
const Ref = z
  .string()
  .regex(/^(internal|external|system|subscription):[0-9a-f-]{36}$/i)
  .transform((v) => {
    const [kind, id] = v.split(':');
    return { kind: kind as string, id: id as string };
  });

export async function createGrant(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireCapability('write');
  const subject = Ref.safeParse(formData.get('subject'));
  const target = Ref.safeParse(formData.get('target'));
  const accessLevel = String(formData.get('accessLevel') ?? '').trim() || null;
  if (!subject.success || !target.success) return { error: 'Pick a subject and a target' };

  const s = subject.data;
  const t = target.data;
  if (!['internal', 'external'].includes(s.kind)) return { error: 'Invalid subject' };
  if (!['system', 'subscription'].includes(t.kind)) return { error: 'Invalid target' };

  const db = getDb();
  await db.insert(schema.accessGrants).values({
    subjectType: s.kind === 'internal' ? 'internal_person' : 'external_person',
    internalPersonId: s.kind === 'internal' ? s.id : null,
    externalPersonId: s.kind === 'external' ? s.id : null,
    targetType: t.kind === 'system' ? 'system' : 'subscription',
    systemId: t.kind === 'system' ? t.id : null,
    subscriptionId: t.kind === 'subscription' ? t.id : null,
    accessLevel,
    grantedById: user.appUserId === '00000000-0000-0000-0000-000000000000' ? null : user.appUserId,
  });
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'grant_access',
    entityType: 'access_grant',
    diff: { subject: s, target: t, accessLevel },
  });
  revalidatePath('/access');
  return { ok: true };
}

export async function revokeGrant(formData: FormData): Promise<void> {
  const user = await requireCapability('write');
  const id = z.string().uuid().parse(formData.get('id'));
  const db = getDb();
  await db
    .update(schema.accessGrants)
    .set({ revokedAt: new Date() })
    .where(eq(schema.accessGrants.id, id));
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'revoke_access',
    entityType: 'access_grant',
    entityId: id,
  });
  revalidatePath('/access');
}

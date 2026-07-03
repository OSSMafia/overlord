'use server';

import { eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getDb, schema, writeAudit } from '@/lib/db';
import { requireCapability } from '@/lib/session';

/** Mark a single notification read. */
export async function markRead(formData: FormData): Promise<void> {
  await requireCapability('write');
  const id = z.string().uuid().parse(formData.get('id'));
  const db = getDb();
  await db
    .update(schema.notifications)
    .set({ readAt: new Date() })
    .where(eq(schema.notifications.id, id));
  revalidatePath('/notifications');
  revalidatePath('/', 'layout');
}

/** Mark every unread notification read. */
export async function markAllRead(): Promise<void> {
  const user = await requireCapability('write');
  const db = getDb();
  await db
    .update(schema.notifications)
    .set({ readAt: new Date() })
    .where(isNull(schema.notifications.readAt));
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'mark_all_read',
    entityType: 'notification',
  });
  revalidatePath('/notifications');
  revalidatePath('/', 'layout');
}

import 'server-only';
import { desc, isNull, sql } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import type { Severity } from '@overlord/core';

export interface NotificationRow {
  id: string;
  type: string;
  severity: Severity;
  title: string;
  body: string | null;
  entityType: string | null;
  entityId: string | null;
  readAt: Date | null;
  createdAt: Date;
}

export async function listRecent(limit = 100): Promise<NotificationRow[]> {
  const db = getDb();
  return db
    .select({
      id: schema.notifications.id,
      type: schema.notifications.type,
      severity: schema.notifications.severity,
      title: schema.notifications.title,
      body: schema.notifications.body,
      entityType: schema.notifications.entityType,
      entityId: schema.notifications.entityId,
      readAt: schema.notifications.readAt,
      createdAt: schema.notifications.createdAt,
    })
    .from(schema.notifications)
    .orderBy(desc(schema.notifications.createdAt))
    .limit(limit);
}

export async function unreadCount(): Promise<number> {
  const db = getDb();
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.notifications)
    .where(isNull(schema.notifications.readAt));
  return row?.n ?? 0;
}

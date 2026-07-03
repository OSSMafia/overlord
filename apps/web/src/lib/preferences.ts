import 'server-only';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';

export interface Preferences {
  calendarSyncEnabled: boolean;
  guideDismissed: boolean;
}

const DEFAULTS: Preferences = { calendarSyncEnabled: false, guideDismissed: false };

export async function getPreferences(appUserId: string): Promise<Preferences> {
  if (appUserId === '00000000-0000-0000-0000-000000000000') return DEFAULTS;
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.userPreferences)
    .where(eq(schema.userPreferences.appUserId, appUserId))
    .limit(1);
  const row = rows[0];
  return row
    ? { calendarSyncEnabled: row.calendarSyncEnabled, guideDismissed: row.guideDismissed }
    : DEFAULTS;
}

export async function upsertPreferences(
  appUserId: string,
  patch: Partial<Preferences>,
): Promise<void> {
  const db = getDb();
  await db
    .insert(schema.userPreferences)
    .values({ appUserId, ...patch })
    .onConflictDoUpdate({
      target: schema.userPreferences.appUserId,
      set: { ...patch, updatedAt: new Date() },
    });
}

import { getDb, schema, settings } from '@overlord/db';
import { eq } from 'drizzle-orm';
import { E2E_USER_ID } from '../src/lib/e2e';

/**
 * Prepare the DB for the e2e suite:
 *  - seed a real app_users row for the synthetic bypass owner so FK-bound
 *    writes (settings.updatedById, audit_log.actorId) succeed;
 *  - mark first-run setup complete so the (app) shell renders.
 */
export default async function globalSetup() {
  const db = getDb();
  await db
    .insert(schema.appUsers)
    .values({
      id: E2E_USER_ID,
      email: 'e2e@overlord.local',
      name: 'E2E Owner',
      role: 'owner',
      status: 'active',
    })
    .onConflictDoNothing();

  // Dismiss the how-to wizard so its modal overlay doesn't block e2e clicks.
  await db
    .insert(schema.userPreferences)
    .values({ appUserId: E2E_USER_ID, guideDismissed: true })
    .onConflictDoUpdate({
      target: schema.userPreferences.appUserId,
      set: { guideDismissed: true },
    });

  // Seed exactly one unread notification so the inbox + bell have content.
  await db
    .delete(schema.notifications)
    .where(eq(schema.notifications.dedupeKey, 'e2e-seed-notification'));
  await db.insert(schema.notifications).values({
    type: 'renewal_due',
    severity: 'high',
    channel: 'in_app',
    title: 'E2E renewal reminder',
    body: 'Seeded for the notifications e2e test.',
    dedupeKey: 'e2e-seed-notification',
  });

  await settings.setSetting('setup_complete', true, E2E_USER_ID);
  await settings.setSetting('reporting_currency', 'USD', E2E_USER_ID);
}

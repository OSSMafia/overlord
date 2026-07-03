import { index, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { notificationChannelEnum, notificationTypeEnum, severityEnum, pk } from './_shared';

/** In-app / email / Teams notifications produced by workflows & actions. */
export const notifications = pgTable(
  'notifications',
  {
    id: pk(),
    type: notificationTypeEnum('type').notNull(),
    severity: severityEnum('severity').notNull().default('medium'),
    channel: notificationChannelEnum('channel').notNull().default('in_app'),
    title: varchar('title', { length: 300 }).notNull(),
    body: text('body'),
    entityType: varchar('entity_type', { length: 64 }),
    entityId: uuid('entity_id'),
    /** Dedup key so a workflow doesn't re-notify for the same event. */
    dedupeKey: varchar('dedupe_key', { length: 300 }),
    readAt: timestamp('read_at', { withTimezone: true }),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('notifications_unread_idx').on(t.readAt),
    index('notifications_dedupe_idx').on(t.dedupeKey),
  ],
);

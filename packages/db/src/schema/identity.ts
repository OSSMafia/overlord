import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { appRoleEnum, entityStatusEnum, pk, timestamps } from './_shared';

/**
 * People who can log into Overlord. This doubles as the Entra allowlist:
 * a login is rejected unless an active row here matches the Entra identity.
 */
export const appUsers = pgTable(
  'app_users',
  {
    id: pk(),
    entraObjectId: varchar('entra_object_id', { length: 128 }),
    email: varchar('email', { length: 320 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    role: appRoleEnum('role').notNull().default('viewer'),
    status: entityStatusEnum('status').notNull().default('active'),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('app_users_email_uq').on(t.email),
    uniqueIndex('app_users_entra_uq').on(t.entraObjectId),
  ],
);

/**
 * Employees who may hold vendor seats or system access but need not use the
 * app. Distinct from appUsers on purpose (the "two people" model).
 */
export const internalPeople = pgTable(
  'internal_people',
  {
    id: pk(),
    name: varchar('name', { length: 200 }).notNull(),
    email: varchar('email', { length: 320 }).notNull(),
    department: varchar('department', { length: 120 }),
    title: varchar('title', { length: 120 }),
    status: entityStatusEnum('status').notNull().default('active'),
    notes: text('notes'),
    ...timestamps,
  },
  (t) => [uniqueIndex('internal_people_email_uq').on(t.email)],
);

/** Append-only audit trail. Every mutating server action writes one row. */
export const auditLog = pgTable(
  'audit_log',
  {
    id: pk(),
    actorId: uuid('actor_id').references(() => appUsers.id, { onDelete: 'set null' }),
    actorEmail: varchar('actor_email', { length: 320 }),
    action: varchar('action', { length: 64 }).notNull(),
    entityType: varchar('entity_type', { length: 64 }).notNull(),
    entityId: uuid('entity_id'),
    diff: jsonb('diff'),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('audit_log_entity_idx').on(t.entityType, t.entityId),
    index('audit_log_actor_idx').on(t.actorId),
  ],
);

/** Per-user preferences (calendar opt-in, wizard dismissal). One row per user. */
export const userPreferences = pgTable('user_preferences', {
  appUserId: uuid('app_user_id')
    .primaryKey()
    .references(() => appUsers.id, { onDelete: 'cascade' }),
  calendarSyncEnabled: boolean('calendar_sync_enabled').notNull().default(false),
  guideDismissed: boolean('guide_dismissed').notNull().default(false),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const appUsersRelations = relations(appUsers, ({ many, one }) => ({
  auditEntries: many(auditLog),
  preferences: one(userPreferences, {
    fields: [appUsers.id],
    references: [userPreferences.appUserId],
  }),
}));

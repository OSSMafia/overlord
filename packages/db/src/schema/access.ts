import { relations } from 'drizzle-orm';
import { index, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { accessSubjectTypeEnum, accessTargetTypeEnum, pk, timestamps } from './_shared';
import { externalPeople } from './contractors';
import { appUsers, internalPeople } from './identity';
import { subscriptions } from './vendors';
import { systems } from './systems';

/**
 * Who (internal employee OR contractor staff) has access to what (an internal
 * system OR a vendor subscription/platform). Nullable typed FKs model the
 * polymorphism while keeping referential integrity per side. Powers the Access
 * Map and one-click contractor offboarding.
 */
export const accessGrants = pgTable(
  'access_grants',
  {
    id: pk(),
    subjectType: accessSubjectTypeEnum('subject_type').notNull(),
    internalPersonId: uuid('internal_person_id').references(() => internalPeople.id, {
      onDelete: 'cascade',
    }),
    externalPersonId: uuid('external_person_id').references(() => externalPeople.id, {
      onDelete: 'cascade',
    }),
    targetType: accessTargetTypeEnum('target_type').notNull(),
    systemId: uuid('system_id').references(() => systems.id, { onDelete: 'cascade' }),
    subscriptionId: uuid('subscription_id').references(() => subscriptions.id, {
      onDelete: 'cascade',
    }),
    accessLevel: varchar('access_level', { length: 80 }),
    grantedById: uuid('granted_by_id').references(() => appUsers.id, { onDelete: 'set null' }),
    grantedAt: timestamp('granted_at', { withTimezone: true }).notNull().defaultNow(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    notes: text('notes'),
    ...timestamps,
  },
  (t) => [
    index('access_grants_internal_idx').on(t.internalPersonId),
    index('access_grants_external_idx').on(t.externalPersonId),
    index('access_grants_system_idx').on(t.systemId),
    index('access_grants_subscription_idx').on(t.subscriptionId),
  ],
);

export const accessGrantsRelations = relations(accessGrants, ({ one }) => ({
  internalPerson: one(internalPeople, {
    fields: [accessGrants.internalPersonId],
    references: [internalPeople.id],
  }),
  externalPerson: one(externalPeople, {
    fields: [accessGrants.externalPersonId],
    references: [externalPeople.id],
  }),
  system: one(systems, { fields: [accessGrants.systemId], references: [systems.id] }),
  subscription: one(subscriptions, {
    fields: [accessGrants.subscriptionId],
    references: [subscriptions.id],
  }),
}));

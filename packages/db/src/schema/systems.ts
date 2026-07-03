import { relations } from 'drizzle-orm';
import { index, integer, pgTable, text, uuid, varchar } from 'drizzle-orm/pg-core';
import { cloudProviderEnum, entityStatusEnum, pk, timestamps } from './_shared';
import { internalPeople } from './identity';

/** Internal systems / cloud accounts (Azure, AWS, DigitalOcean, ...). */
export const systems = pgTable(
  'systems',
  {
    id: pk(),
    name: varchar('name', { length: 200 }).notNull(),
    provider: cloudProviderEnum('provider').notNull().default('other'),
    accountIdentifier: varchar('account_identifier', { length: 200 }),
    environment: varchar('environment', { length: 60 }),
    ownerPersonId: uuid('owner_person_id').references(() => internalPeople.id, {
      onDelete: 'set null',
    }),
    /** Integer minor units per month, if tracked. */
    monthlyCostMinor: integer('monthly_cost_minor'),
    currency: varchar('currency', { length: 3 }).notNull().default('USD'),
    description: text('description'),
    status: entityStatusEnum('status').notNull().default('active'),
    ...timestamps,
  },
  (t) => [index('systems_provider_idx').on(t.provider)],
);

export const systemsRelations = relations(systems, ({ one }) => ({
  owner: one(internalPeople, {
    fields: [systems.ownerPersonId],
    references: [internalPeople.id],
  }),
}));

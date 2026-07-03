import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { billingCycleEnum, entityStatusEnum, pk, timestamps } from './_shared';
import { internalPeople } from './identity';

export const vendors = pgTable(
  'vendors',
  {
    id: pk(),
    name: varchar('name', { length: 200 }).notNull(),
    website: varchar('website', { length: 500 }),
    category: varchar('category', { length: 120 }),
    description: text('description'),
    status: entityStatusEnum('status').notNull().default('active'),
    ...timestamps,
  },
  (t) => [index('vendors_name_idx').on(t.name)],
);

export const vendorContacts = pgTable(
  'vendor_contacts',
  {
    id: pk(),
    vendorId: uuid('vendor_id')
      .notNull()
      .references(() => vendors.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 200 }).notNull(),
    email: varchar('email', { length: 320 }),
    phone: varchar('phone', { length: 50 }),
    role: varchar('role', { length: 120 }),
    isPrimary: boolean('is_primary').notNull().default(false),
    ...timestamps,
  },
  (t) => [index('vendor_contacts_vendor_idx').on(t.vendorId)],
);

/**
 * A recurring (or one-time) cost obligation to a vendor. Optional seat cap;
 * held seats are tracked in seatAssignments.
 */
export const subscriptions = pgTable(
  'subscriptions',
  {
    id: pk(),
    vendorId: uuid('vendor_id')
      .notNull()
      .references(() => vendors.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 200 }).notNull(),
    plan: varchar('plan', { length: 120 }),
    billingCycle: billingCycleEnum('billing_cycle').notNull().default('monthly'),
    /** Integer minor units (e.g. cents) per billing cycle. */
    amountMinor: integer('amount_minor').notNull().default(0),
    currency: varchar('currency', { length: 3 }).notNull().default('USD'),
    renewalDate: date('renewal_date'),
    autoRenew: boolean('auto_renew').notNull().default(true),
    /** Null = unmetered / no seat concept. */
    seatsTotal: integer('seats_total'),
    status: entityStatusEnum('status').notNull().default('active'),
    notes: text('notes'),
    ...timestamps,
  },
  (t) => [
    index('subscriptions_vendor_idx').on(t.vendorId),
    index('subscriptions_renewal_idx').on(t.renewalDate),
  ],
);

/** Which internal person holds a given subscription seat. */
export const seatAssignments = pgTable(
  'seat_assignments',
  {
    id: pk(),
    subscriptionId: uuid('subscription_id')
      .notNull()
      .references(() => subscriptions.id, { onDelete: 'cascade' }),
    internalPersonId: uuid('internal_person_id')
      .notNull()
      .references(() => internalPeople.id, { onDelete: 'cascade' }),
    grantedAt: timestamp('granted_at', { withTimezone: true }).notNull().defaultNow(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    notes: text('notes'),
    ...timestamps,
  },
  (t) => [
    index('seat_assignments_sub_idx').on(t.subscriptionId),
    index('seat_assignments_person_idx').on(t.internalPersonId),
    // A person holds at most one active seat per subscription.
    uniqueIndex('seat_assignments_active_uq')
      .on(t.subscriptionId, t.internalPersonId)
      .where(sql`revoked_at is null`),
  ],
);

export const vendorsRelations = relations(vendors, ({ many }) => ({
  contacts: many(vendorContacts),
  subscriptions: many(subscriptions),
}));

export const subscriptionsRelations = relations(subscriptions, ({ one, many }) => ({
  vendor: one(vendors, { fields: [subscriptions.vendorId], references: [vendors.id] }),
  seats: many(seatAssignments),
}));

export const seatAssignmentsRelations = relations(seatAssignments, ({ one }) => ({
  subscription: one(subscriptions, {
    fields: [seatAssignments.subscriptionId],
    references: [subscriptions.id],
  }),
  person: one(internalPeople, {
    fields: [seatAssignments.internalPersonId],
    references: [internalPeople.id],
  }),
}));

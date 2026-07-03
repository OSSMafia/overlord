import { relations } from 'drizzle-orm';
import { boolean, date, index, integer, pgTable, text, uuid, varchar } from 'drizzle-orm/pg-core';
import { billingCycleEnum, engagementTypeEnum, entityStatusEnum, pk, timestamps } from './_shared';
import { projects } from './projects';

export const contractors = pgTable(
  'contractors',
  {
    id: pk(),
    orgName: varchar('org_name', { length: 200 }).notNull(),
    website: varchar('website', { length: 500 }),
    category: varchar('category', { length: 120 }),
    engagementType: engagementTypeEnum('engagement_type').notNull().default('ongoing'),
    startDate: date('start_date'),
    endDate: date('end_date'),
    description: text('description'),
    status: entityStatusEnum('status').notNull().default('active'),
    ...timestamps,
  },
  (t) => [index('contractors_name_idx').on(t.orgName)],
);

/** Points of contact at the contractor organization. */
export const contractorContacts = pgTable(
  'contractor_contacts',
  {
    id: pk(),
    contractorId: uuid('contractor_id')
      .notNull()
      .references(() => contractors.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 200 }).notNull(),
    email: varchar('email', { length: 320 }),
    phone: varchar('phone', { length: 50 }),
    role: varchar('role', { length: 120 }),
    isPrimary: boolean('is_primary').notNull().default(false),
    ...timestamps,
  },
  (t) => [index('contractor_contacts_contractor_idx').on(t.contractorId)],
);

/**
 * Staff at the contractor org. These are the subjects of access grants
 * (which internal systems / vendor platforms they can touch).
 */
export const externalPeople = pgTable(
  'external_people',
  {
    id: pk(),
    contractorId: uuid('contractor_id')
      .notNull()
      .references(() => contractors.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 200 }).notNull(),
    email: varchar('email', { length: 320 }),
    role: varchar('role', { length: 120 }),
    status: entityStatusEnum('status').notNull().default('active'),
    ...timestamps,
  },
  (t) => [index('external_people_contractor_idx').on(t.contractorId)],
);

/** A contractor's obligation on a specific project. end_date null = ongoing. */
export const engagements = pgTable(
  'engagements',
  {
    id: pk(),
    contractorId: uuid('contractor_id')
      .notNull()
      .references(() => contractors.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id').references(() => projects.id, { onDelete: 'set null' }),
    description: text('description'),
    /** Integer minor units. */
    rateMinor: integer('rate_minor'),
    obligationMinor: integer('obligation_minor'),
    cadence: billingCycleEnum('cadence').default('monthly'),
    currency: varchar('currency', { length: 3 }).notNull().default('USD'),
    startDate: date('start_date'),
    endDate: date('end_date'),
    status: entityStatusEnum('status').notNull().default('active'),
    ...timestamps,
  },
  (t) => [
    index('engagements_contractor_idx').on(t.contractorId),
    index('engagements_project_idx').on(t.projectId),
  ],
);

export const contractorsRelations = relations(contractors, ({ many }) => ({
  contacts: many(contractorContacts),
  staff: many(externalPeople),
  engagements: many(engagements),
}));

export const engagementsRelations = relations(engagements, ({ one }) => ({
  contractor: one(contractors, {
    fields: [engagements.contractorId],
    references: [contractors.id],
  }),
  project: one(projects, { fields: [engagements.projectId], references: [projects.id] }),
}));

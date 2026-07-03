import { relations } from 'drizzle-orm';
import { date, index, pgTable, text, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';
import { entityStatusEnum, pk, timestamps } from './_shared';
import { contractors } from './contractors';
import { internalPeople } from './identity';
import { repositories } from './security';
import { systems } from './systems';
import { vendors } from './vendors';

export const projects = pgTable(
  'projects',
  {
    id: pk(),
    name: varchar('name', { length: 200 }).notNull(),
    description: text('description'),
    status: entityStatusEnum('status').notNull().default('active'),
    ownerPersonId: uuid('owner_person_id').references(() => internalPeople.id, {
      onDelete: 'set null',
    }),
    startDate: date('start_date'),
    targetDate: date('target_date'),
    ...timestamps,
  },
  (t) => [index('projects_name_idx').on(t.name)],
);

/** Link tables associate projects with the entities they depend on. */
export const projectVendors = pgTable(
  'project_vendors',
  {
    id: pk(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    vendorId: uuid('vendor_id')
      .notNull()
      .references(() => vendors.id, { onDelete: 'cascade' }),
    role: varchar('role', { length: 120 }),
    notes: text('notes'),
    ...timestamps,
  },
  (t) => [uniqueIndex('project_vendors_uq').on(t.projectId, t.vendorId)],
);

export const projectContractors = pgTable(
  'project_contractors',
  {
    id: pk(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    contractorId: uuid('contractor_id')
      .notNull()
      .references(() => contractors.id, { onDelete: 'cascade' }),
    role: varchar('role', { length: 120 }),
    notes: text('notes'),
    ...timestamps,
  },
  (t) => [uniqueIndex('project_contractors_uq').on(t.projectId, t.contractorId)],
);

export const projectSystems = pgTable(
  'project_systems',
  {
    id: pk(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    systemId: uuid('system_id')
      .notNull()
      .references(() => systems.id, { onDelete: 'cascade' }),
    notes: text('notes'),
    ...timestamps,
  },
  (t) => [uniqueIndex('project_systems_uq').on(t.projectId, t.systemId)],
);

export const projectRepositories = pgTable(
  'project_repositories',
  {
    id: pk(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    repositoryId: uuid('repository_id')
      .notNull()
      .references(() => repositories.id, { onDelete: 'cascade' }),
    ...timestamps,
  },
  (t) => [uniqueIndex('project_repositories_uq').on(t.projectId, t.repositoryId)],
);

export const projectsRelations = relations(projects, ({ one, many }) => ({
  owner: one(internalPeople, {
    fields: [projects.ownerPersonId],
    references: [internalPeople.id],
  }),
  vendors: many(projectVendors),
  contractors: many(projectContractors),
  systems: many(projectSystems),
  repositories: many(projectRepositories),
}));

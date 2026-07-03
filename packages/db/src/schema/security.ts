import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import {
  depSourceEnum,
  licenseCategoryEnum,
  severityEnum,
  vulnSourceEnum,
  vulnStatusEnum,
  pk,
  timestamps,
} from './_shared';
import { projects } from './projects';

/** GitHub repositories, synced via the GitHub App. */
export const repositories = pgTable(
  'repositories',
  {
    id: pk(),
    githubId: varchar('github_id', { length: 64 }).notNull(),
    fullName: varchar('full_name', { length: 300 }).notNull(),
    defaultBranch: varchar('default_branch', { length: 120 }),
    visibility: varchar('visibility', { length: 20 }),
    archived: boolean('archived').notNull().default(false),
    lastSyncedAt: timestamp('last_synced_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('repositories_github_id_uq').on(t.githubId),
    index('repositories_full_name_idx').on(t.fullName),
  ],
);

/** Snapshot of repo/team membership from GitHub. */
export const repoMembers = pgTable(
  'repo_members',
  {
    id: pk(),
    repositoryId: uuid('repository_id')
      .notNull()
      .references(() => repositories.id, { onDelete: 'cascade' }),
    login: varchar('login', { length: 120 }).notNull(),
    permission: varchar('permission', { length: 40 }),
    ...timestamps,
  },
  (t) => [uniqueIndex('repo_members_uq').on(t.repositoryId, t.login)],
);

/** SPDX license catalog; dependencies FK their license here for rollups. */
export const licenses = pgTable('licenses', {
  spdxId: varchar('spdx_id', { length: 120 }).primaryKey(),
  name: varchar('name', { length: 200 }).notNull(),
  category: licenseCategoryEnum('category').notNull().default('unknown'),
  notes: text('notes'),
  ...timestamps,
});

/** A package dependency of a project/repo, from SBOM or Dependabot. */
export const dependencies = pgTable(
  'dependencies',
  {
    id: pk(),
    repositoryId: uuid('repository_id').references(() => repositories.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id').references(() => projects.id, { onDelete: 'cascade' }),
    ecosystem: varchar('ecosystem', { length: 40 }).notNull(),
    packageName: varchar('package_name', { length: 300 }).notNull(),
    version: varchar('version', { length: 120 }),
    licenseSpdx: varchar('license_spdx', { length: 120 }).references(() => licenses.spdxId, {
      onDelete: 'set null',
    }),
    source: depSourceEnum('source').notNull(),
    direct: boolean('direct').notNull().default(false),
    ...timestamps,
  },
  (t) => [
    index('dependencies_repo_idx').on(t.repositoryId),
    index('dependencies_project_idx').on(t.projectId),
    uniqueIndex('dependencies_uq').on(t.repositoryId, t.ecosystem, t.packageName, t.version),
  ],
);

/** Container images (ACR) scanned by Defender for Cloud. */
export const containerImages = pgTable(
  'container_images',
  {
    id: pk(),
    registry: varchar('registry', { length: 200 }).notNull(),
    repository: varchar('repository', { length: 300 }).notNull(),
    tag: varchar('tag', { length: 200 }),
    digest: varchar('digest', { length: 200 }),
    projectId: uuid('project_id').references(() => projects.id, { onDelete: 'set null' }),
    lastScannedAt: timestamp('last_scanned_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [uniqueIndex('container_images_uq').on(t.registry, t.repository, t.digest)],
);

/**
 * Unified vulnerability record from GitHub/OSV/Defender. Polymorphic subject
 * (repo, project, or container image) so one Security view spans all sources.
 */
export const vulnerabilities = pgTable(
  'vulnerabilities',
  {
    id: pk(),
    source: vulnSourceEnum('source').notNull(),
    externalId: varchar('external_id', { length: 120 }).notNull(),
    severity: severityEnum('severity').notNull().default('medium'),
    packageName: varchar('package_name', { length: 300 }),
    affectedRange: varchar('affected_range', { length: 200 }),
    fixedVersion: varchar('fixed_version', { length: 120 }),
    repositoryId: uuid('repository_id').references(() => repositories.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id').references(() => projects.id, { onDelete: 'cascade' }),
    imageId: uuid('image_id').references(() => containerImages.id, { onDelete: 'cascade' }),
    status: vulnStatusEnum('status').notNull().default('open'),
    title: text('title'),
    url: varchar('url', { length: 600 }),
    firstSeen: timestamp('first_seen', { withTimezone: true }).notNull().defaultNow(),
    lastSeen: timestamp('last_seen', { withTimezone: true }).notNull().defaultNow(),
    ...timestamps,
  },
  (t) => [
    index('vulnerabilities_repo_idx').on(t.repositoryId),
    index('vulnerabilities_project_idx').on(t.projectId),
    index('vulnerabilities_severity_idx').on(t.severity),
    // Same advisory against the same subject is one row (upsert key).
    uniqueIndex('vulnerabilities_uq').on(
      t.source,
      t.externalId,
      t.repositoryId,
      t.imageId,
      t.packageName,
    ),
  ],
);

export const repositoriesRelations = relations(repositories, ({ many }) => ({
  members: many(repoMembers),
  dependencies: many(dependencies),
  vulnerabilities: many(vulnerabilities),
}));

export const dependenciesRelations = relations(dependencies, ({ one }) => ({
  repository: one(repositories, {
    fields: [dependencies.repositoryId],
    references: [repositories.id],
  }),
  license: one(licenses, { fields: [dependencies.licenseSpdx], references: [licenses.spdxId] }),
}));

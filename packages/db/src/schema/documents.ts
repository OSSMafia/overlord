import { relations } from 'drizzle-orm';
import {
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { contractEntityTypeEnum, docTypeEnum, pk, reviewStatusEnum, timestamps } from './_shared';
import { appUsers } from './identity';

/**
 * Contract records (MSA/SOW/NDA/...) attached to a vendor or contractor. The
 * document is metadata; each uploaded file is a `document_versions` row so a
 * redlined MSA can be uploaded as a new version while prior versions remain
 * viewable. `currentVersionId` points at the latest version.
 */
export const documents = pgTable(
  'documents',
  {
    id: pk(),
    entityType: contractEntityTypeEnum('entity_type'),
    entityId: uuid('entity_id'),
    docType: docTypeEnum('doc_type').notNull().default('other'),
    title: varchar('title', { length: 300 }).notNull(),
    currentVersionId: uuid('current_version_id'),
    effectiveDate: date('effective_date'),
    expiryDate: date('expiry_date'),
    valueMinor: integer('value_minor'),
    currency: varchar('currency', { length: 3 }).notNull().default('USD'),
    uploadedById: uuid('uploaded_by_id').references(() => appUsers.id, { onDelete: 'set null' }),
    notes: text('notes'),
    ...timestamps,
  },
  (t) => [
    index('documents_entity_idx').on(t.entityType, t.entityId),
    index('documents_expiry_idx').on(t.expiryDate),
  ],
);

/** One uploaded file (version) of a document. Blob lives in Azure Blob / local fs. */
export const documentVersions = pgTable(
  'document_versions',
  {
    id: pk(),
    documentId: uuid('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    versionNumber: integer('version_number').notNull(),
    blobKey: varchar('blob_key', { length: 500 }).notNull(),
    contentType: varchar('content_type', { length: 120 }).notNull().default('application/pdf'),
    sizeBytes: integer('size_bytes'),
    note: text('note'),
    uploadedById: uuid('uploaded_by_id').references(() => appUsers.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('document_versions_uq').on(t.documentId, t.versionNumber)],
);

/**
 * A Claude review of a specific document version. Runs as a fire-and-forget
 * Temporal workflow; `status` + `workflowId`/`runId` are written here and
 * updated by the workflow, so a user who navigates away returns to the result.
 */
export const documentReviews = pgTable(
  'document_reviews',
  {
    id: pk(),
    documentId: uuid('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    documentVersionId: uuid('document_version_id')
      .notNull()
      .references(() => documentVersions.id, { onDelete: 'cascade' }),
    model: varchar('model', { length: 80 }).notNull(),
    status: reviewStatusEnum('status').notNull().default('pending'),
    workflowId: varchar('workflow_id', { length: 200 }),
    runId: varchar('run_id', { length: 200 }),
    summary: text('summary'),
    result: jsonb('result'),
    tokensUsed: integer('tokens_used'),
    error: text('error'),
    requestedById: uuid('requested_by_id').references(() => appUsers.id, { onDelete: 'set null' }),
    startedAt: timestamp('started_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index('document_reviews_document_idx').on(t.documentId),
    // One review row per version (latest wins); re-review updates in place.
    uniqueIndex('document_reviews_version_uq').on(t.documentVersionId),
  ],
);

export const documentsRelations = relations(documents, ({ many }) => ({
  versions: many(documentVersions),
  reviews: many(documentReviews),
}));

export const documentVersionsRelations = relations(documentVersions, ({ one }) => ({
  document: one(documents, { fields: [documentVersions.documentId], references: [documents.id] }),
}));

export const documentReviewsRelations = relations(documentReviews, ({ one }) => ({
  document: one(documents, { fields: [documentReviews.documentId], references: [documents.id] }),
  version: one(documentVersions, {
    fields: [documentReviews.documentVersionId],
    references: [documentVersions.id],
  }),
}));

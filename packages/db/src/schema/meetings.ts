import { relations } from 'drizzle-orm';
import { index, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';
import { pk, timestamps } from './_shared';
import { contractors } from './contractors';
import { documents } from './documents';
import { appUsers } from './identity';

/**
 * A contractor meeting the user has annotated. Live events come from Microsoft
 * Graph (per-user delegated calendar) and are merged with these rows by
 * `graphEventId`; a row exists only once notes/documents are attached.
 */
export const contractorMeetings = pgTable(
  'contractor_meetings',
  {
    id: pk(),
    contractorId: uuid('contractor_id')
      .notNull()
      .references(() => contractors.id, { onDelete: 'cascade' }),
    graphEventId: varchar('graph_event_id', { length: 512 }).notNull(),
    subject: varchar('subject', { length: 500 }),
    organizer: varchar('organizer', { length: 320 }),
    startsAt: timestamp('starts_at', { withTimezone: true }),
    endsAt: timestamp('ends_at', { withTimezone: true }),
    webLink: varchar('web_link', { length: 1000 }),
    ...timestamps,
  },
  (t) => [uniqueIndex('contractor_meetings_uq').on(t.contractorId, t.graphEventId)],
);

export const contractorMeetingNotes = pgTable(
  'contractor_meeting_notes',
  {
    id: pk(),
    meetingId: uuid('meeting_id')
      .notNull()
      .references(() => contractorMeetings.id, { onDelete: 'cascade' }),
    authorId: uuid('author_id').references(() => appUsers.id, { onDelete: 'set null' }),
    body: text('body').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('contractor_meeting_notes_meeting_idx').on(t.meetingId)],
);

/** Attach a document (contract, agenda, etc.) to a meeting. */
export const contractorMeetingDocuments = pgTable(
  'contractor_meeting_documents',
  {
    id: pk(),
    meetingId: uuid('meeting_id')
      .notNull()
      .references(() => contractorMeetings.id, { onDelete: 'cascade' }),
    documentId: uuid('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('contractor_meeting_documents_uq').on(t.meetingId, t.documentId)],
);

export const contractorMeetingsRelations = relations(contractorMeetings, ({ one, many }) => ({
  contractor: one(contractors, {
    fields: [contractorMeetings.contractorId],
    references: [contractors.id],
  }),
  notes: many(contractorMeetingNotes),
  documents: many(contractorMeetingDocuments),
}));

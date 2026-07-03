import 'server-only';
import {
  getCalendarView,
  matchContractorMeetings,
  totalMeetingHours,
} from '@overlord/integrations/graph';
import type { CalendarEvent } from '@overlord/integrations/graph';
import { and, eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';

export interface MeetingAnnotation {
  meetingId: string;
  notes: { id: string; body: string; createdAt: Date }[];
  documents: { attachmentId: string; documentId: string; title: string }[];
}

export interface ContractorMeetings {
  contractorName: string;
  events: CalendarEvent[];
  totalHours: number;
  annotations: Record<string, MeetingAnnotation>;
  /** Documents belonging to this contractor, available to attach to a meeting. */
  contractorDocuments: { id: string; title: string }[];
}

async function contractorEmails(contractorId: string): Promise<string[]> {
  const db = getDb();
  const staff = await db
    .select({ email: schema.externalPeople.email })
    .from(schema.externalPeople)
    .where(eq(schema.externalPeople.contractorId, contractorId));
  const contacts = await db
    .select({ email: schema.contractorContacts.email })
    .from(schema.contractorContacts)
    .where(eq(schema.contractorContacts.contractorId, contractorId));
  return [...staff, ...contacts].map((r) => r.email).filter((e): e is string => !!e);
}

/** Fetch + match the signed-in user's calendar to a contractor's people. */
export async function getContractorMeetings(
  contractorId: string,
  accessToken: string,
): Promise<ContractorMeetings | null> {
  const db = getDb();
  const [contractor] = await db
    .select({ orgName: schema.contractors.orgName })
    .from(schema.contractors)
    .where(eq(schema.contractors.id, contractorId))
    .limit(1);
  if (!contractor) return null;

  const emails = await contractorEmails(contractorId);

  const now = Date.now();
  const events = await getCalendarView(accessToken, {
    startISO: new Date(now - 180 * 86_400_000).toISOString(),
    endISO: new Date(now + 90 * 86_400_000).toISOString(),
  }).catch(() => [] as CalendarEvent[]);

  const matched = matchContractorMeetings(events, emails);

  // Load persisted annotations for these events.
  const persisted = await db
    .select()
    .from(schema.contractorMeetings)
    .where(eq(schema.contractorMeetings.contractorId, contractorId));
  const annotations: Record<string, MeetingAnnotation> = {};
  for (const m of persisted) {
    const notes = await db
      .select({
        id: schema.contractorMeetingNotes.id,
        body: schema.contractorMeetingNotes.body,
        createdAt: schema.contractorMeetingNotes.createdAt,
      })
      .from(schema.contractorMeetingNotes)
      .where(eq(schema.contractorMeetingNotes.meetingId, m.id));
    const docs = await db
      .select({
        attachmentId: schema.contractorMeetingDocuments.id,
        documentId: schema.documents.id,
        title: schema.documents.title,
      })
      .from(schema.contractorMeetingDocuments)
      .innerJoin(
        schema.documents,
        eq(schema.documents.id, schema.contractorMeetingDocuments.documentId),
      )
      .where(eq(schema.contractorMeetingDocuments.meetingId, m.id));
    annotations[m.graphEventId] = { meetingId: m.id, notes, documents: docs };
  }

  const contractorDocuments = await db
    .select({ id: schema.documents.id, title: schema.documents.title })
    .from(schema.documents)
    .where(
      and(
        eq(schema.documents.entityType, 'contractor'),
        eq(schema.documents.entityId, contractorId),
      ),
    );

  return {
    contractorName: contractor.orgName,
    events: matched,
    totalHours: totalMeetingHours(matched),
    annotations,
    contractorDocuments,
  };
}

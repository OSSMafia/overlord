'use server';

import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getDb, schema, writeAudit } from '@/lib/db';
import { requireCapability } from '@/lib/session';

export interface ActionState {
  ok?: boolean;
  error?: string;
}

const NoteInput = z.object({
  contractorId: z.string().uuid(),
  graphEventId: z.string().min(1),
  subject: z.string().optional(),
  startsAt: z.string().optional(),
  endsAt: z.string().optional(),
  webLink: z.string().optional(),
  body: z.string().trim().min(1).max(4000),
});

/** Attach a note to a contractor meeting, creating the meeting row if needed. */
export async function addMeetingNote(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireCapability('write');
  const parsed = NoteInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: 'Invalid input' };
  const { contractorId, graphEventId, subject, startsAt, endsAt, webLink, body } = parsed.data;

  const db = getDb();
  const [meeting] = await db
    .insert(schema.contractorMeetings)
    .values({
      contractorId,
      graphEventId,
      subject: subject || null,
      startsAt: startsAt ? new Date(startsAt) : null,
      endsAt: endsAt ? new Date(endsAt) : null,
      webLink: webLink || null,
    })
    .onConflictDoUpdate({
      target: [schema.contractorMeetings.contractorId, schema.contractorMeetings.graphEventId],
      set: { subject: subject || null },
    })
    .returning({ id: schema.contractorMeetings.id });

  await db
    .insert(schema.contractorMeetingNotes)
    .values({ meetingId: meeting!.id, authorId: user.appUserId, body });

  revalidatePath(`/contractors/${contractorId}`);
  return { ok: true };
}

const AttachInput = z.object({
  contractorId: z.string().uuid(),
  graphEventId: z.string().min(1),
  subject: z.string().optional(),
  startsAt: z.string().optional(),
  endsAt: z.string().optional(),
  webLink: z.string().optional(),
  documentId: z.string().uuid(),
});

/** Attach an existing contractor document to a meeting (creating the row if needed). */
export async function attachMeetingDocument(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireCapability('write');
  const parsed = AttachInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: 'Pick a document' };
  const { contractorId, graphEventId, subject, startsAt, endsAt, webLink, documentId } =
    parsed.data;

  const db = getDb();
  const [meeting] = await db
    .insert(schema.contractorMeetings)
    .values({
      contractorId,
      graphEventId,
      subject: subject || null,
      startsAt: startsAt ? new Date(startsAt) : null,
      endsAt: endsAt ? new Date(endsAt) : null,
      webLink: webLink || null,
    })
    .onConflictDoUpdate({
      target: [schema.contractorMeetings.contractorId, schema.contractorMeetings.graphEventId],
      set: { subject: subject || null },
    })
    .returning({ id: schema.contractorMeetings.id });

  await db
    .insert(schema.contractorMeetingDocuments)
    .values({ meetingId: meeting!.id, documentId })
    .onConflictDoNothing();

  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'attach_document',
    entityType: 'contractor_meeting',
    entityId: meeting!.id,
    diff: { documentId },
  });
  revalidatePath(`/contractors/${contractorId}`);
  return { ok: true };
}

/** Detach a document from a meeting. */
export async function detachMeetingDocument(formData: FormData): Promise<void> {
  const user = await requireCapability('write');
  const attachmentId = z.string().uuid().parse(formData.get('attachmentId'));
  const contractorId = z.string().uuid().parse(formData.get('contractorId'));
  const db = getDb();
  await db
    .delete(schema.contractorMeetingDocuments)
    .where(eq(schema.contractorMeetingDocuments.id, attachmentId));
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'detach_document',
    entityType: 'contractor_meeting',
    entityId: attachmentId,
  });
  revalidatePath(`/contractors/${contractorId}`);
}

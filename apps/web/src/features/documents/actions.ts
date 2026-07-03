'use server';

import { toMinor } from '@overlord/core';
import { settings } from '@overlord/db';
import { putBlob } from '@overlord/integrations/blob';
import { desc, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getDb, schema, writeAudit } from '@/lib/db';
import { requireCapability } from '@/lib/session';
import { getTemporal } from '@/lib/temporal';

export interface ActionState {
  ok?: boolean;
  error?: string;
  message?: string;
}

const MAX_BYTES = 32 * 1024 * 1024; // 32MB (Claude PDF limit)

async function storeVersion(
  documentId: string,
  file: File,
  actorId: string,
  note?: string,
): Promise<string> {
  const db = getDb();
  const buf = Buffer.from(await file.arrayBuffer());
  if (buf.byteLength === 0) throw new Error('Empty file');
  if (buf.byteLength > MAX_BYTES) throw new Error('File exceeds 32MB');

  const existing = await db
    .select({ n: schema.documentVersions.versionNumber })
    .from(schema.documentVersions)
    .where(eq(schema.documentVersions.documentId, documentId))
    .orderBy(desc(schema.documentVersions.versionNumber))
    .limit(1);
  const versionNumber = (existing[0]?.n ?? 0) + 1;
  const blobKey = `documents/${documentId}/${versionNumber}.pdf`;
  await putBlob(blobKey, buf, file.type || 'application/pdf');

  const [version] = await db
    .insert(schema.documentVersions)
    .values({
      documentId,
      versionNumber,
      blobKey,
      contentType: file.type || 'application/pdf',
      sizeBytes: buf.byteLength,
      note: note || null,
      uploadedById: actorId,
    })
    .returning({ id: schema.documentVersions.id });

  await db
    .update(schema.documents)
    .set({ currentVersionId: version!.id, updatedAt: new Date() })
    .where(eq(schema.documents.id, documentId));
  return version!.id;
}

const MetaInput = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(1).max(300),
  docType: z.enum(['MSA', 'SOW', 'NDA', 'order_form', 'amendment', 'other']),
  effectiveDate: z.string().trim().optional(),
  expiryDate: z.string().trim().optional(),
  value: z.string().trim().optional(),
});

/** Edit a document's metadata (title, type, dates, value). */
export async function updateDocumentMeta(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireCapability('write');
  const parsed = MetaInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  const d = parsed.data;
  const db = getDb();
  await db
    .update(schema.documents)
    .set({
      title: d.title,
      docType: d.docType,
      effectiveDate: d.effectiveDate || null,
      expiryDate: d.expiryDate || null,
      valueMinor: d.value ? toMinor(d.value) : null,
      updatedAt: new Date(),
    })
    .where(eq(schema.documents.id, d.id));
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'update',
    entityType: 'document',
    entityId: d.id,
  });
  revalidatePath(`/contracts/${d.id}`);
  return { ok: true, message: 'Details saved.' };
}

const CreateDoc = z.object({
  title: z.string().trim().min(1).max(300),
  docType: z.enum(['MSA', 'SOW', 'NDA', 'order_form', 'amendment', 'other']),
});

/** Create a document from an uploaded PDF (becomes version 1). */
export async function uploadDocument(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireCapability('write');
  const parsed = CreateDoc.safeParse({
    title: formData.get('title'),
    docType: formData.get('docType'),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) return { error: 'A PDF file is required' };

  const db = getDb();
  const [doc] = await db
    .insert(schema.documents)
    .values({
      title: parsed.data.title,
      docType: parsed.data.docType,
      uploadedById: user.appUserId,
    })
    .returning({ id: schema.documents.id });

  try {
    await storeVersion(doc!.id, file, user.appUserId);
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Upload failed' };
  }

  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'create',
    entityType: 'document',
    entityId: doc!.id,
    diff: { title: parsed.data.title, docType: parsed.data.docType },
  });
  redirect(`/contracts/${doc!.id}`);
}

/** Upload a new version (e.g. a redlined MSA) of an existing document. */
export async function uploadVersion(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireCapability('write');
  const documentId = z.string().uuid().parse(formData.get('documentId'));
  const note = (formData.get('note') as string) || undefined;
  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) return { error: 'A PDF file is required' };

  try {
    await storeVersion(documentId, file, user.appUserId, note);
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Upload failed' };
  }
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'add_version',
    entityType: 'document',
    entityId: documentId,
  });
  revalidatePath(`/contracts/${documentId}`);
  return { ok: true, message: 'New version uploaded.' };
}

/**
 * Fire-and-forget Claude review of a document version. Creates/updates the
 * `document_reviews` row and starts a durable Temporal workflow; status is
 * tracked in the DB so the user can navigate away and return.
 */
export async function requestReview(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireCapability('write');
  const versionId = z.string().uuid().parse(formData.get('versionId'));

  const claude = await settings.loadClaudeConfig();
  if (!claude.apiKey) return { error: 'Add a Claude API key in Settings → Claude first.' };

  const db = getDb();
  const [version] = await db
    .select({ documentId: schema.documentVersions.documentId })
    .from(schema.documentVersions)
    .where(eq(schema.documentVersions.id, versionId))
    .limit(1);
  if (!version) return { error: 'Version not found' };

  // Upsert the review row to a fresh pending state (supports retry).
  const [review] = await db
    .insert(schema.documentReviews)
    .values({
      documentId: version.documentId,
      documentVersionId: versionId,
      model: claude.model,
      status: 'pending',
      requestedById: user.appUserId,
    })
    .onConflictDoUpdate({
      target: schema.documentReviews.documentVersionId,
      set: {
        status: 'pending',
        model: claude.model,
        summary: null,
        result: null,
        error: null,
        workflowId: null,
        runId: null,
        startedAt: null,
        completedAt: null,
        requestedById: user.appUserId,
      },
    })
    .returning({ id: schema.documentReviews.id });

  const workflowId = `review-${versionId}`;
  try {
    const { client, taskQueue } = await getTemporal();
    const handle = await client.workflow.start('reviewDocument', {
      taskQueue,
      workflowId,
      args: [review!.id],
    });
    await db
      .update(schema.documentReviews)
      .set({ status: 'running', workflowId: handle.workflowId, runId: handle.firstExecutionRunId })
      .where(eq(schema.documentReviews.id, review!.id));
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    // Duplicate in-flight run is fine (idempotent): reconcile the row to the
    // existing workflow so it doesn't stay stranded in `pending` with null ids.
    if (/already started|WorkflowExecutionAlreadyStarted/i.test(msg)) {
      try {
        const { client } = await getTemporal();
        const handle = client.workflow.getHandle(workflowId);
        const desc = await handle.describe();
        await db
          .update(schema.documentReviews)
          .set({ status: 'running', workflowId, runId: desc.runId })
          .where(eq(schema.documentReviews.id, review!.id));
      } catch {
        // Best-effort reconcile; the workflow itself will finalize the row.
        await db
          .update(schema.documentReviews)
          .set({ status: 'running', workflowId })
          .where(eq(schema.documentReviews.id, review!.id));
      }
    } else {
      await db
        .update(schema.documentReviews)
        .set({ status: 'failed', error: `Could not start review: ${msg}` })
        .where(eq(schema.documentReviews.id, review!.id));
      return { error: `Could not start review: ${msg}` };
    }
  }

  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'request_review',
    entityType: 'document',
    entityId: version.documentId,
    diff: { versionId },
  });
  revalidatePath(`/contracts/${version.documentId}`);
  return { ok: true, message: 'Review started.' };
}

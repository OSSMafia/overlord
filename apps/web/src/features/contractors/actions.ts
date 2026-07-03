'use server';

import { BILLING_CYCLES, ENGAGEMENT_TYPES, ENTITY_STATUS, toMinor } from '@overlord/core';
import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getDb, schema, writeAudit } from '@/lib/db';
import { requireCapability } from '@/lib/session';

export interface ActionState {
  ok?: boolean;
  error?: string;
}

async function actor() {
  return requireCapability('write');
}

const ContractorInput = z.object({
  orgName: z.string().trim().min(1).max(200),
  website: z.string().trim().url().max(500).optional().or(z.literal('')),
  category: z.string().trim().max(120).optional().or(z.literal('')),
  engagementType: z.enum(ENGAGEMENT_TYPES),
  description: z.string().trim().max(2000).optional().or(z.literal('')),
  status: z.enum(ENTITY_STATUS).optional(),
});

function toValues(d: z.infer<typeof ContractorInput>) {
  return {
    orgName: d.orgName,
    website: d.website || null,
    category: d.category || null,
    engagementType: d.engagementType,
    description: d.description || null,
    status: d.status ?? 'active',
  };
}

export async function createContractor(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await actor();
  const parsed = ContractorInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  const db = getDb();
  const [row] = await db
    .insert(schema.contractors)
    .values(toValues(parsed.data))
    .returning({ id: schema.contractors.id });
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'create',
    entityType: 'contractor',
    entityId: row!.id,
    diff: { orgName: parsed.data.orgName },
  });
  redirect(`/contractors/${row!.id}`);
}

export async function updateContractor(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await actor();
  const id = z.string().uuid().parse(formData.get('id'));
  const parsed = ContractorInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  const db = getDb();
  await db
    .update(schema.contractors)
    .set({ ...toValues(parsed.data), updatedAt: new Date() })
    .where(eq(schema.contractors.id, id));
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'update',
    entityType: 'contractor',
    entityId: id,
  });
  revalidatePath(`/contractors/${id}`);
  return { ok: true };
}

// ── staff (external_people) ──
export async function addStaff(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await actor();
  const input = z
    .object({
      contractorId: z.string().uuid(),
      name: z.string().trim().min(1).max(200),
      email: z.string().trim().email().optional().or(z.literal('')),
      role: z.string().trim().max(120).optional(),
    })
    .safeParse(Object.fromEntries(formData));
  if (!input.success) return { error: input.error.issues[0]?.message ?? 'Invalid input' };
  const d = input.data;
  const db = getDb();
  await db.insert(schema.externalPeople).values({
    contractorId: d.contractorId,
    name: d.name,
    email: d.email || null,
    role: d.role || null,
  });
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'create',
    entityType: 'external_person',
    entityId: d.contractorId,
  });
  revalidatePath(`/contractors/${d.contractorId}`);
  return { ok: true };
}

export async function deleteStaff(formData: FormData): Promise<void> {
  const user = await actor();
  const id = z.string().uuid().parse(formData.get('id'));
  const contractorId = z.string().uuid().parse(formData.get('contractorId'));
  const db = getDb();
  await db.delete(schema.externalPeople).where(eq(schema.externalPeople.id, id));
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'delete',
    entityType: 'external_person',
    entityId: id,
  });
  revalidatePath(`/contractors/${contractorId}`);
}

// ── engagements ──
export async function createEngagement(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await actor();
  const input = z
    .object({
      contractorId: z.string().uuid(),
      projectId: z.string().uuid().optional().or(z.literal('')),
      description: z.string().trim().max(1000).optional(),
      obligation: z.string().trim().optional(),
      cadence: z.enum(BILLING_CYCLES).optional(),
      startDate: z.string().trim().optional(),
      endDate: z.string().trim().optional(),
    })
    .safeParse(Object.fromEntries(formData));
  if (!input.success) return { error: input.error.issues[0]?.message ?? 'Invalid input' };
  const d = input.data;
  const db = getDb();
  await db.insert(schema.engagements).values({
    contractorId: d.contractorId,
    projectId: d.projectId || null,
    description: d.description || null,
    obligationMinor: d.obligation ? toMinor(d.obligation) : null,
    cadence: d.cadence ?? 'monthly',
    startDate: d.startDate || null,
    endDate: d.endDate || null,
  });
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'create',
    entityType: 'engagement',
    entityId: d.contractorId,
  });
  revalidatePath(`/contractors/${d.contractorId}`);
  return { ok: true };
}

export async function deleteEngagement(formData: FormData): Promise<void> {
  const user = await actor();
  const id = z.string().uuid().parse(formData.get('id'));
  const contractorId = z.string().uuid().parse(formData.get('contractorId'));
  const db = getDb();
  await db.delete(schema.engagements).where(eq(schema.engagements.id, id));
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'delete',
    entityType: 'engagement',
    entityId: id,
  });
  revalidatePath(`/contractors/${contractorId}`);
}

// ── contacts ──
export async function addContractorContact(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await actor();
  const input = z
    .object({
      contractorId: z.string().uuid(),
      name: z.string().trim().min(1).max(200),
      email: z.string().trim().email().optional().or(z.literal('')),
      role: z.string().trim().max(120).optional(),
    })
    .safeParse(Object.fromEntries(formData));
  if (!input.success) return { error: input.error.issues[0]?.message ?? 'Invalid input' };
  const d = input.data;
  const db = getDb();
  await db.insert(schema.contractorContacts).values({
    contractorId: d.contractorId,
    name: d.name,
    email: d.email || null,
    role: d.role || null,
  });
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'create',
    entityType: 'contractor_contact',
    entityId: d.contractorId,
  });
  revalidatePath(`/contractors/${d.contractorId}`);
  return { ok: true };
}

export async function deleteContractorContact(formData: FormData): Promise<void> {
  const user = await actor();
  const id = z.string().uuid().parse(formData.get('id'));
  const contractorId = z.string().uuid().parse(formData.get('contractorId'));
  const db = getDb();
  await db.delete(schema.contractorContacts).where(eq(schema.contractorContacts.id, id));
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'delete',
    entityType: 'contractor_contact',
    entityId: id,
  });
  revalidatePath(`/contractors/${contractorId}`);
}

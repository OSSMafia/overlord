'use server';

import { BILLING_CYCLES, ENTITY_STATUS, toMinor } from '@overlord/core';
import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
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

// ── vendor edit ──
const VendorEdit = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(200),
  website: z.string().trim().url().max(500).optional().or(z.literal('')),
  category: z.string().trim().max(120).optional().or(z.literal('')),
  description: z.string().trim().max(2000).optional().or(z.literal('')),
  status: z.enum(ENTITY_STATUS),
});

export async function updateVendor(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await actor();
  const parsed = VendorEdit.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  const { id, name, website, category, description, status } = parsed.data;
  const db = getDb();
  await db
    .update(schema.vendors)
    .set({
      name,
      website: website || null,
      category: category || null,
      description: description || null,
      status,
      updatedAt: new Date(),
    })
    .where(eq(schema.vendors.id, id));
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'update',
    entityType: 'vendor',
    entityId: id,
  });
  revalidatePath(`/vendors/${id}`);
  return { ok: true };
}

// ── subscriptions ──
const SubInput = z.object({
  vendorId: z.string().uuid(),
  name: z.string().trim().min(1).max(200),
  plan: z.string().trim().max(120).optional(),
  billingCycle: z.enum(BILLING_CYCLES),
  amount: z.string().trim().optional(),
  currency: z.string().trim().length(3).optional(),
  renewalDate: z.string().trim().optional(),
  seatsTotal: z.string().trim().optional(),
});

export async function createSubscription(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await actor();
  const parsed = SubInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  const d = parsed.data;
  const db = getDb();
  await db.insert(schema.subscriptions).values({
    vendorId: d.vendorId,
    name: d.name,
    plan: d.plan || null,
    billingCycle: d.billingCycle,
    amountMinor: d.amount ? toMinor(d.amount) : 0,
    currency: d.currency || 'USD',
    renewalDate: d.renewalDate || null,
    seatsTotal: d.seatsTotal ? Number(d.seatsTotal) : null,
  });
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'create',
    entityType: 'subscription',
    entityId: d.vendorId,
    diff: { name: d.name },
  });
  revalidatePath(`/vendors/${d.vendorId}`);
  return { ok: true };
}

export async function deleteSubscription(formData: FormData): Promise<void> {
  const user = await actor();
  const id = z.string().uuid().parse(formData.get('id'));
  const vendorId = z.string().uuid().parse(formData.get('vendorId'));
  const db = getDb();
  await db.delete(schema.subscriptions).where(eq(schema.subscriptions.id, id));
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'delete',
    entityType: 'subscription',
    entityId: id,
  });
  revalidatePath(`/vendors/${vendorId}`);
}

// ── seats ──
export async function assignSeat(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await actor();
  const subscriptionId = z.string().uuid().parse(formData.get('subscriptionId'));
  const vendorId = z.string().uuid().parse(formData.get('vendorId'));
  const internalPersonId = z.string().uuid().safeParse(formData.get('internalPersonId'));
  if (!internalPersonId.success) return { error: 'Pick a person' };
  const db = getDb();
  await db
    .insert(schema.seatAssignments)
    .values({ subscriptionId, internalPersonId: internalPersonId.data })
    .onConflictDoNothing();
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'grant_seat',
    entityType: 'subscription',
    entityId: subscriptionId,
    diff: { internalPersonId: internalPersonId.data },
  });
  revalidatePath(`/vendors/${vendorId}`);
  return { ok: true };
}

export async function revokeSeat(formData: FormData): Promise<void> {
  const user = await actor();
  const assignmentId = z.string().uuid().parse(formData.get('assignmentId'));
  const vendorId = z.string().uuid().parse(formData.get('vendorId'));
  const db = getDb();
  await db
    .update(schema.seatAssignments)
    .set({ revokedAt: new Date() })
    .where(eq(schema.seatAssignments.id, assignmentId));
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'revoke_seat',
    entityType: 'subscription',
    entityId: assignmentId,
  });
  revalidatePath(`/vendors/${vendorId}`);
}

// ── contacts ──
const ContactInput = z.object({
  vendorId: z.string().uuid(),
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().email().optional().or(z.literal('')),
  phone: z.string().trim().max(50).optional(),
  role: z.string().trim().max(120).optional(),
});

export async function addVendorContact(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await actor();
  const parsed = ContactInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  const d = parsed.data;
  const db = getDb();
  await db.insert(schema.vendorContacts).values({
    vendorId: d.vendorId,
    name: d.name,
    email: d.email || null,
    phone: d.phone || null,
    role: d.role || null,
  });
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'create',
    entityType: 'vendor_contact',
    entityId: d.vendorId,
  });
  revalidatePath(`/vendors/${d.vendorId}`);
  return { ok: true };
}

export async function deleteVendorContact(formData: FormData): Promise<void> {
  const user = await actor();
  const id = z.string().uuid().parse(formData.get('id'));
  const vendorId = z.string().uuid().parse(formData.get('vendorId'));
  const db = getDb();
  await db.delete(schema.vendorContacts).where(eq(schema.vendorContacts.id, id));
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'delete',
    entityType: 'vendor_contact',
    entityId: id,
  });
  revalidatePath(`/vendors/${vendorId}`);
}

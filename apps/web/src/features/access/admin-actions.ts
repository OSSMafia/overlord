'use server';

import { APP_ROLES, can } from '@overlord/core';
import { and, eq, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getDb, schema, writeAudit } from '@/lib/db';
import { requireCapability } from '@/lib/session';

export interface ActionState {
  ok?: boolean;
  error?: string;
}

/** Thrown inside a transaction to abort with a user-facing message. */
class GuardError extends Error {}

type Tx = Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0];

async function countActiveOwners(tx: Tx): Promise<number> {
  const [row] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.appUsers)
    .where(and(eq(schema.appUsers.role, 'owner'), eq(schema.appUsers.status, 'active')));
  return row?.n ?? 0;
}

const AppUserInput = z.object({
  email: z.string().trim().email().max(320),
  name: z.string().trim().min(1).max(200),
  role: z.enum(APP_ROLES),
});

/** Add (or reactivate) an allowlisted app user. */
export async function addAppUser(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireCapability('manage_users');
  const parsed = AppUserInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  const { email, name, role } = parsed.data;
  // Only an owner may create/grant the owner role.
  if (role === 'owner' && !can(user.role, 'transfer_ownership')) {
    return { error: 'Only an owner can grant the owner role.' };
  }
  const db = getDb();
  await db
    .insert(schema.appUsers)
    .values({ email, name, role, status: 'active' })
    .onConflictDoUpdate({ target: schema.appUsers.email, set: { name, role, status: 'active' } });
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'create',
    entityType: 'app_user',
    diff: { email, role },
  });
  revalidatePath('/settings');
  return { ok: true };
}

export async function setAppUserRole(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireCapability('manage_users');
  const id = z.string().uuid().parse(formData.get('id'));
  const role = z.enum(APP_ROLES).parse(formData.get('role'));
  // Only an owner may promote someone to owner.
  if (role === 'owner' && !can(user.role, 'transfer_ownership')) {
    return { error: 'Only an owner can grant the owner role.' };
  }
  const db = getDb();
  try {
    await db.transaction(async (tx) => {
      const [target] = await tx
        .select({ role: schema.appUsers.role, status: schema.appUsers.status })
        .from(schema.appUsers)
        .where(eq(schema.appUsers.id, id))
        .limit(1);
      if (!target) throw new GuardError('User not found.');
      const demotesOwner =
        target.role === 'owner' && role !== 'owner' && target.status === 'active';
      if (demotesOwner && (await countActiveOwners(tx)) <= 1) {
        throw new GuardError('Cannot demote the last active owner. Promote another owner first.');
      }
      await tx.update(schema.appUsers).set({ role }).where(eq(schema.appUsers.id, id));
    });
  } catch (e) {
    if (e instanceof GuardError) return { error: e.message };
    throw e;
  }
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'update',
    entityType: 'app_user',
    entityId: id,
    diff: { role },
  });
  revalidatePath('/settings');
  return { ok: true };
}

export async function setAppUserStatus(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireCapability('manage_users');
  const id = z.string().uuid().parse(formData.get('id'));
  const status = z.enum(['active', 'inactive']).parse(formData.get('status'));
  const db = getDb();
  try {
    await db.transaction(async (tx) => {
      const [target] = await tx
        .select({ role: schema.appUsers.role, status: schema.appUsers.status })
        .from(schema.appUsers)
        .where(eq(schema.appUsers.id, id))
        .limit(1);
      if (!target) throw new GuardError('User not found.');
      const deactivatesOwner =
        status === 'inactive' && target.role === 'owner' && target.status === 'active';
      if (deactivatesOwner && (await countActiveOwners(tx)) <= 1) {
        throw new GuardError('Cannot deactivate the last active owner.');
      }
      await tx.update(schema.appUsers).set({ status }).where(eq(schema.appUsers.id, id));
    });
  } catch (e) {
    if (e instanceof GuardError) return { error: e.message };
    throw e;
  }
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'update',
    entityType: 'app_user',
    entityId: id,
    diff: { status },
  });
  revalidatePath('/settings');
  return { ok: true };
}

const PersonInput = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().email().max(320),
  department: z.string().trim().max(120).optional(),
  title: z.string().trim().max(120).optional(),
});

export async function addInternalPerson(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireCapability('write');
  const parsed = PersonInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  const d = parsed.data;
  const db = getDb();
  await db
    .insert(schema.internalPeople)
    .values({
      name: d.name,
      email: d.email,
      department: d.department || null,
      title: d.title || null,
    })
    .onConflictDoNothing();
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'create',
    entityType: 'internal_person',
    diff: { email: d.email },
  });
  revalidatePath('/settings');
  return { ok: true };
}

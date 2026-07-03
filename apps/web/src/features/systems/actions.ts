'use server';

import { CLOUD_PROVIDERS, ENTITY_STATUS, toMinor } from '@overlord/core';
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

const SystemInput = z.object({
  name: z.string().trim().min(1).max(200),
  provider: z.enum(CLOUD_PROVIDERS),
  accountIdentifier: z.string().trim().max(200).optional(),
  environment: z.string().trim().max(60).optional(),
  ownerPersonId: z.string().uuid().optional().or(z.literal('')),
  monthlyCost: z.string().trim().optional(),
  currency: z.string().trim().length(3).optional(),
  description: z.string().trim().max(2000).optional(),
  status: z.enum(ENTITY_STATUS).optional(),
});

function parse(formData: FormData) {
  return SystemInput.safeParse({
    name: formData.get('name'),
    provider: formData.get('provider'),
    accountIdentifier: formData.get('accountIdentifier') || undefined,
    environment: formData.get('environment') || undefined,
    ownerPersonId: formData.get('ownerPersonId') || undefined,
    monthlyCost: formData.get('monthlyCost') || undefined,
    currency: formData.get('currency') || undefined,
    description: formData.get('description') || undefined,
    status: formData.get('status') || undefined,
  });
}

function toValues(d: z.infer<typeof SystemInput>) {
  return {
    name: d.name,
    provider: d.provider,
    accountIdentifier: d.accountIdentifier || null,
    environment: d.environment || null,
    ownerPersonId: d.ownerPersonId || null,
    monthlyCostMinor: d.monthlyCost ? toMinor(d.monthlyCost) : null,
    currency: d.currency || 'USD',
    description: d.description || null,
    status: d.status ?? 'active',
  };
}

export async function createSystem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireCapability('write');
  const parsed = parse(formData);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };

  const db = getDb();
  const [row] = await db
    .insert(schema.systems)
    .values(toValues(parsed.data))
    .returning({ id: schema.systems.id });
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'create',
    entityType: 'system',
    entityId: row!.id,
    diff: { name: parsed.data.name },
  });
  redirect(`/systems/${row!.id}`);
}

export async function updateSystem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireCapability('write');
  const id = z.string().uuid().parse(formData.get('id'));
  const parsed = parse(formData);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };

  const db = getDb();
  await db
    .update(schema.systems)
    .set({ ...toValues(parsed.data), updatedAt: new Date() })
    .where(eq(schema.systems.id, id));
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'update',
    entityType: 'system',
    entityId: id,
  });
  revalidatePath(`/systems/${id}`);
  return { ok: true };
}

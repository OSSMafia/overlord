'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getDb, schema, writeAudit } from '@/lib/db';
import { requireCapability } from '@/lib/session';

const CreateVendor = z.object({
  name: z.string().trim().min(1, 'Name is required').max(200),
  website: z.string().trim().url('Must be a valid URL').max(500).optional().or(z.literal('')),
  category: z.string().trim().max(120).optional().or(z.literal('')),
  description: z.string().trim().max(2000).optional().or(z.literal('')),
});

export interface ActionState {
  error?: string;
}

/** Create a vendor. Requires the `write` capability (editor+). */
export async function createVendor(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireCapability('write');

  const parsed = CreateVendor.safeParse({
    name: formData.get('name'),
    website: formData.get('website'),
    category: formData.get('category'),
    description: formData.get('description'),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }
  const { name, website, category, description } = parsed.data;

  const db = getDb();
  const [vendor] = await db
    .insert(schema.vendors)
    .values({
      name,
      website: website || null,
      category: category || null,
      description: description || null,
    })
    .returning({ id: schema.vendors.id });

  if (vendor) {
    await writeAudit({
      actorId: user.appUserId,
      actorEmail: user.email,
      action: 'create',
      entityType: 'vendor',
      entityId: vendor.id,
      diff: { name, category },
    });
  }

  revalidatePath('/vendors');
  redirect('/vendors');
}

'use server';

import { ENTITY_STATUS } from '@overlord/core';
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

const ProjectInput = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional(),
  ownerPersonId: z.string().uuid().optional().or(z.literal('')),
  startDate: z.string().trim().optional(),
  targetDate: z.string().trim().optional(),
  status: z.enum(ENTITY_STATUS).optional(),
});

function parse(formData: FormData) {
  return ProjectInput.safeParse({
    name: formData.get('name'),
    description: formData.get('description') || undefined,
    ownerPersonId: formData.get('ownerPersonId') || undefined,
    startDate: formData.get('startDate') || undefined,
    targetDate: formData.get('targetDate') || undefined,
    status: formData.get('status') || undefined,
  });
}

function toValues(d: z.infer<typeof ProjectInput>) {
  return {
    name: d.name,
    description: d.description || null,
    ownerPersonId: d.ownerPersonId || null,
    startDate: d.startDate || null,
    targetDate: d.targetDate || null,
    status: d.status ?? 'active',
  };
}

export async function createProject(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireCapability('write');
  const parsed = parse(formData);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  const db = getDb();
  const [row] = await db
    .insert(schema.projects)
    .values(toValues(parsed.data))
    .returning({ id: schema.projects.id });
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'create',
    entityType: 'project',
    entityId: row!.id,
    diff: { name: parsed.data.name },
  });
  redirect(`/projects/${row!.id}`);
}

export async function updateProject(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireCapability('write');
  const id = z.string().uuid().parse(formData.get('id'));
  const parsed = parse(formData);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  const db = getDb();
  await db
    .update(schema.projects)
    .set({ ...toValues(parsed.data), updatedAt: new Date() })
    .where(eq(schema.projects.id, id));
  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'update',
    entityType: 'project',
    entityId: id,
  });
  revalidatePath(`/projects/${id}`);
  return { ok: true };
}

type LinkKind = 'vendor' | 'contractor' | 'system' | 'repository';

/** Add a related entity to a project (idempotent). */
export async function linkToProject(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireCapability('write');
  const projectId = z.string().uuid().parse(formData.get('projectId'));
  const kind = formData.get('kind') as LinkKind;
  const targetId = z.string().uuid().parse(formData.get('targetId'));
  const db = getDb();

  switch (kind) {
    case 'vendor':
      await db
        .insert(schema.projectVendors)
        .values({ projectId, vendorId: targetId })
        .onConflictDoNothing();
      break;
    case 'contractor':
      await db
        .insert(schema.projectContractors)
        .values({ projectId, contractorId: targetId })
        .onConflictDoNothing();
      break;
    case 'system':
      await db
        .insert(schema.projectSystems)
        .values({ projectId, systemId: targetId })
        .onConflictDoNothing();
      break;
    case 'repository':
      await db
        .insert(schema.projectRepositories)
        .values({ projectId, repositoryId: targetId })
        .onConflictDoNothing();
      break;
    default:
      return { error: 'Unknown link type' };
  }

  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'link',
    entityType: `project.${kind}`,
    entityId: projectId,
    diff: { targetId },
  });
  revalidatePath(`/projects/${projectId}`);
  return { ok: true };
}

/** Remove a link row by its id. */
export async function unlinkFromProject(formData: FormData): Promise<void> {
  const user = await requireCapability('write');
  const projectId = z.string().uuid().parse(formData.get('projectId'));
  const kind = formData.get('kind') as LinkKind;
  const linkId = z.string().uuid().parse(formData.get('linkId'));
  const db = getDb();

  const table = {
    vendor: schema.projectVendors,
    contractor: schema.projectContractors,
    system: schema.projectSystems,
    repository: schema.projectRepositories,
  }[kind];
  if (table) await db.delete(table).where(eq(table.id, linkId));

  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'unlink',
    entityType: `project.${kind}`,
    entityId: projectId,
    diff: { linkId },
  });
  revalidatePath(`/projects/${projectId}`);
}

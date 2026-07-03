'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { writeAudit } from '@/lib/db';
import { getGithubClient } from '@/lib/github';
import { getRepository } from './queries';
import { requireCapability } from '@/lib/session';

export interface ActionState {
  ok?: boolean;
  error?: string;
}

const RemoveInput = z.object({
  repoId: z.string().uuid(),
  login: z.string().trim().min(1).max(120),
});

/** Remove a collaborator from a repo (admin+), with audit + re-render. */
export async function removeCollaboratorAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireCapability('manage_integrations');
  const parsed = RemoveInput.safeParse({
    repoId: formData.get('repoId'),
    login: formData.get('login'),
  });
  if (!parsed.success) return { error: 'Invalid input' };

  const repo = await getRepository(parsed.data.repoId);
  if (!repo) return { error: 'Repository not found' };

  const gh = await getGithubClient();
  if (!gh) return { error: 'GitHub is not configured' };

  try {
    await gh.removeCollaborator(repo.fullName, parsed.data.login);
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Failed to remove collaborator' };
  }

  await writeAudit({
    actorId: user.appUserId,
    actorEmail: user.email,
    action: 'remove_collaborator',
    entityType: 'repository',
    entityId: repo.id,
    diff: { login: parsed.data.login, repo: repo.fullName },
  });
  revalidatePath(`/github/${repo.id}`);
  return { ok: true };
}

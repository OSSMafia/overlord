import 'server-only';
import { settings } from '@overlord/db';
import { createGithubClient, type GithubClient } from '@overlord/integrations/github';

/** Installation-authenticated GitHub client, or null if not configured. */
export async function getGithubClient(): Promise<GithubClient | null> {
  const cfg = await settings.loadGithubConfig();
  if (!cfg) return null;
  return createGithubClient(cfg);
}

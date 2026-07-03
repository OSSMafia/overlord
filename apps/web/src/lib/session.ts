import type { AppRole } from '@overlord/core';
import { can, ForbiddenError, type Capability } from '@overlord/core';
import { eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { getDb, schema } from '@/lib/db';
import { E2E_USER_ID, e2eBypassEnabled } from '@/lib/e2e';

export interface CurrentUser {
  appUserId: string;
  email: string;
  name: string;
  role: AppRole;
}

/**
 * Resolve the current user, or null. In E2E runs (E2E_BYPASS_AUTH=1) returns a
 * synthetic owner so Playwright can exercise authed pages without real Entra.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  if (e2eBypassEnabled()) {
    // A real app_users row with this id is seeded by e2e/global-setup.ts so
    // that FK-bound writes (settings.updatedById, audit_log.actorId) succeed.
    return {
      appUserId: E2E_USER_ID,
      email: 'e2e@overlord.local',
      name: 'E2E Owner',
      role: 'owner',
    };
  }
  const session = await auth();
  if (!session?.user?.appUserId) return null;
  // Re-validate against the allowlist on every request so a deactivated user
  // loses access immediately rather than surviving until their JWT expires.
  const db = getDb();
  const [row] = await db
    .select({ status: schema.appUsers.status, role: schema.appUsers.role })
    .from(schema.appUsers)
    .where(eq(schema.appUsers.id, session.user.appUserId))
    .limit(1);
  if (!row || row.status !== 'active') return null;
  return {
    appUserId: session.user.appUserId,
    email: session.user.email ?? '',
    name: session.user.name ?? '',
    role: row.role,
  };
}

/** Require an authenticated user; redirect to /login otherwise. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  return user;
}

/** Require a capability; throws ForbiddenError (mapped to 403) if lacking. */
export async function requireCapability(capability: Capability): Promise<CurrentUser> {
  const user = await requireUser();
  if (!can(user.role, capability)) throw new ForbiddenError();
  return user;
}

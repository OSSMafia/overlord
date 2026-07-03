import { settings } from '@overlord/db';
import { redirect } from 'next/navigation';
import { Sidebar } from '@/components/app-shell/sidebar';
import { Topbar } from '@/components/app-shell/topbar';
import { unreadCount } from '@/features/notifications/queries';
import { getPreferences } from '@/lib/preferences';
import { requireUser } from '@/lib/session';

/** Authed shell. requireUser() redirects to /login when unauthenticated. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  // First-run gate: until setup is completed, send admins to /setup (which
  // lives outside this route group, so there is no redirect loop).
  const setupComplete = await settings.getSettingRaw('setup_complete');
  if (!setupComplete) redirect('/setup');

  const prefs = await getPreferences(user.appUserId);
  const autoOpenGuide = !prefs.guideDismissed && process.env.E2E_BYPASS_AUTH !== '1';
  const unread = await unreadCount();

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar user={user} autoOpenGuide={autoOpenGuide} unread={unread} />
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}

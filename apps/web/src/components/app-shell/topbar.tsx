import { Bell, LogOut } from 'lucide-react';
import Link from 'next/link';
import { signOut } from '@/auth';
import { Button } from '@/components/ui/button';
import { Wizard } from '@/features/wizard/wizard';
import type { CurrentUser } from '@/lib/session';

export function Topbar({
  user,
  autoOpenGuide,
  unread,
}: {
  user: CurrentUser;
  autoOpenGuide: boolean;
  unread: number;
}) {
  return (
    <header className="flex h-14 items-center justify-between border-b border-[var(--color-border)] px-6">
      <div className="text-sm text-[var(--color-fg-muted)]">
        Signed in as <span className="text-[var(--color-fg)]">{user.name || user.email}</span>
        <span className="ml-2 rounded bg-[var(--color-muted)] px-1.5 py-0.5 text-xs capitalize">
          {user.role}
        </span>
      </div>
      <div className="flex items-center gap-1">
        <Link
          href="/notifications"
          aria-label={`Notifications${unread > 0 ? ` (${unread} unread)` : ''}`}
          className="relative inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius)] text-[var(--color-fg-muted)] hover:bg-[var(--color-muted)] hover:text-[var(--color-fg)]"
        >
          <Bell className="h-4 w-4" />
          {unread > 0 ? (
            <span className="absolute -right-0.5 -top-0.5 inline-flex min-w-4 items-center justify-center rounded-full bg-[var(--color-danger)] px-1 text-[10px] font-medium leading-4 text-white">
              {unread > 99 ? '99+' : unread}
            </span>
          ) : null}
        </Link>
        <Wizard autoOpen={autoOpenGuide} />
        <form
          action={async () => {
            'use server';
            await signOut({ redirectTo: '/login' });
          }}
        >
          <Button variant="ghost" size="sm" type="submit">
            <LogOut className="h-4 w-4" /> Sign out
          </Button>
        </form>
      </div>
    </header>
  );
}

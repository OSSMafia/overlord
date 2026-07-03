import { BellOff } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/page-header';
import { markAllRead, markRead } from '@/features/notifications/actions';
import { listRecent } from '@/features/notifications/queries';
import type { Severity } from '@overlord/core';

export const dynamic = 'force-dynamic';

const TONE: Record<Severity, 'critical' | 'danger' | 'warning' | 'neutral'> = {
  critical: 'critical',
  high: 'danger',
  medium: 'warning',
  low: 'neutral',
};

/** Build a link to the entity a notification refers to, when we have a page for it. */
function entityHref(entityType: string | null, entityId: string | null): string | null {
  if (!entityId) return null;
  if (entityType === 'contract') return `/contracts/${entityId}`;
  if (entityType === 'repository') return `/github/${entityId}`;
  return null;
}

export default async function NotificationsPage() {
  const items = await listRecent();
  const hasUnread = items.some((n) => !n.readAt);

  return (
    <div>
      <PageHeader
        title="Notifications"
        description="Renewal reminders and new CVE alerts raised by scheduled workflows."
        action={
          hasUnread ? (
            <form action={markAllRead}>
              <Button type="submit" variant="outline" size="sm">
                Mark all read
              </Button>
            </form>
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 p-12 text-center">
          <BellOff className="h-8 w-8 text-[var(--color-fg-muted)]" />
          <p className="text-sm text-[var(--color-fg-muted)]">
            No notifications yet. Renewal and CVE alerts will appear here as workflows run.
          </p>
        </Card>
      ) : (
        <Card>
          <ul className="divide-y divide-[var(--color-border)]">
            {items.map((n) => {
              const href = entityHref(n.entityType, n.entityId);
              return (
                <li
                  key={n.id}
                  className={`flex items-start justify-between gap-4 px-4 py-3 ${
                    n.readAt ? 'opacity-60' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge tone={TONE[n.severity]}>{n.severity}</Badge>
                      {!n.readAt ? (
                        <span className="h-2 w-2 rounded-full bg-[var(--color-primary)]" />
                      ) : null}
                      <span className="font-medium">
                        {href ? (
                          <Link href={href} className="hover:underline">
                            {n.title}
                          </Link>
                        ) : (
                          n.title
                        )}
                      </span>
                    </div>
                    {n.body ? (
                      <p className="mt-1 text-sm text-[var(--color-fg-muted)]">{n.body}</p>
                    ) : null}
                    <p className="mt-1 text-xs text-[var(--color-fg-muted)]">
                      {new Date(n.createdAt).toLocaleString()}
                    </p>
                  </div>
                  {!n.readAt ? (
                    <form action={markRead}>
                      <input type="hidden" name="id" value={n.id} />
                      <Button type="submit" variant="ghost" size="sm">
                        Mark read
                      </Button>
                    </form>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}

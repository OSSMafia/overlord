import { can } from '@overlord/core';
import { settings } from '@overlord/db';
import { Rocket } from 'lucide-react';
import { redirect } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { SetupForm } from '@/features/settings/setup-form';
import { requireUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

/**
 * One-time first-run setup. The first Entra sign-in is claimed as owner (see
 * auth.ts); this captures org-level settings and marks setup complete. Lives
 * outside the (app) route group so the app-shell setup gate can't loop.
 */
export default async function SetupPage() {
  const user = await requireUser();
  if (!can(user.role, 'manage_integrations')) redirect('/');

  const currency = await settings.getReportingCurrency();

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <CardContent className="flex flex-col items-center gap-6 p-8">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-primary)] text-[var(--color-primary-fg)]">
            <Rocket className="h-6 w-6" />
          </div>
          <div className="space-y-1 text-center">
            <h1 className="text-xl font-semibold tracking-tight">Welcome to Overlord</h1>
            <p className="text-sm text-[var(--color-fg-muted)]">
              You’re the owner. A couple of settings to get started.
            </p>
          </div>
          <div className="w-full">
            <SetupForm defaultCurrency={currency} />
          </div>
        </CardContent>
      </Card>
    </main>
  );
}

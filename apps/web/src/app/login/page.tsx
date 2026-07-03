import { ShieldCheck } from 'lucide-react';
import { signIn } from '@/auth';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-sm">
        <CardContent className="flex flex-col items-center gap-6 p-8 pt-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-primary)] text-[var(--color-primary-fg)]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h1 className="text-xl font-semibold tracking-tight">Overlord</h1>
            <p className="text-sm text-[var(--color-fg-muted)]">
              Sign in with your organization account.
            </p>
          </div>
          <SignInForm searchParams={searchParams} />
          <p className="text-xs text-[var(--color-fg-muted)]">
            Access is limited to allowlisted accounts.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}

async function SignInForm({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}) {
  const { callbackUrl, error } = await searchParams;
  return (
    <form
      className="w-full"
      action={async () => {
        'use server';
        await signIn('microsoft-entra-id', { redirectTo: callbackUrl ?? '/' });
      }}
    >
      {error ? (
        <p className="mb-3 text-sm text-[var(--color-danger)]">
          Sign-in failed or your account is not authorized.
        </p>
      ) : null}
      <Button className="w-full" size="lg" type="submit">
        Continue with Microsoft
      </Button>
    </form>
  );
}

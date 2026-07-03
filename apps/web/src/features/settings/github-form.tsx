'use client';

import { useActionState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Textarea } from '@/components/ui/input';
import { updateGithubIntegration, type ActionState } from './actions';
import { CreateGithubApp } from './create-github-app';
import type { GithubStatus } from './queries';
import { SaveButton, StatusMessage } from './status-bar';

function SecretState({ set }: { set: boolean }) {
  return set ? <Badge tone="success">Configured ✓</Badge> : <Badge tone="warning">Not set</Badge>;
}

export function GithubForm({ initial, baseUrl }: { initial: GithubStatus; baseUrl: string }) {
  const [state, action] = useActionState<ActionState, FormData>(updateGithubIntegration, {});
  return (
    <Card>
      <CardHeader>
        <CardTitle>GitHub App</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="rounded-[var(--radius)] border border-[var(--color-border)] bg-[var(--color-muted)] p-4">
          <p className="mb-1 text-sm font-medium">Quick setup</p>
          <p className="mb-3 text-xs text-[var(--color-fg-muted)]">
            Create the GitHub App automatically — this generates the private key (PEM) and webhook
            secret for you and stores them encrypted. You’ll approve it on GitHub, then install it
            on your org.
          </p>
          <CreateGithubApp baseUrl={baseUrl} />
        </div>

        <details className="text-xs text-[var(--color-fg-muted)]">
          <summary className="cursor-pointer text-sm text-[var(--color-fg)]">
            Prefer to set it up manually?
          </summary>
          <ol className="mt-2 ml-4 list-decimal space-y-1">
            <li>
              GitHub → your org → Settings → Developer settings → GitHub Apps → New GitHub App.
            </li>
            <li>
              Permissions: Administration (read &amp; write), Members (read), Pull requests (read),
              Contents (read), Metadata (read), Dependabot alerts (read).
            </li>
            <li>Generate a private key (downloads a .pem) and note the App ID.</li>
            <li>Install the App on your org and copy the Installation ID from the install URL.</li>
            <li>Paste the App ID, Installation ID, org, and the .pem contents below.</li>
          </ol>
        </details>

        <form action={action} className="max-w-xl space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="appId">App ID</Label>
              <Input id="appId" name="appId" defaultValue={initial.appId} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="installationId">Installation ID</Label>
              <Input
                id="installationId"
                name="installationId"
                defaultValue={initial.installationId}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="org">Organization</Label>
            <Input id="org" name="org" defaultValue={initial.org} placeholder="your-org" />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="privateKey">Private key (PEM)</Label>
              <SecretState set={initial.privateKeySet} />
            </div>
            <Textarea
              id="privateKey"
              name="privateKey"
              placeholder={
                initial.privateKeySet
                  ? 'Stored securely. Paste a new key to rotate.'
                  : '-----BEGIN RSA PRIVATE KEY-----'
              }
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="webhookSecret">Webhook secret</Label>
              <SecretState set={initial.webhookSecretSet} />
            </div>
            <Input
              id="webhookSecret"
              name="webhookSecret"
              type="password"
              placeholder={initial.webhookSecretSet ? '•••••••• (unchanged)' : ''}
            />
          </div>

          <p className="text-xs text-[var(--color-fg-muted)]">
            Secrets are encrypted at rest and never shown again after saving.
          </p>
          <div className="flex items-center gap-3 pt-1">
            <SaveButton label="Save GitHub settings" />
            <StatusMessage state={state} />
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';

/**
 * GitHub App Manifest flow: POST a manifest to GitHub, which walks the user
 * through creating the App and redirects back to our callback with a code we
 * exchange for the App id + private key + webhook secret (stored encrypted).
 * No manual PEM copy-paste.
 */
export function CreateGithubApp({ baseUrl }: { baseUrl: string }) {
  const [org, setOrg] = useState('');

  // Callback/webhook URLs come from the server-configured base URL so they are
  // correct regardless of the browser's current origin.
  const manifest = JSON.stringify({
    name: org ? `Overlord-${org}` : 'Overlord',
    url: baseUrl,
    hook_attributes: { url: `${baseUrl}/api/webhooks/github` },
    redirect_url: `${baseUrl}/api/github/manifest/callback`,
    setup_url: `${baseUrl}/api/github/manifest/callback`,
    public: false,
    default_permissions: {
      administration: 'write',
      members: 'read',
      pull_requests: 'read',
      contents: 'read',
      metadata: 'read',
      vulnerability_alerts: 'read',
    },
    default_events: ['pull_request', 'push', 'repository'],
  });

  // Org apps use the org settings path; blank org falls back to a user app.
  const action = org
    ? `https://github.com/organizations/${encodeURIComponent(org)}/settings/apps/new`
    : 'https://github.com/settings/apps/new';

  return (
    <form action={action} method="post" className="flex flex-wrap items-end gap-3">
      <div className="space-y-1.5">
        <Label htmlFor="org">GitHub organization</Label>
        <Input
          id="org"
          value={org}
          onChange={(e) => setOrg(e.target.value)}
          placeholder="your-org"
        />
      </div>
      <input type="hidden" name="manifest" value={manifest} />
      <Button type="submit" variant="outline">
        Create GitHub App →
      </Button>
    </form>
  );
}

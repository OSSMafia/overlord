'use client';

import { useActionState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { updateTeamsIntegration, type ActionState } from './actions';
import type { TeamsStatus } from './queries';
import { SaveButton, StatusMessage } from './status-bar';

export function TeamsForm({ initial }: { initial: TeamsStatus }) {
  const [state, action] = useActionState<ActionState, FormData>(updateTeamsIntegration, {});
  return (
    <Card>
      <CardHeader>
        <CardTitle>Teams alerts</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={action} className="max-w-xl space-y-4">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="enabled"
              defaultChecked={initial.enabled}
              className="h-4 w-4"
            />
            Send renewal &amp; CVE alerts to a Teams channel
          </label>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="webhookUrl">Incoming webhook URL</Label>
              {initial.webhookUrlSet ? (
                <Badge tone="success">Configured ✓</Badge>
              ) : (
                <Badge tone="warning">Not set</Badge>
              )}
            </div>
            <Input
              id="webhookUrl"
              name="webhookUrl"
              type="password"
              placeholder={
                initial.webhookUrlSet
                  ? '•••••••• (unchanged)'
                  : 'https://outlook.office.com/webhook/…'
              }
            />
          </div>
          <p className="text-xs text-[var(--color-fg-muted)]">
            Create an Incoming Webhook connector on the target Teams channel and paste its URL. It
            is stored encrypted and never shown again after saving. Alerts also always appear in-app
            and are emailed to owners &amp; admins.
          </p>
          <div className="flex items-center gap-3 pt-1">
            <SaveButton label="Save Teams settings" />
            <StatusMessage state={state} />
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

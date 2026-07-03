'use client';

import { useActionState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { updateTemporalIntegration, type ActionState } from './actions';
import type { TemporalStatus } from './queries';
import { SaveButton, StatusMessage } from './status-bar';

export function TemporalForm({ initial }: { initial: TemporalStatus }) {
  const [state, action] = useActionState<ActionState, FormData>(updateTemporalIntegration, {});
  return (
    <Card>
      <CardHeader>
        <CardTitle>Temporal</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={action} className="max-w-xl space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="address">Address</Label>
              <Input
                id="address"
                name="address"
                defaultValue={initial.address}
                placeholder="my-ns.acct.tmprl.cloud:7233"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="namespace">Namespace</Label>
              <Input id="namespace" name="namespace" defaultValue={initial.namespace} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="taskQueue">Task queue</Label>
            <Input id="taskQueue" name="taskQueue" defaultValue={initial.taskQueue} />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="apiKey">API key (Temporal Cloud)</Label>
              {initial.apiKeySet ? (
                <Badge tone="success">Configured ✓</Badge>
              ) : (
                <Badge tone="neutral">Local dev</Badge>
              )}
            </div>
            <Input
              id="apiKey"
              name="apiKey"
              type="password"
              placeholder={initial.apiKeySet ? '•••••••• (unchanged)' : 'leave blank for local dev'}
            />
          </div>
          <p className="text-xs text-[var(--color-fg-muted)]">
            The API key is stored in Key Vault (or encrypted locally). Saving restarts the worker so
            it reconnects.
          </p>
          <div className="flex items-center gap-3 pt-1">
            <SaveButton label="Save & restart worker" />
            <StatusMessage state={state} />
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

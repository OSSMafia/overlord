'use client';

import { useActionState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Select } from '@/components/ui/input';
import { updateClaudeIntegration, type ActionState } from './actions';
import type { ClaudeStatus } from './queries';
import { SaveButton, StatusMessage } from './status-bar';

const MODELS = [
  { id: 'claude-opus-4-8', label: 'Opus 4.8 (deepest)' },
  { id: 'claude-sonnet-5', label: 'Sonnet 5 (faster/cheaper)' },
];

export function ClaudeForm({ initial }: { initial: ClaudeStatus }) {
  const [state, action] = useActionState<ActionState, FormData>(updateClaudeIntegration, {});
  return (
    <Card>
      <CardHeader>
        <CardTitle>Claude (document review)</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={action} className="max-w-xl space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="model">Model</Label>
            <Select id="model" name="model" defaultValue={initial.model}>
              {MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="apiKey">API key</Label>
              {initial.apiKeySet ? (
                <Badge tone="success">Configured ✓</Badge>
              ) : (
                <Badge tone="warning">Not set</Badge>
              )}
            </div>
            <Input
              id="apiKey"
              name="apiKey"
              type="password"
              placeholder={initial.apiKeySet ? '•••••••• (unchanged)' : 'sk-ant-…'}
            />
          </div>
          <p className="text-xs text-[var(--color-fg-muted)]">
            Powers Claude reviews of contracts (MSAs/NDAs). The key is encrypted at rest and never
            shown again after saving.
          </p>
          <div className="flex items-center gap-3 pt-1">
            <SaveButton label="Save Claude settings" />
            <StatusMessage state={state} />
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

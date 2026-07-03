'use client';

import { useActionState } from 'react';
import { Input, Label } from '@/components/ui/input';
import { completeSetup, type ActionState } from './actions';
import { SaveButton, StatusMessage } from './status-bar';

export function SetupForm({ defaultCurrency }: { defaultCurrency: string }) {
  const [state, action] = useActionState<ActionState, FormData>(completeSetup, {});
  return (
    <form action={action} className="space-y-4">
      <div className="space-y-1.5 text-left">
        <Label htmlFor="graphSenderAddress">Notification sender address</Label>
        <Input
          id="graphSenderAddress"
          name="graphSenderAddress"
          type="email"
          placeholder="alerts@yourcompany.com"
          autoFocus
        />
        <p className="text-xs text-[var(--color-fg-muted)]">
          Mailbox Overlord sends renewal & CVE alerts from (via Microsoft Graph).
        </p>
      </div>
      <div className="space-y-1.5 text-left">
        <Label htmlFor="reportingCurrency">Reporting currency</Label>
        <Input
          id="reportingCurrency"
          name="reportingCurrency"
          maxLength={3}
          defaultValue={defaultCurrency}
        />
      </div>
      <div className="flex flex-col items-start gap-2 pt-1">
        <SaveButton label="Finish setup" />
        <StatusMessage state={state} />
      </div>
    </form>
  );
}

'use client';

import type { ScheduleSpec } from '@overlord/db';
import { useActionState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { updateSchedules, type ActionState } from './actions';
import { SaveButton, StatusMessage } from './status-bar';

const LABELS: Record<string, string> = {
  securitySync: 'Security sync (repos → dependencies → OSV advisories)',
  containerSync: 'Container scan sync (Defender for Cloud)',
  renewalReminders: 'Renewal & contract-expiry reminders',
};

export function SchedulesForm({ initial }: { initial: ScheduleSpec[] }) {
  const [state, action] = useActionState<ActionState, FormData>(updateSchedules, {});
  return (
    <Card>
      <CardHeader>
        <CardTitle>Scheduled workflows</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="mb-4 text-sm text-[var(--color-fg-muted)]">
          Cron schedules (UTC by default) that run recurring syncs and reminders. Defaults are set
          automatically once Temporal is configured; adjust them here.
        </p>
        <form action={action} className="space-y-5">
          {initial.map((s) => (
            <div
              key={s.name}
              className="rounded-[var(--radius)] border border-[var(--color-border)] p-3"
            >
              <div className="mb-2 text-sm font-medium">{LABELS[s.name] ?? s.name}</div>
              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor={`cron.${s.name}`}>Cron</Label>
                  <Input
                    id={`cron.${s.name}`}
                    name={`cron.${s.name}`}
                    defaultValue={s.cron}
                    className="w-40 font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`tz.${s.name}`}>Timezone</Label>
                  <Input
                    id={`tz.${s.name}`}
                    name={`tz.${s.name}`}
                    defaultValue={s.timezone}
                    className="w-40"
                  />
                </div>
                <label className="flex items-center gap-2 pb-2 text-sm">
                  <input type="checkbox" name={`enabled.${s.name}`} defaultChecked={s.enabled} />
                  Enabled
                </label>
              </div>
            </div>
          ))}
          <div className="flex items-center gap-3 pt-1">
            <SaveButton label="Save schedules" />
            <StatusMessage state={state} />
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

'use client';

import { SEVERITIES } from '@overlord/core';
import { useActionState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Select } from '@/components/ui/input';
import { updateGeneralSettings, type ActionState } from './actions';
import type { GeneralSettings } from './queries';
import { SaveButton, StatusMessage } from './status-bar';

export function GeneralForm({ initial }: { initial: GeneralSettings }) {
  const [state, action] = useActionState<ActionState, FormData>(updateGeneralSettings, {});
  return (
    <Card>
      <CardHeader>
        <CardTitle>General</CardTitle>
      </CardHeader>
      <CardContent>
        <form action={action} className="max-w-md space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="cveAlertMinSeverity">CVE alert minimum severity</Label>
            <Select
              id="cveAlertMinSeverity"
              name="cveAlertMinSeverity"
              defaultValue={initial.cveAlertMinSeverity}
            >
              {SEVERITIES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reportingCurrency">Reporting currency</Label>
            <Input
              id="reportingCurrency"
              name="reportingCurrency"
              maxLength={3}
              defaultValue={initial.reportingCurrency}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="graphSenderAddress">Notification sender (Microsoft Graph)</Label>
            <Input
              id="graphSenderAddress"
              name="graphSenderAddress"
              type="email"
              placeholder="alerts@yourcompany.com"
              defaultValue={initial.graphSenderAddress}
            />
          </div>
          <div className="flex items-center gap-3 pt-1">
            <SaveButton />
            <StatusMessage state={state} />
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

import { can } from '@overlord/core';
import { ShieldAlert } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Tabs } from '@/components/ui/tabs';
import { PageHeader } from '@/components/page-header';
import { AccessAdminPanel } from '@/features/access/admin-panel';
import { listAppUsers, listInternalPeopleFull } from '@/features/access/admin';
import { ClaudeForm } from '@/features/settings/claude-form';
import { GeneralForm } from '@/features/settings/general-form';
import { GithubForm } from '@/features/settings/github-form';
import { SchedulesForm } from '@/features/settings/schedules-form';
import { TeamsForm } from '@/features/settings/teams-form';
import { TemporalForm } from '@/features/settings/temporal-form';
import {
  getClaudeStatus,
  getGeneralSettings,
  getGithubStatus,
  getSchedules,
  getTeamsStatus,
  getTemporalStatus,
} from '@/features/settings/queries';
import { getBaseUrl } from '@/lib/base-url';
import { requireUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const user = await requireUser();

  if (!can(user.role, 'manage_integrations')) {
    return (
      <div>
        <PageHeader title="Settings" description="Configuration and integrations." />
        <Card className="flex flex-col items-center gap-3 p-12 text-center">
          <ShieldAlert className="h-8 w-8 text-[var(--color-fg-muted)]" />
          <p className="text-sm text-[var(--color-fg-muted)]">
            You need admin access to manage settings.
          </p>
        </Card>
      </div>
    );
  }

  const baseUrl = getBaseUrl();
  const [general, github, temporal, claude, schedules, teams, appUsers, people] = await Promise.all(
    [
      getGeneralSettings(),
      getGithubStatus(),
      getTemporalStatus(),
      getClaudeStatus(),
      getSchedules(),
      getTeamsStatus(),
      listAppUsers(),
      listInternalPeopleFull(),
    ],
  );

  return (
    <div>
      <PageHeader title="Settings" description="Runtime configuration and integrations." />
      <Tabs
        tabs={[
          { id: 'general', label: 'General', content: <GeneralForm initial={general} /> },
          {
            id: 'github',
            label: 'GitHub',
            content: <GithubForm initial={github} baseUrl={baseUrl} />,
          },
          { id: 'claude', label: 'Claude', content: <ClaudeForm initial={claude} /> },
          { id: 'temporal', label: 'Temporal', content: <TemporalForm initial={temporal} /> },
          {
            id: 'schedules',
            label: 'Schedules',
            content: <SchedulesForm initial={schedules} />,
          },
          {
            id: 'notifications',
            label: 'Notifications',
            content: <TeamsForm initial={teams} />,
          },
          {
            id: 'access',
            label: 'Access',
            content: <AccessAdminPanel users={appUsers} people={people} />,
          },
        ]}
      />
    </div>
  );
}

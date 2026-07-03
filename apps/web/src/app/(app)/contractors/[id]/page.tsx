import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs } from '@/components/ui/tabs';
import { PageHeader } from '@/components/page-header';
import { ContractorForm } from '@/features/contractors/contractor-form';
import {
  ContractorContactsPanel,
  EngagementsPanel,
  StaffPanel,
} from '@/features/contractors/contractor-panels';
import { getContractorDetail } from '@/features/contractors/detail';
import { MeetingsCard } from '@/features/contractors/meetings-card';

export const dynamic = 'force-dynamic';

function panel(content: React.ReactNode) {
  return (
    <Card>
      <CardContent className="pt-5">{content}</CardContent>
    </Card>
  );
}

export default async function ContractorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = await getContractorDetail(id);
  if (!detail) notFound();
  const { contractor, staff, engagements, contacts, projectOptions } = detail;

  return (
    <div>
      <PageHeader
        title={contractor.orgName}
        description={`${contractor.engagementType} engagement · ${contractor.status}`}
        action={
          <Link
            href="/contractors"
            className="text-sm text-[var(--color-fg-muted)] hover:underline"
          >
            ← All contractors
          </Link>
        }
      />
      <Tabs
        tabs={[
          {
            id: 'overview',
            label: 'Overview',
            content: panel(<ContractorForm contractor={contractor} />),
          },
          {
            id: 'staff',
            label: `Staff (${staff.length})`,
            content: panel(<StaffPanel contractorId={id} staff={staff} />),
          },
          {
            id: 'engagements',
            label: `Engagements (${engagements.length})`,
            content: panel(
              <EngagementsPanel
                contractorId={id}
                engagements={engagements}
                projectOptions={projectOptions}
              />,
            ),
          },
          {
            id: 'contacts',
            label: `Contacts (${contacts.length})`,
            content: panel(<ContractorContactsPanel contractorId={id} contacts={contacts} />),
          },
          { id: 'meetings', label: 'Meetings', content: <MeetingsCard contractorId={id} /> },
        ]}
      />
    </div>
  );
}

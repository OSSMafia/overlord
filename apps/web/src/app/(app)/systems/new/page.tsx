import { PageHeader } from '@/components/page-header';
import { listInternalPeople } from '@/features/people/queries';
import { SystemForm } from '@/features/systems/system-form';

export const dynamic = 'force-dynamic';

export default async function NewSystemPage() {
  const people = await listInternalPeople();
  return (
    <div>
      <PageHeader title="New system" description="Add an internal system or cloud account." />
      <SystemForm people={people} />
    </div>
  );
}

import { PageHeader } from '@/components/page-header';
import { listInternalPeople } from '@/features/people/queries';
import { ProjectForm } from '@/features/projects/project-form';

export const dynamic = 'force-dynamic';

export default async function NewProjectPage() {
  const people = await listInternalPeople();
  return (
    <div>
      <PageHeader title="New project" description="Create a project to track its dependencies." />
      <ProjectForm people={people} />
    </div>
  );
}

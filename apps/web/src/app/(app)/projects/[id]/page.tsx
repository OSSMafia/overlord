import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/page-header';
import { listInternalPeople } from '@/features/people/queries';
import { LinkSection } from '@/features/projects/links-panel';
import { ProjectForm } from '@/features/projects/project-form';
import { getProject } from '@/features/projects/queries';

export const dynamic = 'force-dynamic';

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [detail, people] = await Promise.all([getProject(id), listInternalPeople()]);
  if (!detail) notFound();
  const { project, options } = detail;

  return (
    <div className="space-y-6">
      <PageHeader
        title={project.name}
        description={project.status}
        action={
          <Link href="/projects" className="text-sm text-[var(--color-fg-muted)] hover:underline">
            ← All projects
          </Link>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent>
          <ProjectForm people={people} project={project} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Dependencies</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <LinkSection
            title="Vendors"
            projectId={id}
            kind="vendor"
            links={detail.vendors}
            options={options.vendors}
          />
          <LinkSection
            title="Contractors"
            projectId={id}
            kind="contractor"
            links={detail.contractors}
            options={options.contractors}
          />
          <LinkSection
            title="Systems"
            projectId={id}
            kind="system"
            links={detail.systems}
            options={options.systems}
          />
          <LinkSection
            title="Repositories"
            projectId={id}
            kind="repository"
            links={detail.repositories}
            options={options.repositories}
          />
        </CardContent>
      </Card>
    </div>
  );
}

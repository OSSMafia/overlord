import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/page-header';
import { listInternalPeople } from '@/features/people/queries';
import { getSystem } from '@/features/systems/queries';
import { SystemForm } from '@/features/systems/system-form';

export const dynamic = 'force-dynamic';

export default async function SystemDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [system, people] = await Promise.all([getSystem(id), listInternalPeople()]);
  if (!system) notFound();

  return (
    <div>
      <PageHeader
        title={system.name}
        description={`${system.provider}${system.environment ? ` · ${system.environment}` : ''}`}
        action={
          <Link href="/systems" className="text-sm text-[var(--color-fg-muted)] hover:underline">
            ← All systems
          </Link>
        }
      />
      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent>
          <SystemForm people={people} system={system} />
        </CardContent>
      </Card>
    </div>
  );
}

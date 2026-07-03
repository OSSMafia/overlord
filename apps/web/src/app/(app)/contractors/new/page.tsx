import { PageHeader } from '@/components/page-header';
import { ContractorForm } from '@/features/contractors/contractor-form';

export const dynamic = 'force-dynamic';

export default function NewContractorPage() {
  return (
    <div>
      <PageHeader title="New contractor" description="Add a contractor organization." />
      <ContractorForm />
    </div>
  );
}

import { PageHeader } from '@/components/page-header';
import { VendorForm } from '@/features/vendors/vendor-form';

export default function NewVendorPage() {
  return (
    <div>
      <PageHeader title="New vendor" description="Add a software vendor to track." />
      <VendorForm />
    </div>
  );
}

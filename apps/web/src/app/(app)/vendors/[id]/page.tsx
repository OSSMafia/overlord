import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs } from '@/components/ui/tabs';
import { PageHeader } from '@/components/page-header';
import { listInternalPeople } from '@/features/people/queries';
import { getVendorDetail } from '@/features/vendors/detail';
import {
  ContactsPanel,
  SubscriptionsPanel,
  VendorEditForm,
} from '@/features/vendors/vendor-panels';

export const dynamic = 'force-dynamic';

export default async function VendorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [detail, people] = await Promise.all([getVendorDetail(id), listInternalPeople()]);
  if (!detail) notFound();
  const { vendor, subscriptions, contacts } = detail;

  return (
    <div>
      <PageHeader
        title={vendor.name}
        description={vendor.category ?? 'Vendor'}
        action={
          <Link href="/vendors" className="text-sm text-[var(--color-fg-muted)] hover:underline">
            ← All vendors
          </Link>
        }
      />
      <Tabs
        tabs={[
          {
            id: 'overview',
            label: 'Overview',
            content: (
              <Card>
                <CardContent className="pt-5">
                  <VendorEditForm vendor={vendor} />
                </CardContent>
              </Card>
            ),
          },
          {
            id: 'subscriptions',
            label: `Subscriptions (${subscriptions.length})`,
            content: (
              <Card>
                <CardContent className="pt-5">
                  <SubscriptionsPanel vendorId={id} subscriptions={subscriptions} people={people} />
                </CardContent>
              </Card>
            ),
          },
          {
            id: 'contacts',
            label: `Contacts (${contacts.length})`,
            content: (
              <Card>
                <CardContent className="pt-5">
                  <ContactsPanel vendorId={id} contacts={contacts} />
                </CardContent>
              </Card>
            ),
          },
        ]}
      />
    </div>
  );
}

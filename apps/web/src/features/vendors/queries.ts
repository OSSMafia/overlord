import 'server-only';
import { desc, eq, sql } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';

export interface VendorListRow {
  id: string;
  name: string;
  category: string | null;
  status: string;
  subscriptionCount: number;
}

/** Vendors with a subscription count, newest first. */
export async function listVendors(): Promise<VendorListRow[]> {
  const db = getDb();
  return db
    .select({
      id: schema.vendors.id,
      name: schema.vendors.name,
      category: schema.vendors.category,
      status: schema.vendors.status,
      subscriptionCount: sql<number>`count(${schema.subscriptions.id})::int`,
    })
    .from(schema.vendors)
    .leftJoin(schema.subscriptions, eq(schema.subscriptions.vendorId, schema.vendors.id))
    .groupBy(schema.vendors.id)
    .orderBy(desc(schema.vendors.createdAt));
}

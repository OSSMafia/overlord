import 'server-only';
import { asc, eq, isNull, and } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import type { Subscription, Vendor, VendorContact } from '@overlord/db';

export interface SeatHolder {
  assignmentId: string;
  personId: string;
  name: string;
}

export interface SubscriptionWithSeats extends Subscription {
  seats: SeatHolder[];
}

export interface VendorDetail {
  vendor: Vendor;
  subscriptions: SubscriptionWithSeats[];
  contacts: VendorContact[];
}

export async function getVendorDetail(id: string): Promise<VendorDetail | null> {
  const db = getDb();
  const [vendor] = await db.select().from(schema.vendors).where(eq(schema.vendors.id, id)).limit(1);
  if (!vendor) return null;

  const subs = await db
    .select()
    .from(schema.subscriptions)
    .where(eq(schema.subscriptions.vendorId, id))
    .orderBy(asc(schema.subscriptions.name));

  const subscriptions: SubscriptionWithSeats[] = [];
  for (const sub of subs) {
    const seats = await db
      .select({
        assignmentId: schema.seatAssignments.id,
        personId: schema.internalPeople.id,
        name: schema.internalPeople.name,
      })
      .from(schema.seatAssignments)
      .innerJoin(
        schema.internalPeople,
        eq(schema.internalPeople.id, schema.seatAssignments.internalPersonId),
      )
      .where(
        and(
          eq(schema.seatAssignments.subscriptionId, sub.id),
          isNull(schema.seatAssignments.revokedAt),
        ),
      );
    subscriptions.push({ ...sub, seats });
  }

  const contacts = await db
    .select()
    .from(schema.vendorContacts)
    .where(eq(schema.vendorContacts.vendorId, id))
    .orderBy(asc(schema.vendorContacts.name));

  return { vendor, subscriptions, contacts };
}

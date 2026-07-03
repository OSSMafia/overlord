'use client';

import { BILLING_CYCLES, ENTITY_STATUS, formatMoney } from '@overlord/core';
import type { Vendor, VendorContact } from '@overlord/db';
import { X } from 'lucide-react';
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
import {
  addVendorContact,
  assignSeat,
  createSubscription,
  deleteSubscription,
  deleteVendorContact,
  revokeSeat,
  updateVendor,
  type ActionState,
} from './detail-actions';
import type { SubscriptionWithSeats } from './detail';

interface Person {
  id: string;
  name: string;
}

function Save({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="sm" disabled={pending}>
      {pending ? 'Saving…' : label}
    </Button>
  );
}

export function VendorEditForm({ vendor }: { vendor: Vendor }) {
  const [state, action] = useActionState<ActionState, FormData>(updateVendor, {});
  return (
    <form action={action} className="max-w-xl space-y-4">
      <input type="hidden" name="id" value={vendor.id} />
      <div className="space-y-1.5">
        <Label htmlFor="name">Name</Label>
        <Input id="name" name="name" defaultValue={vendor.name} required />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="category">Category</Label>
          <Input id="category" name="category" defaultValue={vendor.category ?? ''} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="status">Status</Label>
          <Select id="status" name="status" defaultValue={vendor.status}>
            {ENTITY_STATUS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="website">Website</Label>
        <Input id="website" name="website" type="url" defaultValue={vendor.website ?? ''} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="description">Description</Label>
        <Textarea id="description" name="description" defaultValue={vendor.description ?? ''} />
      </div>
      {state.error ? <p className="text-sm text-[var(--color-danger)]">{state.error}</p> : null}
      {state.ok ? <p className="text-sm text-[var(--color-success)]">Saved.</p> : null}
      <Save label="Save changes" />
    </form>
  );
}

function SeatManager({
  vendorId,
  sub,
  people,
}: {
  vendorId: string;
  sub: SubscriptionWithSeats;
  people: Person[];
}) {
  const [state, action] = useActionState<ActionState, FormData>(assignSeat, {});
  const held = new Set(sub.seats.map((s) => s.personId));
  const available = people.filter((p) => !held.has(p.id));
  return (
    <div className="mt-2 space-y-2">
      <div className="flex flex-wrap gap-2">
        {sub.seats.map((seat) => (
          <span key={seat.assignmentId} className="inline-flex items-center gap-1">
            <Badge tone="neutral">{seat.name}</Badge>
            <form action={revokeSeat}>
              <input type="hidden" name="assignmentId" value={seat.assignmentId} />
              <input type="hidden" name="vendorId" value={vendorId} />
              <button
                type="submit"
                aria-label="Revoke seat"
                className="text-[var(--color-fg-muted)] hover:text-[var(--color-danger)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </form>
          </span>
        ))}
        {sub.seats.length === 0 ? (
          <span className="text-xs text-[var(--color-fg-muted)]">No seats assigned.</span>
        ) : null}
      </div>
      {available.length > 0 ? (
        <form action={action} className="flex items-center gap-2">
          <input type="hidden" name="subscriptionId" value={sub.id} />
          <input type="hidden" name="vendorId" value={vendorId} />
          <Select name="internalPersonId" className="w-48" defaultValue="">
            <option value="" disabled>
              Assign seat…
            </option>
            {available.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
          <Button type="submit" variant="outline" size="sm">
            Assign
          </Button>
          {state.error ? (
            <span className="text-xs text-[var(--color-danger)]">{state.error}</span>
          ) : null}
        </form>
      ) : null}
    </div>
  );
}

export function SubscriptionsPanel({
  vendorId,
  subscriptions,
  people,
}: {
  vendorId: string;
  subscriptions: SubscriptionWithSeats[];
  people: Person[];
}) {
  const [state, action] = useActionState<ActionState, FormData>(createSubscription, {});
  return (
    <div className="space-y-5">
      {subscriptions.map((sub) => (
        <div
          key={sub.id}
          className="rounded-[var(--radius)] border border-[var(--color-border)] p-3"
        >
          <div className="flex items-center justify-between">
            <div>
              <span className="font-medium">{sub.name}</span>
              <span className="ml-2 text-sm text-[var(--color-fg-muted)]">
                {formatMoney(sub.amountMinor, sub.currency)} / {sub.billingCycle}
                {sub.seatsTotal ? ` · ${sub.seats.length}/${sub.seatsTotal} seats` : ''}
              </span>
            </div>
            <form action={deleteSubscription}>
              <input type="hidden" name="id" value={sub.id} />
              <input type="hidden" name="vendorId" value={vendorId} />
              <Button type="submit" variant="ghost" size="sm">
                Delete
              </Button>
            </form>
          </div>
          <SeatManager vendorId={vendorId} sub={sub} people={people} />
        </div>
      ))}

      <form
        action={action}
        className="grid grid-cols-2 gap-3 rounded-[var(--radius)] bg-[var(--color-muted)] p-3"
      >
        <input type="hidden" name="vendorId" value={vendorId} />
        <div className="col-span-2 text-sm font-medium">Add subscription</div>
        <Input name="name" placeholder="Name (e.g. Enterprise)" required />
        <Select name="billingCycle" defaultValue="monthly">
          {BILLING_CYCLES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
        <Input name="amount" type="number" step="0.01" placeholder="Amount" />
        <Input name="seatsTotal" type="number" placeholder="Seats (optional)" />
        <Input name="renewalDate" type="date" />
        <div className="flex items-center">
          <Save label="Add subscription" />
          {state.error ? (
            <span className="ml-2 text-xs text-[var(--color-danger)]">{state.error}</span>
          ) : null}
        </div>
      </form>
    </div>
  );
}

export function ContactsPanel({
  vendorId,
  contacts,
}: {
  vendorId: string;
  contacts: VendorContact[];
}) {
  const [state, action] = useActionState<ActionState, FormData>(addVendorContact, {});
  return (
    <div className="space-y-4">
      {contacts.length > 0 ? (
        <ul className="divide-y divide-[var(--color-border)]">
          {contacts.map((c) => (
            <li key={c.id} className="flex items-center justify-between py-2 text-sm">
              <span>
                <span className="font-medium">{c.name}</span>
                {c.role ? (
                  <span className="ml-2 text-[var(--color-fg-muted)]">{c.role}</span>
                ) : null}
                {c.email ? (
                  <span className="ml-2 text-[var(--color-fg-muted)]">{c.email}</span>
                ) : null}
              </span>
              <form action={deleteVendorContact}>
                <input type="hidden" name="id" value={c.id} />
                <input type="hidden" name="vendorId" value={vendorId} />
                <Button type="submit" variant="ghost" size="sm">
                  Remove
                </Button>
              </form>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-[var(--color-fg-muted)]">No contacts yet.</p>
      )}
      <form action={action} className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="vendorId" value={vendorId} />
        <Input name="name" placeholder="Name" required className="w-40" />
        <Input name="email" type="email" placeholder="Email" className="w-52" />
        <Input name="role" placeholder="Role" className="w-40" />
        <Save label="Add contact" />
        {state.error ? (
          <span className="text-xs text-[var(--color-danger)]">{state.error}</span>
        ) : null}
      </form>
    </div>
  );
}

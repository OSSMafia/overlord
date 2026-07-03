'use client';

import { BILLING_CYCLES, formatMoney } from '@overlord/core';
import type { ContractorContact, ExternalPerson } from '@overlord/db';
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import {
  addContractorContact,
  addStaff,
  createEngagement,
  deleteContractorContact,
  deleteEngagement,
  deleteStaff,
  type ActionState,
} from './actions';
import type { EngagementWithProject } from './detail';

function Save({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="sm" disabled={pending}>
      {pending ? 'Saving…' : label}
    </Button>
  );
}

export function StaffPanel({
  contractorId,
  staff,
}: {
  contractorId: string;
  staff: ExternalPerson[];
}) {
  const [state, action] = useActionState<ActionState, FormData>(addStaff, {});
  return (
    <div className="space-y-4">
      {staff.length > 0 ? (
        <ul className="divide-y divide-[var(--color-border)]">
          {staff.map((p) => (
            <li key={p.id} className="flex items-center justify-between py-2 text-sm">
              <span>
                <span className="font-medium">{p.name}</span>
                {p.role ? (
                  <span className="ml-2 text-[var(--color-fg-muted)]">{p.role}</span>
                ) : null}
                {p.email ? (
                  <span className="ml-2 text-[var(--color-fg-muted)]">{p.email}</span>
                ) : null}
              </span>
              <form action={deleteStaff}>
                <input type="hidden" name="id" value={p.id} />
                <input type="hidden" name="contractorId" value={contractorId} />
                <Button type="submit" variant="ghost" size="sm">
                  Remove
                </Button>
              </form>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-[var(--color-fg-muted)]">No staff yet.</p>
      )}
      <form action={action} className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="contractorId" value={contractorId} />
        <Input name="name" placeholder="Name" required className="w-40" />
        <Input name="email" type="email" placeholder="Email" className="w-52" />
        <Input name="role" placeholder="Role" className="w-40" />
        <Save label="Add staff" />
        {state.error ? (
          <span className="text-xs text-[var(--color-danger)]">{state.error}</span>
        ) : null}
      </form>
    </div>
  );
}

export function EngagementsPanel({
  contractorId,
  engagements,
  projectOptions,
}: {
  contractorId: string;
  engagements: EngagementWithProject[];
  projectOptions: { id: string; name: string }[];
}) {
  const [state, action] = useActionState<ActionState, FormData>(createEngagement, {});
  return (
    <div className="space-y-4">
      {engagements.length > 0 ? (
        <ul className="space-y-2">
          {engagements.map((e) => (
            <li
              key={e.id}
              className="flex items-center justify-between rounded-[var(--radius)] border border-[var(--color-border)] p-3 text-sm"
            >
              <div>
                <div className="font-medium">{e.projectName ?? 'General engagement'}</div>
                <div className="text-[var(--color-fg-muted)]">
                  {e.obligationMinor != null
                    ? `${formatMoney(e.obligationMinor, e.currency)} / ${e.cadence}`
                    : 'No obligation set'}
                  {e.description ? ` — ${e.description}` : ''}
                </div>
              </div>
              <form action={deleteEngagement}>
                <input type="hidden" name="id" value={e.id} />
                <input type="hidden" name="contractorId" value={contractorId} />
                <Button type="submit" variant="ghost" size="sm">
                  Remove
                </Button>
              </form>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-[var(--color-fg-muted)]">No engagements yet.</p>
      )}
      <form
        action={action}
        className="grid grid-cols-2 gap-3 rounded-[var(--radius)] bg-[var(--color-muted)] p-3"
      >
        <input type="hidden" name="contractorId" value={contractorId} />
        <div className="col-span-2 text-sm font-medium">Add engagement</div>
        <Select name="projectId" defaultValue="">
          <option value="">— no project —</option>
          {projectOptions.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
        <Select name="cadence" defaultValue="monthly">
          {BILLING_CYCLES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
        <Input name="obligation" type="number" step="0.01" placeholder="Obligation amount" />
        <Input name="description" placeholder="Description" />
        <div className="col-span-2 flex items-center gap-2">
          <Save label="Add engagement" />
          {state.error ? (
            <span className="text-xs text-[var(--color-danger)]">{state.error}</span>
          ) : null}
        </div>
      </form>
    </div>
  );
}

export function ContractorContactsPanel({
  contractorId,
  contacts,
}: {
  contractorId: string;
  contacts: ContractorContact[];
}) {
  const [state, action] = useActionState<ActionState, FormData>(addContractorContact, {});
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
              <form action={deleteContractorContact}>
                <input type="hidden" name="id" value={c.id} />
                <input type="hidden" name="contractorId" value={contractorId} />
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
        <input type="hidden" name="contractorId" value={contractorId} />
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

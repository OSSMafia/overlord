'use client';

import { ENGAGEMENT_TYPES, ENTITY_STATUS } from '@overlord/core';
import type { Contractor } from '@overlord/db';
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/ui/button';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
import { createContractor, updateContractor, type ActionState } from './actions';

function Submit({ editing }: { editing: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? 'Saving…' : editing ? 'Save changes' : 'Create contractor'}
    </Button>
  );
}

export function ContractorForm({ contractor }: { contractor?: Contractor }) {
  const editing = !!contractor;
  const [state, action] = useActionState<ActionState, FormData>(
    editing ? updateContractor : createContractor,
    {},
  );
  return (
    <form action={action} className="max-w-xl space-y-4">
      {editing ? <input type="hidden" name="id" value={contractor!.id} /> : null}
      <div className="space-y-1.5">
        <Label htmlFor="orgName">Organization</Label>
        <Input id="orgName" name="orgName" defaultValue={contractor?.orgName} required autoFocus />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="category">Category</Label>
          <Input id="category" name="category" defaultValue={contractor?.category ?? ''} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="engagementType">Engagement</Label>
          <Select
            id="engagementType"
            name="engagementType"
            defaultValue={contractor?.engagementType ?? 'ongoing'}
          >
            {ENGAGEMENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="website">Website</Label>
          <Input id="website" name="website" type="url" defaultValue={contractor?.website ?? ''} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="status">Status</Label>
          <Select id="status" name="status" defaultValue={contractor?.status ?? 'active'}>
            {ENTITY_STATUS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          name="description"
          defaultValue={contractor?.description ?? ''}
        />
      </div>
      {state.error ? <p className="text-sm text-[var(--color-danger)]">{state.error}</p> : null}
      {state.ok ? <p className="text-sm text-[var(--color-success)]">Saved.</p> : null}
      <Submit editing={editing} />
    </form>
  );
}

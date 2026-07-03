'use client';

import { CLOUD_PROVIDERS } from '@overlord/core';
import type { System } from '@overlord/db';
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/ui/button';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
import { createSystem, updateSystem, type ActionState } from './actions';

interface Person {
  id: string;
  name: string;
}

function Submit({ editing }: { editing: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? 'Saving…' : editing ? 'Save changes' : 'Create system'}
    </Button>
  );
}

export function SystemForm({ people, system }: { people: Person[]; system?: System }) {
  const editing = !!system;
  const [state, action] = useActionState<ActionState, FormData>(
    editing ? updateSystem : createSystem,
    {},
  );
  return (
    <form action={action} className="max-w-xl space-y-4">
      {editing ? <input type="hidden" name="id" value={system!.id} /> : null}
      <div className="space-y-1.5">
        <Label htmlFor="name">Name</Label>
        <Input id="name" name="name" defaultValue={system?.name} required autoFocus />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="provider">Provider</Label>
          <Select id="provider" name="provider" defaultValue={system?.provider ?? 'azure'}>
            {CLOUD_PROVIDERS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="environment">Environment</Label>
          <Input
            id="environment"
            name="environment"
            defaultValue={system?.environment ?? ''}
            placeholder="prod, staging…"
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="accountIdentifier">Account identifier</Label>
        <Input
          id="accountIdentifier"
          name="accountIdentifier"
          defaultValue={system?.accountIdentifier ?? ''}
          placeholder="subscription / account id"
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="ownerPersonId">Owner</Label>
          <Select
            id="ownerPersonId"
            name="ownerPersonId"
            defaultValue={system?.ownerPersonId ?? ''}
          >
            <option value="">— none —</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="monthlyCost">Monthly cost</Label>
          <Input
            id="monthlyCost"
            name="monthlyCost"
            type="number"
            step="0.01"
            defaultValue={system?.monthlyCostMinor != null ? system.monthlyCostMinor / 100 : ''}
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="description">Description</Label>
        <Textarea id="description" name="description" defaultValue={system?.description ?? ''} />
      </div>
      {state.error ? <p className="text-sm text-[var(--color-danger)]">{state.error}</p> : null}
      {state.ok ? <p className="text-sm text-[var(--color-success)]">Saved.</p> : null}
      <Submit editing={editing} />
    </form>
  );
}

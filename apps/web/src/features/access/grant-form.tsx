'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { createGrant, type ActionState } from './actions';

interface Options {
  internal: { id: string; name: string }[];
  external: { id: string; name: string; org: string | null }[];
  systems: { id: string; name: string }[];
  subs: { id: string; name: string }[];
}

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="sm" disabled={pending}>
      {pending ? 'Granting…' : 'Grant access'}
    </Button>
  );
}

export function GrantForm({ options }: { options: Options }) {
  const [state, action] = useActionState<ActionState, FormData>(createGrant, {});
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <Select name="subject" defaultValue="" className="w-56">
        <option value="" disabled>
          Person…
        </option>
        <optgroup label="Internal">
          {options.internal.map((p) => (
            <option key={p.id} value={`internal:${p.id}`}>
              {p.name}
            </option>
          ))}
        </optgroup>
        <optgroup label="Contractor staff">
          {options.external.map((p) => (
            <option key={p.id} value={`external:${p.id}`}>
              {p.name}
              {p.org ? ` (${p.org})` : ''}
            </option>
          ))}
        </optgroup>
      </Select>

      <Select name="target" defaultValue="" className="w-56">
        <option value="" disabled>
          Target…
        </option>
        <optgroup label="Systems">
          {options.systems.map((s) => (
            <option key={s.id} value={`system:${s.id}`}>
              {s.name}
            </option>
          ))}
        </optgroup>
        <optgroup label="Vendor subscriptions">
          {options.subs.map((s) => (
            <option key={s.id} value={`subscription:${s.id}`}>
              {s.name}
            </option>
          ))}
        </optgroup>
      </Select>

      <Input name="accessLevel" placeholder="Access level (e.g. admin)" className="w-44" />
      <Submit />
      {state.error ? (
        <span className="text-xs text-[var(--color-danger)]">{state.error}</span>
      ) : null}
    </form>
  );
}

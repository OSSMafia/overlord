'use client';

import { APP_ROLES } from '@overlord/core';
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import {
  addAppUser,
  addInternalPerson,
  setAppUserRole,
  setAppUserStatus,
  type ActionState,
} from './admin-actions';

interface AppUser {
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
}
interface Person {
  id: string;
  name: string;
  email: string;
  department: string | null;
  title: string | null;
}

function Save({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="sm" disabled={pending}>
      {pending ? 'Saving…' : label}
    </Button>
  );
}

function UserRow({ u }: { u: AppUser }) {
  const [roleState, roleAction] = useActionState<ActionState, FormData>(setAppUserRole, {});
  const [statusState, statusAction] = useActionState<ActionState, FormData>(setAppUserStatus, {});
  const error = roleState.error ?? statusState.error;
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
      <span>
        <span className="font-medium">{u.name}</span>{' '}
        <span className="text-[var(--color-fg-muted)]">{u.email}</span>
        {u.status !== 'active' ? (
          <Badge tone="neutral" className="ml-2">
            {u.status}
          </Badge>
        ) : null}
      </span>
      <span className="flex items-center gap-2">
        {error ? <span className="text-xs text-[var(--color-danger)]">{error}</span> : null}
        <form action={roleAction}>
          <input type="hidden" name="id" value={u.id} />
          <Select
            name="role"
            defaultValue={u.role}
            className="h-8 w-28"
            onChange={(e) => e.currentTarget.form?.requestSubmit()}
          >
            {APP_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
        </form>
        <form action={statusAction}>
          <input type="hidden" name="id" value={u.id} />
          <input
            type="hidden"
            name="status"
            value={u.status === 'active' ? 'inactive' : 'active'}
          />
          <Button type="submit" variant="ghost" size="sm">
            {u.status === 'active' ? 'Deactivate' : 'Reactivate'}
          </Button>
        </form>
      </span>
    </li>
  );
}

export function AccessAdminPanel({ users, people }: { users: AppUser[]; people: Person[] }) {
  const [uState, addUser] = useActionState<ActionState, FormData>(addAppUser, {});
  const [pState, addPerson] = useActionState<ActionState, FormData>(addInternalPerson, {});

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>App users & roles</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <ul className="divide-y divide-[var(--color-border)]">
            {users.map((u) => (
              <UserRow key={u.id} u={u} />
            ))}
          </ul>
          <form
            action={addUser}
            className="flex flex-wrap items-end gap-3 border-t border-[var(--color-border)] pt-4"
          >
            <Input
              name="email"
              type="email"
              placeholder="email@company.com"
              required
              className="w-56"
            />
            <Input name="name" placeholder="Name" required className="w-40" />
            <Select name="role" defaultValue="viewer" className="w-28">
              {APP_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
            <Save label="Add user" />
            {uState.error ? (
              <span className="text-xs text-[var(--color-danger)]">{uState.error}</span>
            ) : null}
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Internal people directory</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {people.length > 0 ? (
            <ul className="divide-y divide-[var(--color-border)]">
              {people.map((p) => (
                <li key={p.id} className="py-2 text-sm">
                  <span className="font-medium">{p.name}</span>{' '}
                  <span className="text-[var(--color-fg-muted)]">
                    {p.email}
                    {p.department ? ` · ${p.department}` : ''}
                    {p.title ? ` · ${p.title}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-[var(--color-fg-muted)]">
              No internal people yet. Add them here to assign seats and system ownership.
            </p>
          )}
          <form
            action={addPerson}
            className="flex flex-wrap items-end gap-3 border-t border-[var(--color-border)] pt-4"
          >
            <Input name="name" placeholder="Name" required className="w-40" />
            <Input name="email" type="email" placeholder="Email" required className="w-52" />
            <Input name="department" placeholder="Department" className="w-36" />
            <Input name="title" placeholder="Title" className="w-36" />
            <Save label="Add person" />
            {pState.error ? (
              <span className="text-xs text-[var(--color-danger)]">{pState.error}</span>
            ) : null}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

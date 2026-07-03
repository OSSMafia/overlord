'use client';

import type { Project } from '@overlord/db';
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/ui/button';
import { Input, Label, Select, Textarea } from '@/components/ui/input';
import { createProject, updateProject, type ActionState } from './actions';

interface Person {
  id: string;
  name: string;
}

function Submit({ editing }: { editing: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? 'Saving…' : editing ? 'Save changes' : 'Create project'}
    </Button>
  );
}

export function ProjectForm({ people, project }: { people: Person[]; project?: Project }) {
  const editing = !!project;
  const [state, action] = useActionState<ActionState, FormData>(
    editing ? updateProject : createProject,
    {},
  );
  return (
    <form action={action} className="max-w-xl space-y-4">
      {editing ? <input type="hidden" name="id" value={project!.id} /> : null}
      <div className="space-y-1.5">
        <Label htmlFor="name">Name</Label>
        <Input id="name" name="name" defaultValue={project?.name} required autoFocus />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="description">Description</Label>
        <Textarea id="description" name="description" defaultValue={project?.description ?? ''} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="ownerPersonId">Owner</Label>
          <Select
            id="ownerPersonId"
            name="ownerPersonId"
            defaultValue={project?.ownerPersonId ?? ''}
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
          <Label htmlFor="targetDate">Target date</Label>
          <Input
            id="targetDate"
            name="targetDate"
            type="date"
            defaultValue={project?.targetDate ?? ''}
          />
        </div>
      </div>
      {state.error ? <p className="text-sm text-[var(--color-danger)]">{state.error}</p> : null}
      {state.ok ? <p className="text-sm text-[var(--color-success)]">Saved.</p> : null}
      <Submit editing={editing} />
    </form>
  );
}

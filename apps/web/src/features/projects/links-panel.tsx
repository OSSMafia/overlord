'use client';

import { X } from 'lucide-react';
import { useActionState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { linkToProject, unlinkFromProject, type ActionState } from './actions';
import type { ProjectLink } from './queries';

type Kind = 'vendor' | 'contractor' | 'system' | 'repository';

function AddLink({
  projectId,
  kind,
  options,
}: {
  projectId: string;
  kind: Kind;
  options: { id: string; name: string }[];
}) {
  const [state, action] = useActionState<ActionState, FormData>(linkToProject, {});
  if (options.length === 0)
    return <p className="text-xs text-[var(--color-fg-muted)]">Nothing available to link yet.</p>;
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="projectId" value={projectId} />
      <input type="hidden" name="kind" value={kind} />
      <Select name="targetId" className="w-56" defaultValue="">
        <option value="" disabled>
          Add {kind}…
        </option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </Select>
      <Button type="submit" variant="outline" size="sm">
        Add
      </Button>
      {state.error ? (
        <span className="text-xs text-[var(--color-danger)]">{state.error}</span>
      ) : null}
    </form>
  );
}

export function LinkSection({
  title,
  projectId,
  kind,
  links,
  options,
}: {
  title: string;
  projectId: string;
  kind: Kind;
  links: ProjectLink[];
  options: { id: string; name: string }[];
}) {
  const linkedIds = new Set(links.map((l) => l.targetId));
  const available = options.filter((o) => !linkedIds.has(o.id));
  return (
    <div className="space-y-2">
      <div className="text-sm font-medium">{title}</div>
      {links.length === 0 ? (
        <p className="text-xs text-[var(--color-fg-muted)]">None linked.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {links.map((l) => (
            <span key={l.linkId} className="inline-flex items-center gap-1">
              <Badge tone="neutral">{l.label}</Badge>
              <form action={unlinkFromProject}>
                <input type="hidden" name="projectId" value={projectId} />
                <input type="hidden" name="kind" value={kind} />
                <input type="hidden" name="linkId" value={l.linkId} />
                <button
                  type="submit"
                  aria-label={`Remove ${l.label}`}
                  className="text-[var(--color-fg-muted)] hover:text-[var(--color-danger)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </form>
            </span>
          ))}
        </div>
      )}
      <AddLink projectId={projectId} kind={kind} options={available} />
    </div>
  );
}

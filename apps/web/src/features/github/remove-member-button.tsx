'use client';

import { useState } from 'react';
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { removeCollaboratorAction, type ActionState } from './actions';

function ConfirmSubmit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="danger" disabled={pending}>
      {pending ? 'Removing…' : 'Remove'}
    </Button>
  );
}

export function RemoveMemberButton({ repoId, login }: { repoId: string; login: string }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState<ActionState, FormData>(removeCollaboratorAction, {});

  // Close the modal once the action succeeds.
  if (state.ok && open) setOpen(false);

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        Remove
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Remove ${login}?`}>
        <p className="mb-4 text-sm text-[var(--color-fg-muted)]">
          This removes <span className="font-medium text-[var(--color-fg)]">{login}</span> as a
          collaborator on this repository. They immediately lose access. This can’t be undone from
          Overlord.
        </p>
        {state.error ? (
          <p className="mb-3 text-sm text-[var(--color-danger)]">{state.error}</p>
        ) : null}
        <form action={action} className="flex justify-end gap-2">
          <input type="hidden" name="repoId" value={repoId} />
          <input type="hidden" name="login" value={login} />
          <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <ConfirmSubmit />
        </form>
      </Modal>
    </>
  );
}

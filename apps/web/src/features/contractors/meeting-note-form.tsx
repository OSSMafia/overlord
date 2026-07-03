'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/ui/button';
import { addMeetingNote, type ActionState } from './meetings-actions';

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="sm" disabled={pending}>
      {pending ? 'Saving…' : 'Add note'}
    </Button>
  );
}

export function MeetingNoteForm(props: {
  contractorId: string;
  graphEventId: string;
  subject: string;
  startsAt: string;
  endsAt: string;
  webLink: string;
}) {
  const [state, action] = useActionState<ActionState, FormData>(addMeetingNote, {});
  return (
    <form action={action} className="mt-2 flex items-start gap-2">
      <input type="hidden" name="contractorId" value={props.contractorId} />
      <input type="hidden" name="graphEventId" value={props.graphEventId} />
      <input type="hidden" name="subject" value={props.subject} />
      <input type="hidden" name="startsAt" value={props.startsAt} />
      <input type="hidden" name="endsAt" value={props.endsAt} />
      <input type="hidden" name="webLink" value={props.webLink} />
      <input
        name="body"
        placeholder="Add a note…"
        className="h-8 flex-1 rounded-[var(--radius)] border border-[var(--color-border)] bg-[var(--color-bg)] px-2 text-sm"
      />
      <Submit />
      {state.error ? (
        <span className="text-xs text-[var(--color-danger)]">{state.error}</span>
      ) : null}
    </form>
  );
}

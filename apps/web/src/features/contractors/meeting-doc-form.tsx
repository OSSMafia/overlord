'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { attachMeetingDocument, type ActionState } from './meetings-actions';

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="outline" size="sm" disabled={pending}>
      {pending ? 'Attaching…' : 'Attach'}
    </Button>
  );
}

export function MeetingDocForm(props: {
  contractorId: string;
  graphEventId: string;
  subject: string;
  startsAt: string;
  endsAt: string;
  webLink: string;
  documents: { id: string; title: string }[];
}) {
  const [state, action] = useActionState<ActionState, FormData>(attachMeetingDocument, {});
  if (props.documents.length === 0) return null;
  return (
    <form action={action} className="mt-2 flex items-center gap-2">
      <input type="hidden" name="contractorId" value={props.contractorId} />
      <input type="hidden" name="graphEventId" value={props.graphEventId} />
      <input type="hidden" name="subject" value={props.subject} />
      <input type="hidden" name="startsAt" value={props.startsAt} />
      <input type="hidden" name="endsAt" value={props.endsAt} />
      <input type="hidden" name="webLink" value={props.webLink} />
      <Select name="documentId" defaultValue="" className="h-8 w-56">
        <option value="" disabled>
          Attach a document…
        </option>
        {props.documents.map((d) => (
          <option key={d.id} value={d.id}>
            {d.title}
          </option>
        ))}
      </Select>
      <Submit />
      {state.error ? (
        <span className="text-xs text-[var(--color-danger)]">{state.error}</span>
      ) : null}
    </form>
  );
}

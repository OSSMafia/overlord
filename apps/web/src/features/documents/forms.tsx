'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/ui/button';
import { Input, Label, Select } from '@/components/ui/input';
import {
  requestReview,
  updateDocumentMeta,
  uploadDocument,
  uploadVersion,
  type ActionState,
} from './actions';

function Submit({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? pendingLabel : label}
    </Button>
  );
}

const DOC_TYPES = ['MSA', 'SOW', 'NDA', 'order_form', 'amendment', 'other'];

export function UploadDocumentForm() {
  const [state, action] = useActionState<ActionState, FormData>(uploadDocument, {});
  return (
    <form action={action} className="max-w-xl space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="title">Title</Label>
        <Input id="title" name="title" placeholder="Acme MSA 2026" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="docType">Type</Label>
        <Select id="docType" name="docType" defaultValue="MSA">
          {DOC_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="file">PDF</Label>
        <Input id="file" name="file" type="file" accept="application/pdf" required />
      </div>
      {state.error ? <p className="text-sm text-[var(--color-danger)]">{state.error}</p> : null}
      <Submit label="Upload document" pendingLabel="Uploading…" />
    </form>
  );
}

export function UploadVersionForm({ documentId }: { documentId: string }) {
  const [state, action] = useActionState<ActionState, FormData>(uploadVersion, {});
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="documentId" value={documentId} />
      <div className="space-y-1.5">
        <Label htmlFor="file">Upload new version (PDF)</Label>
        <Input id="file" name="file" type="file" accept="application/pdf" required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="note">Note</Label>
        <Input id="note" name="note" placeholder="e.g. redlines from legal" />
      </div>
      <Submit label="Add version" pendingLabel="Uploading…" />
      {state.error ? <p className="text-sm text-[var(--color-danger)]">{state.error}</p> : null}
      {state.ok ? <p className="text-sm text-[var(--color-success)]">{state.message}</p> : null}
    </form>
  );
}

export function DocumentMetaForm({
  document,
}: {
  document: {
    id: string;
    title: string;
    docType: string;
    effectiveDate: string | null;
    expiryDate: string | null;
    valueMinor: number | null;
  };
}) {
  const [state, action] = useActionState<ActionState, FormData>(updateDocumentMeta, {});
  return (
    <form action={action} className="grid max-w-xl grid-cols-2 gap-4">
      <input type="hidden" name="id" value={document.id} />
      <div className="col-span-2 space-y-1.5">
        <Label htmlFor="title">Title</Label>
        <Input id="title" name="title" defaultValue={document.title} required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="docType">Type</Label>
        <Select id="docType" name="docType" defaultValue={document.docType}>
          {DOC_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="value">Value</Label>
        <Input
          id="value"
          name="value"
          type="number"
          step="0.01"
          defaultValue={document.valueMinor != null ? document.valueMinor / 100 : ''}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="effectiveDate">Effective date</Label>
        <Input
          id="effectiveDate"
          name="effectiveDate"
          type="date"
          defaultValue={document.effectiveDate ?? ''}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="expiryDate">Expiry date</Label>
        <Input
          id="expiryDate"
          name="expiryDate"
          type="date"
          defaultValue={document.expiryDate ?? ''}
        />
      </div>
      <div className="col-span-2 flex items-center gap-3">
        <Submit label="Save details" pendingLabel="Saving…" />
        {state.error ? <p className="text-sm text-[var(--color-danger)]">{state.error}</p> : null}
        {state.ok ? <p className="text-sm text-[var(--color-success)]">{state.message}</p> : null}
      </div>
    </form>
  );
}

export function ReviewButton({ versionId, hasReview }: { versionId: string; hasReview: boolean }) {
  const [state, action] = useActionState<ActionState, FormData>(requestReview, {});
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="versionId" value={versionId} />
      <Submit
        label={hasReview ? 'Re-review with Claude' : 'Review with Claude'}
        pendingLabel="Starting…"
      />
      {state.error ? (
        <span className="text-sm text-[var(--color-danger)]">{state.error}</span>
      ) : null}
    </form>
  );
}

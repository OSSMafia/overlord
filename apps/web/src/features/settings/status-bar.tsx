'use client';

import { useFormStatus } from 'react-dom';
import { Button } from '@/components/ui/button';
import type { ActionState } from './actions';

export function SaveButton({ label = 'Save' }: { label?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? 'Saving…' : label}
    </Button>
  );
}

export function StatusMessage({ state }: { state: ActionState }) {
  if (state.error) return <p className="text-sm text-[var(--color-danger)]">{state.error}</p>;
  if (state.ok && state.message)
    return <p className="text-sm text-[var(--color-success)]">{state.message}</p>;
  return null;
}

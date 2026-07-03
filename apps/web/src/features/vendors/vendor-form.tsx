'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { buttonVariants, Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { createVendor, type ActionState } from './actions';
import { cn } from '@/lib/utils';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? 'Creating…' : 'Create vendor'}
    </Button>
  );
}

export function VendorForm() {
  const [state, formAction] = useActionState<ActionState, FormData>(createVendor, {});

  return (
    <form action={formAction} className="max-w-xl space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="name">Name</Label>
        <Input id="name" name="name" placeholder="Acme Inc." required autoFocus />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="website">Website</Label>
        <Input id="website" name="website" type="url" placeholder="https://acme.com" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="category">Category</Label>
        <Input id="category" name="category" placeholder="DevTools, Security, …" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="description">Description</Label>
        <Input id="description" name="description" placeholder="What they provide" />
      </div>

      {state.error ? <p className="text-sm text-[var(--color-danger)]">{state.error}</p> : null}

      <div className="flex items-center gap-3 pt-2">
        <SubmitButton />
        <Link href="/vendors" className={cn(buttonVariants({ variant: 'ghost' }))}>
          Cancel
        </Link>
      </div>
    </form>
  );
}

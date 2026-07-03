'use client';

import { BookOpen, Check } from 'lucide-react';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { dismissGuide } from './actions';

interface Step {
  title: string;
  body: React.ReactNode;
}

const STEPS: Step[] = [
  {
    title: 'Welcome to Overlord',
    body: (
      <p>
        Overlord tracks your vendors, contractors, systems, contracts and supply-chain security in
        one place. This quick guide points you at the first things to set up.
      </p>
    ),
  },
  {
    title: 'Connect GitHub',
    body: (
      <p>
        In{' '}
        <Link href="/settings" className="underline">
          Settings → GitHub
        </Link>
        , click <span className="font-medium">Create GitHub App</span> — it generates the private
        key for you, then install it on your org. Repos, pull requests and members then appear under{' '}
        <Link href="/github" className="underline">
          GitHub
        </Link>
        , and dependency CVEs under{' '}
        <Link href="/security" className="underline">
          Security
        </Link>
        .
      </p>
    ),
  },
  {
    title: 'Add your Claude API key',
    body: (
      <p>
        In{' '}
        <Link href="/settings" className="underline">
          Settings → Claude
        </Link>
        , paste an API key. Then upload a contract under{' '}
        <Link href="/contracts" className="underline">
          Contracts
        </Link>{' '}
        and click <span className="font-medium">Review with Claude</span> to get a structured
        summary and risk flags — the review runs in the background, so you can navigate away.
      </p>
    ),
  },
  {
    title: 'Add vendors & contractors',
    body: (
      <p>
        Create your first{' '}
        <Link href="/vendors" className="underline">
          vendor
        </Link>{' '}
        or{' '}
        <Link href="/contractors" className="underline">
          contractor
        </Link>
        , then attach subscriptions, seats, and contracts.
      </p>
    ),
  },
  {
    title: 'Enable calendar (optional)',
    body: (
      <p>
        Turn on calendar sync in your profile to see meetings with a contractor pulled from your
        Microsoft calendar, with total hours — all from your own calendar only.
      </p>
    ),
  },
];

export function Wizard({ autoOpen }: { autoOpen: boolean }) {
  const [open, setOpen] = useState(autoOpen);
  const [step, setStep] = useState(0);
  const [pending, start] = useTransition();
  const current = STEPS[step]!;
  const last = step === STEPS.length - 1;

  function finish(dismiss: boolean) {
    if (dismiss) start(() => dismissGuide());
    setOpen(false);
    setStep(0);
  }

  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        <BookOpen className="h-4 w-4" /> Guide
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title={current.title}>
        <div className="min-h-20 text-sm text-[var(--color-fg-muted)]">{current.body}</div>
        <div className="mt-4 flex items-center justify-between">
          <div className="flex gap-1">
            {STEPS.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 w-6 rounded-full ${
                  i <= step ? 'bg-[var(--color-primary)]' : 'bg-[var(--color-border)]'
                }`}
              />
            ))}
          </div>
          <div className="flex gap-2">
            {step > 0 ? (
              <Button variant="ghost" size="sm" onClick={() => setStep((s) => s - 1)}>
                Back
              </Button>
            ) : null}
            {last ? (
              <Button size="sm" disabled={pending} onClick={() => finish(true)}>
                <Check className="h-4 w-4" /> Done
              </Button>
            ) : (
              <Button size="sm" onClick={() => setStep((s) => s + 1)}>
                Next
              </Button>
            )}
          </div>
        </div>
      </Modal>
    </>
  );
}

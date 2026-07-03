'use client';

import { useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { setCalendarSync } from '@/features/wizard/actions';

export function CalendarToggle({ enabled }: { enabled: boolean }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant={enabled ? 'outline' : 'primary'}
      size="sm"
      disabled={pending}
      onClick={() => start(() => setCalendarSync(!enabled))}
    >
      {enabled ? 'Disable calendar sync' : 'Enable calendar sync'}
    </Button>
  );
}

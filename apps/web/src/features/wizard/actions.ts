'use server';

import { revalidatePath } from 'next/cache';
import { upsertPreferences } from '@/lib/preferences';
import { requireUser } from '@/lib/session';

export async function dismissGuide(): Promise<void> {
  const user = await requireUser();
  await upsertPreferences(user.appUserId, { guideDismissed: true });
  revalidatePath('/');
}

export async function setCalendarSync(enabled: boolean): Promise<void> {
  const user = await requireUser();
  await upsertPreferences(user.appUserId, { calendarSyncEnabled: enabled });
  revalidatePath('/');
}

import { CalendarClock, FileText, X } from 'lucide-react';
import { auth } from '@/auth';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CalendarToggle } from './calendar-toggle';
import { MeetingDocForm } from './meeting-doc-form';
import { MeetingNoteForm } from './meeting-note-form';
import { detachMeetingDocument } from './meetings-actions';
import { getContractorMeetings } from './meetings-queries';
import { getPreferences } from '@/lib/preferences';
import { requireUser } from '@/lib/session';

/** Contractor meetings pulled from the signed-in user's Microsoft calendar. */
export async function MeetingsCard({ contractorId }: { contractorId: string }) {
  const user = await requireUser();
  const prefs = await getPreferences(user.appUserId);
  const token = (await auth())?.graphAccessToken;
  const meetings =
    prefs.calendarSyncEnabled && token ? await getContractorMeetings(contractorId, token) : null;

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Meetings</CardTitle>
        <CalendarToggle enabled={prefs.calendarSyncEnabled} />
      </CardHeader>
      <CardContent>
        {!prefs.calendarSyncEnabled ? (
          <p className="text-sm text-[var(--color-fg-muted)]">
            Enable calendar sync to pull meetings with this contractor from your Microsoft calendar.
            Only your own calendar is read.
          </p>
        ) : !token ? (
          <p className="text-sm text-[var(--color-warning)]">
            Sign out and back in to grant calendar access.
          </p>
        ) : !meetings || meetings.events.length === 0 ? (
          <p className="text-sm text-[var(--color-fg-muted)]">
            No meetings found with this contractor’s people in the last 6 / next 3 months.
          </p>
        ) : (
          <>
            <div className="mb-4 flex items-center gap-2 text-sm">
              <CalendarClock className="h-4 w-4 text-[var(--color-fg-muted)]" />
              <span className="font-medium">{meetings.totalHours}h</span>
              <span className="text-[var(--color-fg-muted)]">
                across {meetings.events.length} meeting(s)
              </span>
            </div>
            <ul className="space-y-4">
              {meetings.events.map((e) => {
                const now = Date.now();
                const when = Date.parse(e.start);
                const tense = when > now ? 'upcoming' : Date.parse(e.end) > now ? 'now' : 'past';
                const ann = meetings.annotations[e.id];
                return (
                  <li
                    key={e.id}
                    className="rounded-[var(--radius)] border border-[var(--color-border)] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate font-medium">
                          {e.webLink ? (
                            <a
                              href={e.webLink}
                              target="_blank"
                              rel="noreferrer"
                              className="hover:underline"
                            >
                              {e.subject}
                            </a>
                          ) : (
                            e.subject
                          )}
                        </div>
                        <div className="text-xs text-[var(--color-fg-muted)]">
                          {new Date(e.start).toLocaleString()} —{' '}
                          {new Date(e.end).toLocaleTimeString()}
                        </div>
                      </div>
                      <Badge
                        tone={
                          tense === 'past' ? 'neutral' : tense === 'now' ? 'success' : 'warning'
                        }
                      >
                        {tense}
                      </Badge>
                    </div>
                    {ann?.notes.length ? (
                      <ul className="mt-2 space-y-1 border-l-2 border-[var(--color-border)] pl-3 text-sm">
                        {ann.notes.map((n) => (
                          <li key={n.id} className="text-[var(--color-fg-muted)]">
                            {n.body}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {ann?.documents.length ? (
                      <ul className="mt-2 flex flex-wrap gap-2">
                        {ann.documents.map((d) => (
                          <li key={d.attachmentId} className="inline-flex items-center gap-1">
                            <Badge tone="neutral">
                              <FileText className="mr-1 inline h-3 w-3" />
                              {d.title}
                            </Badge>
                            <form action={detachMeetingDocument}>
                              <input type="hidden" name="attachmentId" value={d.attachmentId} />
                              <input type="hidden" name="contractorId" value={contractorId} />
                              <button
                                type="submit"
                                aria-label="Detach document"
                                className="text-[var(--color-fg-muted)] hover:text-[var(--color-danger)]"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </form>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    <MeetingNoteForm
                      contractorId={contractorId}
                      graphEventId={e.id}
                      subject={e.subject}
                      startsAt={e.start}
                      endsAt={e.end}
                      webLink={e.webLink}
                    />
                    <MeetingDocForm
                      contractorId={contractorId}
                      graphEventId={e.id}
                      subject={e.subject}
                      startsAt={e.start}
                      endsAt={e.end}
                      webLink={e.webLink}
                      documents={meetings.contractorDocuments}
                    />
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
}

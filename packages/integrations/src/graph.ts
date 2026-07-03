/**
 * Microsoft Graph calendar access (per-user delegated). `getCalendarView` reads
 * the signed-in user's calendar over a window; the pure `matchContractorMeetings`
 * / `totalMeetingHours` helpers filter to a contractor's people and total the
 * time. Uses `fetch` with the user's delegated access token — no SDK needed.
 */

const GRAPH_BASE = 'https://graph.microsoft.com/v1.0';

export interface CalendarEvent {
  id: string;
  subject: string;
  organizerEmail: string;
  attendeeEmails: string[];
  start: string; // ISO
  end: string; // ISO
  webLink: string;
  isOnline: boolean;
}

interface GraphEvent {
  id: string;
  subject?: string;
  webLink?: string;
  isOnlineMeeting?: boolean;
  organizer?: { emailAddress?: { address?: string } };
  attendees?: { emailAddress?: { address?: string } }[];
  start?: { dateTime?: string; timeZone?: string };
  end?: { dateTime?: string; timeZone?: string };
}

/** Fetch the signed-in user's calendar view between two ISO instants. */
export async function getCalendarView(
  accessToken: string,
  window: { startISO: string; endISO: string },
  fetchImpl: typeof fetch = fetch,
): Promise<CalendarEvent[]> {
  const params = new URLSearchParams({
    startDateTime: window.startISO,
    endDateTime: window.endISO,
    $select: 'id,subject,organizer,attendees,start,end,webLink,isOnlineMeeting',
    $orderby: 'start/dateTime',
    $top: '100',
  });
  let url: string | null = `${GRAPH_BASE}/me/calendarView?${params.toString()}`;
  const events: CalendarEvent[] = [];

  while (url) {
    const res = await fetchImpl(url, {
      headers: { authorization: `Bearer ${accessToken}`, prefer: 'outlook.timezone="UTC"' },
    });
    if (!res.ok) throw new Error(`Graph calendarView failed: ${res.status}`);
    const body = (await res.json()) as { value: GraphEvent[]; '@odata.nextLink'?: string };
    for (const e of body.value) events.push(normalize(e));
    url = body['@odata.nextLink'] ?? null;
  }
  return events;
}

function normalize(e: GraphEvent): CalendarEvent {
  return {
    id: e.id,
    subject: e.subject ?? '(no subject)',
    organizerEmail: e.organizer?.emailAddress?.address?.toLowerCase() ?? '',
    attendeeEmails: (e.attendees ?? [])
      .map((a) => a.emailAddress?.address?.toLowerCase())
      .filter((a): a is string => !!a),
    start: toIso(e.start?.dateTime),
    end: toIso(e.end?.dateTime),
    webLink: e.webLink ?? '',
    isOnline: !!e.isOnlineMeeting,
  };
}

function toIso(dt?: string): string {
  if (!dt) return '';
  // Graph returns naive UTC (with Prefer: outlook.timezone="UTC"); ensure trailing Z.
  return dt.endsWith('Z') || /[+-]\d\d:\d\d$/.test(dt) ? dt : `${dt}Z`;
}

/**
 * Keep events where the organizer or any attendee matches one of the
 * contractor's emails, sorted chronologically. Pure.
 */
export function matchContractorMeetings(
  events: CalendarEvent[],
  contractorEmails: string[],
): CalendarEvent[] {
  const set = new Set(contractorEmails.map((e) => e.toLowerCase()).filter(Boolean));
  if (set.size === 0) return [];
  return events
    .filter((e) => set.has(e.organizerEmail) || e.attendeeEmails.some((a) => set.has(a)))
    .sort((a, b) => a.start.localeCompare(b.start));
}

/** Total meeting hours across events (sum of end-start). Pure. */
export function totalMeetingHours(events: CalendarEvent[]): number {
  const ms = events.reduce((sum, e) => {
    const s = Date.parse(e.start);
    const en = Date.parse(e.end);
    return Number.isFinite(s) && Number.isFinite(en) && en > s ? sum + (en - s) : sum;
  }, 0);
  return Math.round((ms / 3_600_000) * 10) / 10;
}

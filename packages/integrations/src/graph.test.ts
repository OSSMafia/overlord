import { describe, expect, it } from 'vitest';
import { matchContractorMeetings, totalMeetingHours, type CalendarEvent } from './graph';

function ev(partial: Partial<CalendarEvent>): CalendarEvent {
  return {
    id: 'x',
    subject: 's',
    organizerEmail: '',
    attendeeEmails: [],
    start: '',
    end: '',
    webLink: '',
    isOnline: false,
    ...partial,
  };
}

const events: CalendarEvent[] = [
  ev({
    id: 'a',
    organizerEmail: 'alice@acme.com',
    start: '2026-03-02T10:00:00Z',
    end: '2026-03-02T11:00:00Z',
  }),
  ev({
    id: 'b',
    attendeeEmails: ['bob@contractor.com'],
    start: '2026-01-05T09:00:00Z',
    end: '2026-01-05T10:30:00Z',
  }),
  ev({
    id: 'c',
    attendeeEmails: ['someone@else.com'],
    start: '2026-02-01T09:00:00Z',
    end: '2026-02-01T10:00:00Z',
  }),
];

describe('matchContractorMeetings', () => {
  it('keeps events with a matching organizer or attendee, sorted by start', () => {
    const matched = matchContractorMeetings(events, ['bob@contractor.com', 'alice@acme.com']);
    expect(matched.map((e) => e.id)).toEqual(['b', 'a']); // Jan before Mar
  });

  it('is case-insensitive', () => {
    expect(matchContractorMeetings(events, ['BOB@CONTRACTOR.COM']).map((e) => e.id)).toEqual(['b']);
  });

  it('returns nothing when there are no emails', () => {
    expect(matchContractorMeetings(events, [])).toEqual([]);
  });
});

describe('totalMeetingHours', () => {
  it('sums durations to one decimal', () => {
    const matched = matchContractorMeetings(events, ['bob@contractor.com', 'alice@acme.com']);
    expect(totalMeetingHours(matched)).toBe(2.5); // 1.5h + 1h
  });

  it('ignores malformed or zero-length events', () => {
    expect(totalMeetingHours([ev({ start: 'x', end: 'y' })])).toBe(0);
  });
});

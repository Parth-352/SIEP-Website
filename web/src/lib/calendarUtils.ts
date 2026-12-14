import { Meeting } from './types';
import { TEAMS } from './teams';

const DEFAULT_PORTAL_ORIGIN = 'https://ridersbay.vercel.app';
const DEFAULT_DURATION_MS = 60 * 60 * 1000;

function formatIcsUtc(timestampMs: number): string {
  const d = new Date(timestampMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  );
}

function escapeIcsText(raw: string): string {
  return raw
    .replace(/\\/g, '\\\\')
    .replace(/\r\n/g, '\\n')
    .replace(/\r/g, '\\n')
    .replace(/\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function foldIcsLine(line: string): string {
  if (line.length <= 74) return line;
  const parts: string[] = [];
  let cursor = 0;
  while (cursor < line.length) {
    const chunkLen = cursor === 0 ? 74 : 73;
    parts.push((cursor === 0 ? '' : ' ') + line.slice(cursor, cursor + chunkLen));
    cursor += chunkLen;
  }
  return parts.join('\r\n');
}

export function getMeetingWindow(meeting: Meeting): { startMs: number; endMs: number } {
  const startMs = meeting.actualStart || meeting.scheduledStart || meeting.createdAt || Date.now();
  const endMs =
    meeting.actualEnd ||
    meeting.scheduledEnd ||
    (meeting.actualDurationMs && meeting.actualDurationMs > 0
      ? startMs + meeting.actualDurationMs
      : startMs + DEFAULT_DURATION_MS);
  return {
    startMs,
    endMs: endMs > startMs ? endMs : startMs + DEFAULT_DURATION_MS,
  };
}

export function getMeetingSquadLabel(meeting: Meeting): string {
  if (meeting.isAllTeam) return 'All Squads';
  if (!meeting.squadIds || meeting.squadIds.length === 0) return 'SIEP Team';
  return meeting.squadIds.map((id) => TEAMS[id]?.shortName || id.toUpperCase()).join(', ');
}

function buildMeetingDescription(meeting: Meeting, portalOrigin: string): string {
  const portalUrl = `${portalOrigin.replace(/\/$/, '')}/dashboard?tab=meetings`;
  const lines = [
    `Google Meet: ${meeting.meetUrl}`,
    `Squads: ${getMeetingSquadLabel(meeting)}`,
    `Host: ${meeting.startedBy || meeting.createdBy}`,
  ];
  if (meeting.agenda?.trim()) {
    lines.push('', `Agenda: ${meeting.agenda.trim()}`);
  }
  lines.push('', `Check-In & Attendance Portal: ${portalUrl}`);
  return lines.join('\n');
}

/**
 * Serializes a single Meeting as an RFC 5545 VEVENT block (without checkInPin or attendee PII).
 */
export function buildMeetingIcsEventLines(meeting: Meeting, portalOrigin = DEFAULT_PORTAL_ORIGIN): string[] {
  const { startMs, endMs } = getMeetingWindow(meeting);
  const stampMs = meeting.updatedAt || meeting.createdAt || Date.now();
  const summary = `[SIEP] ${meeting.title}`;
  const description = buildMeetingDescription(meeting, portalOrigin);
  const status = meeting.status === 'cancelled' ? 'CANCELLED' : 'CONFIRMED';

  const rawLines = [
    'BEGIN:VEVENT',
    `UID:${meeting.id}@ridersbay.vercel.app`,
    `DTSTAMP:${formatIcsUtc(stampMs)}`,
    `DTSTART:${formatIcsUtc(startMs)}`,
    `DTEND:${formatIcsUtc(endMs)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `LOCATION:${escapeIcsText(meeting.meetUrl || `${portalOrigin}/dashboard?tab=meetings`)}`,
    ...(meeting.meetUrl ? [`URL:${meeting.meetUrl}`] : []),
    `STATUS:${status}`,
    'END:VEVENT',
  ];

  return rawLines.map(foldIcsLine);
}

/**
 * Generates a full RFC 5545 VCALENDAR file/feed for one or many meetings.
 */
export function buildCalendarIcsFeed(
  meetings: Meeting[],
  options?: {
    portalOrigin?: string;
    calendarName?: string;
  }
): string {
  const portalOrigin = options?.portalOrigin || DEFAULT_PORTAL_ORIGIN;
  const calendarName = options?.calendarName || 'Riders Bay SIEP Meetings';

  const header = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Riders Bay SIEP//Meetings Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
    'X-WR-TIMEZONE:Asia/Kolkata',
    'REFRESH-INTERVAL;VALUE=DURATION:PT15M',
    'X-PUBLISHED-TTL:PT15M',
  ];

  const eventLines = meetings.flatMap((m) => buildMeetingIcsEventLines(m, portalOrigin));
  return [...header, ...eventLines, 'END:VCALENDAR', ''].join('\r\n');
}

/**
 * Triggers browser download of a universal .ics file (compatible with Notion Calendar, Apple Calendar, Outlook).
 */
export function downloadMeetingIcs(meeting: Meeting): void {
  if (typeof window === 'undefined') return;
  const origin = window.location.origin || DEFAULT_PORTAL_ORIGIN;
  const icsContent = buildCalendarIcsFeed([meeting], {
    portalOrigin: origin,
    calendarName: meeting.title,
  });
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const slug = meeting.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);

  const link = document.createElement('a');
  link.href = url;
  link.download = `${slug || 'siep-meeting'}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Builds a universal 1-click Google Calendar event template URL (auto-syncs to Notion Calendar).
 */
export function buildGoogleCalendarUrl(meeting: Meeting, portalOrigin = DEFAULT_PORTAL_ORIGIN): string {
  const { startMs, endMs } = getMeetingWindow(meeting);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `[SIEP] ${meeting.title}`,
    dates: `${formatIcsUtc(startMs)}/${formatIcsUtc(endMs)}`,
    details: buildMeetingDescription(meeting, portalOrigin),
    location: meeting.meetUrl,
    ctz: 'Asia/Kolkata',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Builds a universal 1-click Outlook Web calendar compose URL.
 */
export function buildOutlookCalendarUrl(meeting: Meeting, portalOrigin = DEFAULT_PORTAL_ORIGIN): string {
  const { startMs, endMs } = getMeetingWindow(meeting);
  const params = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: `[SIEP] ${meeting.title}`,
    startdt: new Date(startMs).toISOString(),
    enddt: new Date(endMs).toISOString(),
    body: buildMeetingDescription(meeting, portalOrigin),
    location: meeting.meetUrl,
  });
  return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`;
}

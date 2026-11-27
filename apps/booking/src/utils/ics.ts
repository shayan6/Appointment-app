/** One appointment, for a calendar file. Times are ISO instants. */
export interface CalendarEvent {
  /** Stable and unique, so adding the same booking twice updates it instead of duplicating it */
  uid: string;
  title: string;
  startsAt: string;
  endsAt: string;
  description?: string;
  location?: string | null;
}

/**
 * An iCalendar (.ics) file with one event, which phones and calendar apps can import
 * ("Add to calendar"). Times are written in UTC, so every app shows them in its own time zone.
 */
export function buildIcs(event: CalendarEvent, now: Date = new Date()): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Appointment app//Booking//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${escapeText(event.uid)}`,
    `DTSTAMP:${formatUtc(now)}`,
    `DTSTART:${formatUtc(new Date(event.startsAt))}`,
    `DTEND:${formatUtc(new Date(event.endsAt))}`,
    `SUMMARY:${escapeText(event.title)}`,
  ];
  if (event.description) lines.push(`DESCRIPTION:${escapeText(event.description)}`);
  if (event.location) lines.push(`LOCATION:${escapeText(event.location)}`);
  lines.push('END:VEVENT', 'END:VCALENDAR');

  return `${lines.map(foldLine).join('\r\n')}\r\n`;
}

/** Saves text as a file through the browser's download. */
export function downloadFile(filename: string, content: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  // Give the browser a moment to start the download before the URL goes away.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** 2026-11-30T05:00:00.000Z → 20261130T050000Z */
function formatUtc(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
}

/** Backslashes, semicolons, commas and line breaks have to be escaped in iCalendar text. */
function escapeText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

const MAX_LINE_BYTES = 75;
const utf8 = new TextEncoder();

/**
 * Lines longer than 75 bytes are split, each continuation starting with a space.
 * Counted in UTF-8 bytes and split between characters, so Urdu text stays intact.
 */
function foldLine(line: string): string {
  const parts: string[] = [];
  let current = '';
  let currentBytes = 0;

  for (const char of line) {
    const bytes = utf8.encode(char).length;
    // Continuation lines start with a space, which counts towards their 75 bytes.
    const limit = parts.length === 0 ? MAX_LINE_BYTES : MAX_LINE_BYTES - 1;
    if (currentBytes + bytes > limit) {
      parts.push(current);
      current = '';
      currentBytes = 0;
    }
    current += char;
    currentBytes += bytes;
  }
  parts.push(current);

  return parts.join('\r\n ');
}

// Reuse only the RFC TEXT escaping and line folding primitives. This official
// snapshot export never reads, combines, stores, or exports personal plans.
import { escapeCalendarText, foldCalendarLine } from '@/lib/planner-calendar';
import {
    admissionEventBounds, admissionPrecisionNote, CALENDAR_DAY_MS, formatAdmissionRange,
    IST_OFFSET_MS, parseAdmissionDate, type AdmissionCalendarEvent, type AdmissionDate,
} from '@/lib/admission-calendar';

export interface AdmissionCalendarOccurrence {
    suffix: string;
    title: string;
    start: AdmissionDate;
    end?: AdmissionDate;
}

const utc = (time: number) => new Date(time).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
const dateValue = (day: string) => day.replace(/-/g, '');

function occurrenceDates(event: AdmissionCalendarEvent): AdmissionCalendarOccurrence[] {
    if (!admissionEventBounds(event)) return [];
    const start = parseAdmissionDate(event.start)!;
    const end = event.end ? parseAdmissionDate(event.end)! : undefined;

    // A scholarship export is a date-only student deadline marker, not a
    // months-long event blocking a calendar. Its full source window is in the
    // description and no cutoff hour is claimed.
    if (event.kind === 'scholarship') {
        return end ? [{ suffix: 'deadline', title: 'Student application deadline', start: end }] : [];
    }

    // RFC 5545 requires DTSTART and DTEND to use matching DATE / DATE-TIME
    // types. For application windows or mixed-precision spans, export separate
    // boundary markers. This never invents a clock time for the date-only end.
    if (end && (event.isApplicationWindow || start.precision !== end.precision)) {
        return [
            { suffix: 'start', title: `${event.title}: opening / start`, start },
            { suffix: 'end', title: `${event.title}: closing / end`, start: end },
        ];
    }
    return [{ suffix: 'event', title: event.title, start, ...(end ? { end } : {}) }];
}

function occurrenceLines(event: AdmissionCalendarEvent, occurrence: AdmissionCalendarOccurrence, stamp: string): string[] {
    const { start, end } = occurrence;
    const summary = `${event.tentative ? '[Tentative] ' : ''}${event.subject} — ${occurrence.title}`;
    const description = [
        `${event.cycle}. ${event.tentative ? 'Tentative in the reviewed issuer source; subject to revision.' : 'Listed in the reviewed issuer source; subsequent notices may change dates.'}`,
        `Recorded range: ${formatAdmissionRange(event)}. ${admissionPrecisionNote(event)}`,
        `Source reviewed ${event.reviewedOn}: ${event.sourceUrl}`,
        `Official portal: ${event.portalUrl}`,
        event.note ?? '',
        'Verify current notices and individual requirements with the issuer. This is not a personal target or an automatic reminder.',
    ].filter(Boolean).join(' ');
    const lines = [
        'BEGIN:VEVENT',
        `UID:${event.id}-${occurrence.suffix}@admissionsathi-official-dates.local`,
        `DTSTAMP:${stamp}`,
        start.precision === 'date' ? `DTSTART;VALUE=DATE:${dateValue(start.day)}` : `DTSTART:${utc(start.time)}`,
    ];

    if (end && end.precision === start.precision) {
        if (end.precision === 'date') {
            // A date range's source end is inclusive. RFC DATE DTEND is exclusive.
            const exclusive = new Date(end.time + CALENDAR_DAY_MS + IST_OFFSET_MS).toISOString().slice(0, 10);
            lines.push(`DTEND;VALUE=DATE:${dateValue(exclusive)}`);
        } else if (end.time > start.time) lines.push(`DTEND:${utc(end.time)}`);
    }
    lines.push(
        `STATUS:${event.tentative ? 'TENTATIVE' : 'CONFIRMED'}`,
        'TRANSP:TRANSPARENT',
        `SUMMARY:${escapeCalendarText(summary)}`,
        `DESCRIPTION:${escapeCalendarText(description)}`,
        'END:VEVENT',
    );
    return lines;
}

/** The exact export plan used by both preview and serializer. Duplicate or
 * unexportable source records cannot appear as extra calendar entries. */
export function planAdmissionCalendarExport(selected: readonly AdmissionCalendarEvent[]): {event: AdmissionCalendarEvent; occurrence: AdmissionCalendarOccurrence}[] {
    const entries: {event: AdmissionCalendarEvent; occurrence: AdmissionCalendarOccurrence}[] = [];
    const seen = new Set<string>();
    for (const event of selected) {
        if (!/^[a-z0-9-]{1,180}$/.test(event.id) || seen.has(event.id)) continue;
        seen.add(event.id);
        for (const occurrence of occurrenceDates(event)) entries.push({event,occurrence});
    }
    return entries;
}

/** Serialize only the events the user explicitly selected. No attendees,
 * alarms, account synchronization, background sends, or personal planner data. */
export function buildAdmissionCalendarIcs(selected: readonly AdmissionCalendarEvent[], now = new Date()): string {
    const stamp = utc(now.getTime());
    const lines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Admission Sathi//Reviewed Admission Dates//EN',
        'CALSCALE:GREGORIAN',
        'X-WR-CALNAME:Admission Sathi reviewed dates',
        'X-WR-TIMEZONE:Asia/Kolkata',
    ];
    for(const {event,occurrence} of planAdmissionCalendarExport(selected)) lines.push(...occurrenceLines(event, occurrence, stamp));
    lines.push('END:VCALENDAR');
    return lines.map(foldCalendarLine).join('\r\n') + '\r\n';
}

export function downloadAdmissionCalendar(selected: readonly AdmissionCalendarEvent[]): void {
    if (planAdmissionCalendarExport(selected).length === 0) return;
    const blob = new Blob([buildAdmissionCalendarIcs(selected)], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    try {
        anchor.href = url;
        anchor.download = 'admissionsathi-reviewed-admission-calendar.ics';
        document.body.appendChild(anchor);
        anchor.click();
    } finally {
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
}

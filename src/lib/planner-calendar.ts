import { isActivePlan, isPlanDate, todayDate, PLAN_STATUSES, MAX_PLAN_TEXT, type PlanItem } from '@/lib/admission-planner';

/** Export only active plans with the personal dates the student entered. */
export function calendarEligiblePlans(items: PlanItem[], today = todayDate(), includeHistorical = false): PlanItem[] {
    if (!isPlanDate(today)) return [];
    const occurrences = new Map<string, number>();
    for (const item of items) {
        if (typeof item.id === 'string') occurrences.set(item.id, (occurrences.get(item.id) ?? 0) + 1);
    }
    // An ambiguous local ID could overwrite another event on import. The
    // actual browser store rejects duplicates; defensively omit both here
    // rather than choosing an arbitrary winner or assigning new identity.
    return items.filter(item => PLAN_STATUSES.some(status => status.id === item.status)
        && isActivePlan(item) && typeof item.id === 'string' && occurrences.get(item.id) === 1
        && /^[a-zA-Z0-9_-]{1,100}$/.test(item.id)
        && typeof item.college === 'string' && item.college.trim().length > 0 && item.college.length <= MAX_PLAN_TEXT
        && typeof item.programme === 'string' && item.programme.length <= MAX_PLAN_TEXT
        && typeof item.targetDate === 'string' && isPlanDate(item.targetDate)
        && (includeHistorical || item.targetDate >= today));
}

/** RFC 5545 TEXT escaping; prevent a college name from injecting properties. */
export function escapeCalendarText(value: string): string {
    return value
        .replace(/\\/g, '\\\\')
        .replace(/\r\n|\r|\n|\u2028|\u2029/g, '\\n')
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .replace(/;/g, '\\;')
        .replace(/,/g, '\\,');
}

/** Fold content lines at 75 UTF-8 octets (not characters), retaining Unicode. */
export function foldCalendarLine(value: string): string {
    const encoder = new TextEncoder();
    const lines: string[] = [];
    let text = '';
    let bytes = 0;
    for (const character of value) {
        const length = encoder.encode(character).length;
        if (bytes + length > 75 && text.length > 0) {
            lines.push(text);
            text = ' ';
            bytes = 1;
        }
        text += character;
        bytes += length;
    }
    lines.push(text);
    return lines.join('\r\n');
}

/**
 * Floating, all-day dates preserve the user's calendar day across time zones.
 * With DATE DTSTART and no DTEND/DURATION, RFC 5545 defines a one-day event.
 * No organizer, attendee, alarm, external service, or calendar sync is added.
 */
export function buildPlannerCalendar(items: PlanItem[], now = new Date(), includeHistorical = false): string {
    const today = todayDate(now);
    const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
    const lines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Admission Sathi//Personal Planner//EN',
        'CALSCALE:GREGORIAN',
        'X-WR-CALNAME:Admission Sathi personal targets',
    ];
    for (const item of calendarEligiblePlans(items, today, includeHistorical)) {
        const historical = item.targetDate < today;
        const description = 'Manually entered personal planning target. Not an official admission deadline. Confirm current dates and requirements with the institution.'
            + (historical ? ' Past personal date at export; not an upcoming task.' : '');
        const summary = `${historical ? '[Past personal date] ' : ''}Personal target: ${item.college}${item.programme ? ` — ${item.programme}` : ''}`;
        lines.push(
            'BEGIN:VEVENT',
            `UID:${item.id}@admission-sathi-planner.local`,
            `DTSTAMP:${stamp}`,
            `DTSTART;VALUE=DATE:${item.targetDate.replace(/-/g, '')}`,
            'TRANSP:TRANSPARENT',
            `SUMMARY:${escapeCalendarText(summary)}`,
            `DESCRIPTION:${escapeCalendarText(description)}`,
            'END:VEVENT',
        );
    }
    lines.push('END:VCALENDAR');
    return lines.map(foldCalendarLine).join('\r\n') + '\r\n';
}

/** Generate a private local file. It is shared only if the student imports or sends it. */
export function downloadPlannerCalendar(items: PlanItem[], includeHistorical = false, now = new Date()): number {
    const eligible = calendarEligiblePlans(items, todayDate(now), includeHistorical);
    if (!eligible.length) return 0;
    const blob = new Blob([buildPlannerCalendar(eligible, now, includeHistorical)], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    try {
        anchor.href = url;
        anchor.download = 'admission-sathi-personal-targets.ics';
        document.body.appendChild(anchor);
        anchor.click();
    } finally {
        anchor.remove();
        // Delay revocation briefly so Safari and Chromium can begin the download.
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    return eligible.length;
}

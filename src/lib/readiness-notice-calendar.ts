import { z } from 'zod';
import manifest from '../../data/verified/institution-admission-notices-2027.json';
import { rankNeutralAdmissionNotices, rankNeutralAdmissionNoticesReviewedOn, formatRankNeutralAdmissionTiming, type RankNeutralAdmissionNotice } from '@/lib/rank-neutral-admission-notices';
import { nongovernmentAdmissionNotices, nongovernmentAdmissionNoticesReviewedOn } from '@/lib/nongovernment-admission-notices';
import type { InstitutionAdmissionNotice } from '@/lib/institution-admission-notices';
import { formatInstitutionAdmissionTiming, INSTITUTION_NOTICE_CERTAINTY } from '@/lib/institution-admission-notice-filter';
import { indianCalendarDay, readinessMilestonePeriod } from '@/lib/application-readiness';
import { isPlanDate } from '@/lib/admission-planner';
import { escapeCalendarText, foldCalendarLine } from '@/lib/planner-calendar';

const date = z.string().regex(/^202[67]-\d\d-\d\d$/).refine(value => {
    const parsed = new Date(value + 'T00:00:00.000Z');
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
});
const text = (max: number) => z.string().min(1).max(max);
const timing = z.discriminatedUnion('precision', [
    z.object({ precision: z.literal('day'), date }).strict(),
    z.object({ precision: z.literal('day-time'), date, time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/), timeZone: z.literal('not-stated') }).strict(),
    z.object({ precision: z.literal('day-range'), startDate: date, endDate: date }).strict(),
    z.object({ precision: z.literal('approximate'), label: text(100) }).strict(),
    z.object({ precision: z.literal('month'), month: z.string().regex(/^202[67]-(0[1-9]|1[0-2])$/) }).strict(),
]);
const choiceSchema = z.object({
    key: z.string().regex(/^[a-z0-9-]+-m[0-4]$/),
    noticeId: z.string().regex(/^[a-z0-9-]+$/),
    milestoneIndex: z.number().int().min(0).max(4),
    institution: text(220),
    programmes: z.array(text(220)).min(1).max(2),
    cycle: text(140),
    milestoneLabel: text(180),
    certainty: z.enum(['published', 'tentative', 'subject-to-change', 'approximate']),
    timing,
    sourceUrl: z.string().url().refine(raw => {
        if (/[\s\u0000-\u001f\u007f]/u.test(raw)) return false;
        try {
            const url = new URL(raw);
            return url.protocol === 'https:' && !url.username && !url.password && !url.port;
        } catch { return false; }
    }),
    sourceAccess: z.enum(['issuer-source', 'issuer-indexed']),
    limitation: text(600),
    reviewedOn: date,
}).strict().superRefine((row, ctx) => {
    if (row.key !== `${row.noticeId}-m${row.milestoneIndex}`) ctx.addIssue({ code: 'custom', message: 'Mismatched public milestone identity' });
    if (row.timing.precision === 'day-range' && row.timing.startDate > row.timing.endDate) ctx.addIssue({ code: 'custom', message: 'Reversed date range' });
    if (row.timing.precision === 'month' && row.certainty !== 'tentative') ctx.addIssue({ code: 'custom', message: 'Month precision must be tentative' });
    if ((row.timing.precision === 'approximate') !== (row.certainty === 'approximate')) ctx.addIssue({ code: 'custom', message: 'Approximate precision required' });
});
export type ReadinessNoticeCalendarChoice = z.infer<typeof choiceSchema>;

type ReadinessCalendarNotice = InstitutionAdmissionNotice | RankNeutralAdmissionNotice;
export function formatReadinessNoticeTiming(timing: ReadinessNoticeCalendarChoice['timing']) {
    return timing.precision === 'month' ? formatRankNeutralAdmissionTiming(timing) : formatInstitutionAdmissionTiming(timing);
}

function publicChoiceFields(row: ReadinessCalendarNotice, index: number, reviewedOn: string): ReadinessNoticeCalendarChoice | null {
    const milestone = row.milestones[index];
    if (!milestone) return null;
    const parsed = choiceSchema.safeParse({
        key: `${row.id}-m${index}`, noticeId: row.id, milestoneIndex: index,
        institution: row.institutionName, programmes: 'programmes' in row ? row.programmes : [row.programme], cycle: row.cycle,
        milestoneLabel: milestone.label, certainty: milestone.certainty, timing: milestone.timing,
        sourceUrl: row.sourceUrl, sourceAccess: 'sourceAccess' in row ? row.sourceAccess : 'issuer-source', limitation: row.limitation, reviewedOn,
    });
    return parsed.success ? parsed.data : null;
}

const reviewedCalendarSources: { notice: ReadinessCalendarNotice; reviewedOn: string }[] = manifest.rows.map(notice => ({
    notice: notice as InstitutionAdmissionNotice, reviewedOn: manifest.retrievedOn,
}));
const regionalReview = rankNeutralAdmissionNoticesReviewedOn;
const privateReview = nongovernmentAdmissionNoticesReviewedOn;
if (regionalReview) reviewedCalendarSources.push(...rankNeutralAdmissionNotices.map(notice => ({ notice, reviewedOn: regionalReview })));
if (privateReview) reviewedCalendarSources.push(...nongovernmentAdmissionNotices.map(notice => ({ notice, reviewedOn: privateReview })));

/** Only exact public manifest rows and their exact milestone records are
 * accepted; never turn arbitrary caller-supplied dates/URLs into an issuer event. */
export function validateReadinessCalendarChoice(input: unknown): ReadinessNoticeCalendarChoice | null {
    const parsed = choiceSchema.safeParse(input);
    if (!parsed.success) return null;
    const matching = reviewedCalendarSources.filter(row => row.notice.id === parsed.data.noticeId);
    // The public event UID contains the notice identity. An ambiguous ID
    // across source families must not silently collapse or overwrite events.
    if (matching.length !== 1 || matching[0]!.reviewedOn !== parsed.data.reviewedOn) return null;
    const expected = publicChoiceFields(matching[0]!.notice, parsed.data.milestoneIndex, matching[0]!.reviewedOn);
    // Even an issuer query/fragment must exactly match its reviewed public
    // source snapshot; never pass a caller's invented link or date to ICS.
    return expected && JSON.stringify(expected) === JSON.stringify(parsed.data) ? parsed.data : null;
}

export function readinessCalendarChoicesForNotice(notice: ReadinessCalendarNotice, reviewedOn?: string): ReadinessNoticeCalendarChoice[] {
    if (!reviewedOn) return [];
    return notice.milestones.flatMap((_milestone, index) => {
        const candidate = publicChoiceFields(notice, index, reviewedOn);
        return candidate && validateReadinessCalendarChoice(candidate) ? [candidate] : [];
    });
}

export function uniqueReadinessCalendarChoices(choices: readonly ReadinessNoticeCalendarChoice[]): ReadinessNoticeCalendarChoice[] {
    const unique = new Map<string, ReadinessNoticeCalendarChoice>();
    for (const input of choices) {
        const choice = validateReadinessCalendarChoice(input);
        if (choice && !unique.has(choice.key)) unique.set(choice.key, choice);
    }
    return [...unique.values()];
}

interface Boundary { day: string; suffix: 'date' | 'start' | 'end'; past: boolean }
function statedBoundaries(choice: ReadinessNoticeCalendarChoice, today: string): Boundary[] {
    const dates = choice.timing;
    if (dates.precision === 'approximate' || dates.precision === 'month') return [];
    if (dates.precision === 'day-range' && dates.startDate !== dates.endDate) {
        // Boundary markers, not an all-day block that could span an entire
        // qualifying-score year. The description preserves the complete range.
        return [
            { day: dates.startDate, suffix: 'start', past: dates.startDate < today },
            { day: dates.endDate, suffix: 'end', past: dates.endDate < today },
        ];
    }
    const day = dates.precision === 'day-range' ? dates.startDate : dates.date;
    // Issuer time zone is not stated. Export the stated calendar date only;
    // the literal source clock time stays in description, never in DTSTART.
    return [{ day, suffix: 'date', past: day < today }];
}

export function readinessCalendarSelection(choice: ReadinessNoticeCalendarChoice, today: string, includeHistorical: boolean) {
    if (!isPlanDate(today)) return { eligible: false, count: 0, omittedPast: 0, reason: 'Current India calendar day could not be determined' };
    const valid = validateReadinessCalendarChoice(choice);
    if (!valid) return { eligible: false, count: 0, omittedPast: 0, reason: 'Invalid or unreviewed date scope' };
    const boundaries = statedBoundaries(valid, today);
    if (!boundaries.length) return { eligible: false, count: 0, omittedPast: 0, reason: 'No exact calendar date stated' };
    const included = boundaries.filter(marker => includeHistorical || !marker.past);
    return {
        eligible: included.length > 0,
        count: included.length,
        omittedPast: boundaries.length - included.length,
        reason: included.length ? '' : 'Past stated date — enable historical dates to include',
    };
}

function boundaryLines(choice: ReadinessNoticeCalendarChoice, boundary: Boundary, stamp: string): string[] {
    const tentative = choice.certainty !== 'published';
    const qualifier = choice.certainty === 'subject-to-change' ? '[Subject to change] ' : tentative ? '[Tentative] ' : '';
    const historical = boundary.past ? '[Past stated date] ' : '';
    const clock = choice.timing.precision === 'day-time' ? '[Date only; issuer time zone unstated] ' : '';
    const boundaryLabel = boundary.suffix === 'start' ? ' — start of stated range' : boundary.suffix === 'end' ? ' — end of stated range' : '';
    const description = [
        `Exact programme scope: ${choice.programmes.join(' · ')} (${choice.cycle} cycle).`,
        `${INSTITUTION_NOTICE_CERTAINTY[choice.certainty]}. Reviewed issuer notice, not a personal application, appointment, eligibility assessment or seat confirmation.`,
        `Stated timing: ${formatReadinessNoticeTiming(choice.timing)}.`,
        choice.timing.precision === 'day-time'
            ? 'Calendar entry preserves the stated date only; the issuer did not specify a time zone. Verify the stated clock time directly.'
            : choice.timing.precision === 'day-range' ? 'Calendar export uses stated range boundary markers, not a continuous event or inferred deadline.' : 'Date-only marker; no cutoff hour is inferred.',
        boundary.past ? 'Historical stated date relative to the India calendar day at export; not an upcoming task.' : '',
        choice.limitation,
        `${choice.sourceAccess === 'issuer-indexed' ? 'Issuer-indexed notice' : 'Issuer source'} reviewed ${choice.reviewedOn}: ${choice.sourceUrl}.`,
        'Check the latest issuer corrections and your own eligibility before acting or paying. No automatic reminder or calendar sync is created.',
    ].filter(Boolean).join(' ');
    return [
        'BEGIN:VEVENT',
        // Stable identity from the public notice/milestone/boundary only.
        // Never a saved-item, database, student, device or account identifier.
        `UID:${choice.key}-${boundary.suffix}@admissionsathi-reviewed-notices.local`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${boundary.day.replace(/-/g, '')}`,
        ...(tentative ? ['STATUS:TENTATIVE'] : []),
        'TRANSP:TRANSPARENT',
        `SUMMARY:${escapeCalendarText(historical + qualifier + clock + choice.institution + ' — ' + choice.milestoneLabel + boundaryLabel)}`,
        `DESCRIPTION:${escapeCalendarText(description)}`,
        `URL:${choice.sourceUrl}`,
        'END:VEVENT',
    ];
}

export function buildReadinessNoticeCalendar(choices: readonly ReadinessNoticeCalendarChoice[], options: { includeHistorical: boolean; now: Date }) {
    const today = indianCalendarDay(options.now);
    const stamp = options.now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
    const lines = [
        'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Admission Sathi//Reviewed Institution Notices//EN',
        'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Reviewed institution notice dates',
    ];
    let count = 0;
    for (const choice of uniqueReadinessCalendarChoices(choices)) {
        for (const boundary of statedBoundaries(choice, today)) {
            if (boundary.past && !options.includeHistorical) continue;
            lines.push(...boundaryLines(choice, boundary, stamp));
            count++;
        }
    }
    lines.push('END:VCALENDAR');
    return { ics: lines.map(foldCalendarLine).join('\r\n') + '\r\n', count };
}

export function downloadReadinessNoticeCalendar(choices: readonly ReadinessNoticeCalendarChoice[], includeHistorical: boolean, now = new Date()): number {
    const { ics, count } = buildReadinessNoticeCalendar(choices, { includeHistorical, now });
    if (!count) return 0;
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    try {
        anchor.href = url;
        anchor.download = 'admission-sathi-reviewed-institution-dates.ics';
        document.body.append(anchor);
        anchor.click();
    } finally {
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    return count;
}

/** Display classification by stated date precision, not application status. */
export function readinessNoticeChoicePeriod(choice: ReadinessNoticeCalendarChoice, today: string) {
    return isPlanDate(today) && validateReadinessCalendarChoice(choice) ? readinessMilestonePeriod(choice.timing, today) : 'undated' as const;
}

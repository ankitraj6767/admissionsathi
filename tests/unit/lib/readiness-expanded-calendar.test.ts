import { describe, expect, it } from 'vitest';
import { nongovernmentAdmissionNotices, nongovernmentAdmissionNoticesReviewedOn } from '@/lib/nongovernment-admission-notices';
import { rankNeutralAdmissionNotices, rankNeutralAdmissionNoticesReviewedOn } from '@/lib/rank-neutral-admission-notices';
import { buildReadinessNoticeCalendar, formatReadinessNoticeTiming, readinessCalendarChoicesForNotice, readinessCalendarSelection, readinessNoticeChoicePeriod, validateReadinessCalendarChoice } from '@/lib/readiness-notice-calendar';

const choices = [
    ...nongovernmentAdmissionNotices.flatMap(row => readinessCalendarChoicesForNotice(row, nongovernmentAdmissionNoticesReviewedOn)),
    ...rankNeutralAdmissionNotices.flatMap(row => readinessCalendarChoicesForNotice(row, rankNeutralAdmissionNoticesReviewedOn)),
];
const now = new Date('2026-12-27T10:00:00Z');
const unfold = (text: string) => text.replace(/\r\n /g, '');

describe('expanded exact public notice calendar', () => {
    it('validates all 37 private/deemed and 68 regional milestones without inventing precision', () => {
        expect(choices).toHaveLength(105);
        expect(choices.every(choice => validateReadinessCalendarChoice(choice))).toBe(true);
        expect(new Set(choices.map(choice => choice.key)).size).toBe(choices.length);
    });

    it('permits only pinned official query or fragment, rejects arbitrary changes or private additions', () => {
        const special = choices.find(choice => choice.sourceUrl.includes('?hl=en-IN'))!;
        expect(special).toBeDefined();
        expect(validateReadinessCalendarChoice(special)).toEqual(special);
        for (const changed of [
            { ...special, sourceUrl: special.sourceUrl + '&token=private' },
            { ...special, sourceUrl: special.sourceUrl + '#edited' },
            { ...special, cycle: 'invented' },
            { ...special, programmes: ['Invented programme'] },
            { ...special, privateNote: 'secret' },
        ]) expect(validateReadinessCalendarChoice(changed)).toBeNull();
        const ics = unfold(buildReadinessNoticeCalendar([special], { includeHistorical: true, now }).ics);
        expect(ics).toContain('URL:' + special.sourceUrl);
        expect(ics).not.toContain('token=private');
        expect(ics).not.toMatch(/BEGIN:VALARM|ATTENDEE|ORGANIZER|STATUS:CONFIRMED/);
    });

    it('marks tentative month-only sources as undated and never generates an ICS date marker for them', () => {
        const month = choices.find(choice => choice.timing.precision === 'month')!;
        expect(month).toBeDefined();
        expect(readinessNoticeChoicePeriod(month, '2026-12-27')).toBe('undated');
        expect(formatReadinessNoticeTiming(month.timing)).toMatch(/20\d\d/);
        expect(readinessCalendarSelection(month, '2026-12-27', true)).toMatchObject({ eligible: false, count: 0 });
        expect(buildReadinessNoticeCalendar([month], { includeHistorical: true, now }).count).toBe(0);
    });

    it('keeps past markers opt-in and tentative exact dates labelled in the export', () => {
        const past = choices.find(choice => choice.timing.precision === 'day' && choice.timing.date < '2026-12-27')!;
        expect(readinessCalendarSelection(past, '2026-12-27', false)).toMatchObject({ eligible: false, count: 0 });
        expect(unfold(buildReadinessNoticeCalendar([past], { includeHistorical: true, now }).ics)).toContain('[Past stated date]');
        const tentative = choices.find(choice => choice.certainty === 'tentative' && choice.timing.precision === 'day')!;
        const ics = unfold(buildReadinessNoticeCalendar([tentative], { includeHistorical: true, now }).ics);
        expect(ics).toContain('STATUS:TENTATIVE');
        expect(ics).toContain('[Tentative]');
        expect(ics).toContain('not a personal application');
    });
});

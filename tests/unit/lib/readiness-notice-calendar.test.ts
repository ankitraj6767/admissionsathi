import { describe, expect, it } from 'vitest';
import { institutionAdmissionNotices, institutionAdmissionNoticesReviewedOn } from '@/lib/institution-admission-notices';
import {
    buildReadinessNoticeCalendar, readinessCalendarChoicesForNotice, readinessCalendarSelection,
    validateReadinessCalendarChoice, uniqueReadinessCalendarChoices, readinessNoticeChoicePeriod,
} from '@/lib/readiness-notice-calendar';

const now = new Date('2026-12-26T12:00:00.000Z');
const today = '2026-12-26';
const choices = institutionAdmissionNotices.flatMap(row => readinessCalendarChoicesForNotice(row, institutionAdmissionNoticesReviewedOn));
const choice = (noticeId: string, index: number) => choices.find(row => row.noticeId === noticeId && row.milestoneIndex === index)!;
const unfold = (text: string) => text.replace(/\r\n /g, '');

describe('exact reviewed notice calendar selection', () => {
    it('uses only exact, validated public notice/milestone scope', () => {
        expect(choices).toHaveLength(institutionAdmissionNotices.reduce((total, row) => total + row.milestones.length, 0));
        expect(choices.every(row => validateReadinessCalendarChoice(row))).toBe(true);
        const original = choice('nlud-llm-counselling', 0);
        for (const altered of [
            { ...original, institution: 'Other College' },
            { ...original, programmes: ['Other course'] },
            { ...original, sourceUrl: 'https://issuer.example/fake' },
            { ...original, certainty: 'tentative' },
            { ...original, timing: { precision: 'day-time', date: '2027-01-01', time: '11:00', timeZone: 'not-stated' } },
            { ...original, timing: { precision: 'day-time', date: '2027-02-30', time: '11:00', timeZone: 'not-stated' } },
            { ...original, timing: { precision: 'day-time', date: '2026-12-28', time: '11:00', timeZone: 'Asia/Kolkata' } },
            { ...original, savedId: 'private-owner-record' },
        ]) expect(validateReadinessCalendarChoice(altered)).toBeNull();
        expect(uniqueReadinessCalendarChoices([original, original])).toEqual([original]);
    });
    it('marks approximate/no-exact-date options ineligible even with history enabled', () => {
        const approximate = choice('iimk-pgp-finance', 1);
        expect(readinessCalendarSelection(approximate, today, true)).toMatchObject({ eligible: false, count: 0, reason: 'No exact calendar date stated' });
        const result = buildReadinessNoticeCalendar([approximate], { includeHistorical: true, now });
        expect(result.count).toBe(0);
        expect(result.ics).not.toContain('BEGIN:VEVENT');
        const noDates = institutionAdmissionNotices.find(row => row.id === 'iith-bdes-calendar')!;
        expect(readinessCalendarChoicesForNotice(noDates, institutionAdmissionNoticesReviewedOn)).toEqual([]);
    });
    it('exports source clock time without assuming a zone or instant; no private fields or personal confirmation', () => {
        const selected = choice('nlud-llm-counselling', 0);
        const result = buildReadinessNoticeCalendar([selected], { includeHistorical: false, now });
        const ics = unfold(result.ics);
        expect(result.count).toBe(1);
        expect(ics).toContain('DTSTART;VALUE=DATE:20261228');
        expect(ics).not.toContain('DTSTART:20261228T');
        expect(ics).not.toContain('TZID=');
        expect(ics).not.toContain('X-WR-TIMEZONE');
        expect(ics).toContain('11:00 (time as stated; zone not specified)'.replace(';', '\\;')); // RFC TEXT semicolon escaping.
        expect(ics).toContain('Date only; issuer time zone unstated'.replace(';', '\\;'));
        expect(ics).toContain('National Law University');
        expect(ics).toContain(selected.programmes[0]);
        expect(ics).toContain('URL:' + selected.sourceUrl);
        expect(ics).toContain('inconsistent dates');
        expect(ics).not.toContain('STATUS:CONFIRMED');
        expect(ics).not.toMatch(/BEGIN:VALARM|ATTENDEE|ORGANIZER|METHOD:REQUEST/);
        expect(ics).toContain('UID:nlud-llm-counselling-m0-date@admissionsathi-reviewed-notices.local');
    });
    it('exports a long date range as exact boundary markers and omits historical boundaries by default', () => {
        const policy = choice('iimk-pgp-finance', 0);
        expect(readinessCalendarSelection(policy, today, false)).toMatchObject({ eligible: true, count: 1, omittedPast: 1 });
        const future = buildReadinessNoticeCalendar([policy], { includeHistorical: false, now });
        expect(future.count).toBe(1);
        expect(future.ics).toContain('DTSTART;VALUE=DATE:20261231');
        expect(future.ics).not.toContain('DTSTART;VALUE=DATE:20260101');
        const history = buildReadinessNoticeCalendar([policy], { includeHistorical: true, now });
        expect(history.count).toBe(2);
        expect(history.ics).toContain('DTSTART;VALUE=DATE:20260101');
        expect(history.ics).toContain('DTSTART;VALUE=DATE:20261231');
        expect(history.ics).not.toContain('DTEND:');
        expect(unfold(history.ics)).toContain('[Past stated date]');
        expect(unfold(history.ics)).toContain('qualifying test-score date range');
        expect(unfold(history.ics)).toContain('start of stated range');
        expect(unfold(history.ics)).toContain('end of stated range');
    });
    it('requires opt-in for historical milestones and labels tentative and subject-to-change', () => {
        const past = choice('iima-pgpx-round-2', 0);
        expect(readinessCalendarSelection(past, today, false)).toMatchObject({ eligible: false });
        expect(buildReadinessNoticeCalendar([past], { includeHistorical: false, now }).count).toBe(0);
        const bpharm = choice('bits-bpharm-first-degree', 0);
        const change = choice('iima-pgpx-round-2', 1);
        const result = buildReadinessNoticeCalendar([past, bpharm, change, bpharm], { includeHistorical: true, now });
        const ics = unfold(result.ics);
        expect(result.count).toBe(4);
        expect(ics.match(/STATUS:TENTATIVE/g)).toHaveLength(3);
        expect(ics).toContain('[Tentative]');
        expect(ics).toContain('[Subject to change]');
        expect(ics).toContain('[Past stated date]');
        expect(ics).toContain('Issuer-indexed notice');
        expect(result.ics.split('\r\n').every(line => new TextEncoder().encode(line).length <= 75)).toBe(true);
    });
    it('rejects malformed calendar comparison day instead of treating all dates as past or future', () => {
        const selected = choice('bits-bpharm-first-degree', 0);
        for (const day of ['', '2027-02-30', 'bad']) {
            expect(readinessCalendarSelection(selected, day, true)).toMatchObject({ eligible: false, count: 0 });
            expect(readinessNoticeChoicePeriod(selected, day)).toBe('undated');
        }
    });

    it('re-evaluates date eligibility on the export day instead of trusting a stale selected view', () => {
        const selected = choice('bits-bpharm-first-degree', 0);
        const later = new Date('2026-12-28T18:30:00Z'); // 29 December in India.
        expect(buildReadinessNoticeCalendar([selected], { includeHistorical: false, now: later }).count).toBe(0);
        expect(buildReadinessNoticeCalendar([selected], { includeHistorical: true, now: later }).count).toBe(1);
    });
});

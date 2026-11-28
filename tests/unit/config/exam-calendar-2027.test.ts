import { describe, expect, it } from 'vitest';
import { iniCetJanuary2027Schedule, jeeMain2027Schedule, matDecember2026, pending2027Schedule } from '@/config/exam-calendar-2027';

describe('exam calendar source overrides', () => {
    it('labels NTA regular, late and correction deadlines separately', () => {
        const schedule = jeeMain2027Schedule('jee-main', 2027)!;
        expect(schedule.regularCloses.iso).toBe('2026-11-22T23:50:00+05:30');
        expect(schedule.lateCloses.iso).toBe('2026-11-26T23:50:00+05:30');
        expect(schedule.correctionCloses.iso).toBe('2026-11-29T23:50:00+05:30');
        expect(schedule.examDates).toBe('January 20–24 and January 28, 2027');
        expect(schedule.bulletin).toContain('202610241890224107.pdf');
        expect(jeeMain2027Schedule('jee-main', 2026)).toBeNull();
        expect(jeeMain2027Schedule('jee-advanced', 2027)).toBeNull();
    });

    it('identifies January 2027 as the admission session, not the exam date year', () => {
        const schedule = iniCetJanuary2027Schedule('ini-cet', 2027)!;
        expect(schedule.exam.iso).toBe('2026-11-01');
        expect(schedule.session).toBe('January 2027 admission session');
        expect(schedule.resultsStatus).toBe('Results available');
        expect(iniCetJanuary2027Schedule('ini-cet', 2026)).toBeNull();
        expect(iniCetJanuary2027Schedule('neet-ug', 2027)).toBeNull();
    });

    it('keeps December MAT modes separate with date-only registration cutoffs', () => {
        expect(matDecember2026.title).toBe('MAT December 2026');
        expect(matDecember2026.modes[0].registration.iso).toBe('2026-12-14');
        expect(matDecember2026.modes[0].admit.iso).toBe('2026-12-17T17:00:00');
        expect(matDecember2026.modes[0].test.iso).toBe('2026-12-20');
        expect(matDecember2026.modes[1].registration.iso).toBe('2026-12-21');
        expect(matDecember2026.modes[1].admit.iso).toBe('2026-12-24T17:00:00');
        expect(matDecember2026.modes[1].test.iso).toBe('2026-12-27');
        expect(matDecember2026.scores).toBe('By the first week of January 2027');
    });

    it('withholds only the identified unverified 2027 cycles', () => {
        for (const slug of ['neet-ug', 'neet-pg', 'cuet-ug', 'gpat', 'mat']) {
            expect(pending2027Schedule(slug, 2027)?.slug).toBe(slug);
            expect(pending2027Schedule(slug, 2026)).toBeUndefined();
            expect(pending2027Schedule(slug, 2028)).toBeUndefined();
        }
        expect(pending2027Schedule('ini-cet', 2027)).toBeUndefined();
        expect(pending2027Schedule('cuet-pg', 2027)).toBeUndefined();
    });
});

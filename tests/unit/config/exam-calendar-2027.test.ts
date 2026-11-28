import { describe, expect, it } from 'vitest';
import { jeeMain2027Schedule, pending2027Schedule } from '@/config/exam-calendar-2027';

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

    it('withholds only the three identified unverified 2027 cycles', () => {
        for (const slug of ['neet-pg', 'cuet-ug', 'gpat']) {
            expect(pending2027Schedule(slug, 2027)?.slug).toBe(slug);
            expect(pending2027Schedule(slug, 2026)).toBeUndefined();
            expect(pending2027Schedule(slug, 2028)).toBeUndefined();
        }
        expect(pending2027Schedule('neet-ug', 2027)).toBeUndefined();
        expect(pending2027Schedule('cuet-pg', 2027)).toBeUndefined();
    });
});

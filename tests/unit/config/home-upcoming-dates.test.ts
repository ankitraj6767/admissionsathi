import { describe, expect, it } from 'vitest';
import { selectHomeUpcomingDates } from '@/config/home-upcoming-dates';

const row = (examShortName: string, examYear = 2027, isKeyDate = true) =>
    ({ examShortName, examYear, isKeyDate });

describe('homepage calendar selection', () => {
    const excluded = ['JEE Advanced', 'BITSAT', 'XAT', 'NIMCET', 'CAT', 'JEE Main', 'NEET UG', 'NEET PG', 'CUET UG', 'GPAT', 'INI CET', 'MAT'].map((name) => row(name));
    const otherCycle = row('XAT', 2028);
    const otherExam = row('CLAT');
    const optional = row('Other', 2027, false);

    it('removes superseded or unverified cycles before truncating', () => {
        expect(selectHomeUpcomingDates([...excluded, otherCycle, otherExam, optional],
            { limit: 2, keyDatesOnly: false })).toEqual([otherCycle, otherExam]);
    });

    it('keeps prior exam cycles and distinct exams with similar names', () => {
        const pastCycles = ['CAT', 'JEE Main', 'NEET UG', 'NEET PG', 'CUET UG', 'GPAT', 'INI CET', 'MAT'].map((name) => row(name, 2026));
        const similar = row('CUET PG', 2027);
        expect(selectHomeUpcomingDates([...excluded, ...pastCycles, similar], { limit: 9, keyDatesOnly: true }))
            .toEqual([...pastCycles, similar]);
    });

    it('keeps key-date priority among remaining rows', () => {
        expect(selectHomeUpcomingDates([optional, ...excluded, otherExam],
            { limit: 3, keyDatesOnly: true })).toEqual([otherExam]);
    });

    it('falls back only to remaining rows and stays empty if all are withheld', () => {
        expect(selectHomeUpcomingDates([...excluded, optional],
            { limit: 3, keyDatesOnly: true })).toEqual([optional]);
        expect(selectHomeUpcomingDates(excluded, { limit: 3, keyDatesOnly: true })).toEqual([]);
    });
});

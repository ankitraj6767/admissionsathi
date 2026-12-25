import { describe, expect, it } from 'vitest';
import { indianCalendarDay, readinessCollegeSlug, readinessMilestonePeriod, readinessPage } from '@/lib/application-readiness';
import { readinessNoteRevision } from '@/lib/readiness-note';
import { readinessNoteSchema } from '@/schemas/application-readiness.schema';

describe('private readiness date and note helpers', () => {
    it('uses the India date boundary, not browser or UTC day', () => {
        expect(indianCalendarDay(new Date('2026-12-26T18:29:59Z'))).toBe('2026-12-26');
        expect(indianCalendarDay(new Date('2026-12-26T18:30:00Z'))).toBe('2026-12-27');
    });
    it('compares exact dates and intervals, never converts approximate or unspecified clock zones', () => {
        const today = '2026-12-28';
        expect(readinessMilestonePeriod({ precision: 'day', date: '2026-12-27' }, today)).toBe('past');
        expect(readinessMilestonePeriod({ precision: 'day-time', date: today, time: '11:00', timeZone: 'not-stated' }, today)).toBe('current-day');
        expect(readinessMilestonePeriod({ precision: 'day-range', startDate: '2026-12-27', endDate: '2027-01-01' }, today)).toBe('current-day');
        expect(readinessMilestonePeriod({ precision: 'day-range', startDate: '2027-01-01', endDate: '2027-01-05' }, today)).toBe('future');
        expect(readinessMilestonePeriod({ precision: 'approximate', label: 'First week of January' }, today)).toBe('undated');
    });
    it('bounds pagination and rejects spoofed current slugs', () => {
        for (const invalid of [undefined, ['2'], '2.5', '-1', '0x2', '99999']) expect(readinessPage(invalid)).toBe(1);
        expect(readinessPage('100')).toBe(100);
        expect(readinessCollegeSlug('iit-bombay')).toBe('iit-bombay');
        for (const invalid of ['../admin', '/colleges/x', 'a?token=1', 'javascript:alert(1)', '']) expect(readinessCollegeSlug(invalid)).toBeNull();
    });
    it('hashes exact previous note content and differentiates absent, null, empty and whitespace', () => {
        expect(new Set([undefined, null, '', '  ', 'a'].map(readinessNoteRevision)).size).toBe(5);
        expect(readinessNoteRevision('  legacy  ')).not.toBe(readinessNoteRevision('legacy'));
    });
    it('accepts bounded owner row and revision only, not client user or college override', () => {
        const input = { savedId: '507f1f77bcf86cd799439011', expectedRevision: readinessNoteRevision(undefined), note: 'a'.repeat(600) };
        expect(readinessNoteSchema.safeParse(input).success).toBe(true);
        expect(readinessNoteSchema.safeParse({ ...input, note: 'a'.repeat(601) }).success).toBe(false);
        expect(readinessNoteSchema.safeParse({ ...input, userId: 'other' }).success).toBe(false);
        expect(readinessNoteSchema.safeParse({ ...input, collegeId: 'other' }).success).toBe(false);
    });
});

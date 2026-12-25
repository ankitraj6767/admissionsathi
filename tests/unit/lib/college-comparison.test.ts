import { describe, expect, it } from 'vitest';
import {
    bestComparisonIndexes, comparisonRowHasDifferences, comparisonSourceStatus,
    formatComparisonValue, normalizeComparisonSlugs, rankingScope, readableComparisonText,
    reportedComparisonNumber, reportedStudentRating,
} from '@/lib/college-comparison';

describe('comparison input and data honesty', () => {
    it('accepts repeated query parameters, filters malformed slugs, deduplicates and caps columns', () => {
        expect(normalizeComparisonSlugs(['a,b', 'B,../private', 'c', 'd,e'])).toEqual(['a', 'b', 'c', 'd']);
        expect(normalizeComparisonSlugs(['a', {}, null, ' B '])).toEqual(['a', 'b']);
        expect(normalizeComparisonSlugs(new Array(41).fill('!'))).toEqual([]);
        expect(normalizeComparisonSlugs('a,b', 1)).toEqual(['a']);
    });

    it('does not allow a verified flag to override demo source notes', () => {
        expect(comparisonSourceStatus(true, 'Demonstration data — figures shown are illustrative samples')).toBe('demonstration');
        expect(comparisonSourceStatus(true, 'https://example.edu/official-report')).toBe('source-recorded');
        expect(comparisonSourceStatus(true, undefined)).toBe('unverified');
        expect(comparisonSourceStatus(false, 'Some source note')).toBe('unverified');
    });

    it('does not turn a default rating into a poor rating or an unreported value into zero', () => {
        expect(reportedStudentRating(0, 0)).toBeNull();
        expect(reportedStudentRating(4.2, 0)).toBeNull();
        expect(reportedStudentRating(4.2, 16)).toBe(4.2);
        expect(reportedComparisonNumber(0)).toBe(0);
        expect(reportedComparisonNumber(undefined)).toBeNull();
        expect(readableComparisonText('—')).toBeNull();
        expect(readableComparisonText('Not reported')).toBeNull();
        expect(readableComparisonText('Unknown')).toBeNull();
        expect(formatComparisonValue('Annual fee',123456.78)).toBe('₹ 1,23,456.78');
        expect(formatComparisonValue('Highest package', null)).toBe('Not reported');
        expect(formatComparisonValue('Annual fee', 0)).toBe('₹ 0');
        expect(formatComparisonValue('Ranking year', 2025)).toBe('2025');
        expect(formatComparisonValue('Placement rate (%)', 78)).toBe('78%');
    });

    it('only highlights a lower rank with comparable source, year and category', () => {
        const engineering = rankingScope('source-recorded', 2025, 'Engineering');
        const law = rankingScope('source-recorded', 2025, 'Law');
        const old = rankingScope('source-recorded', 2024, 'engineering');
        const row = { label: 'NIRF rank', group: 'Ranking', values: [3, 10], higherIsBetter: false };
        expect(bestComparisonIndexes({ ...row, comparisonKeys: [engineering, engineering] })).toEqual(new Set([0]));
        expect(bestComparisonIndexes({ ...row, comparisonKeys: [engineering, law] })).toEqual(new Set());
        expect(bestComparisonIndexes({ ...row, comparisonKeys: [engineering, old] })).toEqual(new Set());
        expect(bestComparisonIndexes({ ...row, comparisonKeys: [engineering, null] })).toEqual(new Set());
        expect(bestComparisonIndexes({ ...row, values: [3, 3], comparisonKeys: [engineering, engineering] })).toEqual(new Set());
        expect(rankingScope('unverified', 2025, 'Engineering')).toBeNull();
    });

    it('treats identical missing values as equal and preserves genuine differences', () => {
        const row = { label: 'Fees', group: 'Fees' };
        expect(comparisonRowHasDifferences({ ...row, values: [null, '—'] })).toBe(false);
        expect(comparisonRowHasDifferences({ ...row, values: [0, null] })).toBe(true);
        expect(comparisonRowHasDifferences({ ...row, values: [37, 37], comparisonKeys: ['2025:law', '2025:engineering'] })).toBe(true);
        expect(comparisonRowHasDifferences({ ...row, values: ['Delhi', ' delhi '] })).toBe(false);
    });
});

import { describe, expect, it } from 'vitest';
import { missingCutoffMappings, validateCutoffRows } from '@/lib/cutoff-import-validation';
const mapping = {
    collegeName: 'College', branchName: 'Branch', category: 'Category', quota: 'Quota',
    round: 'Round', openingRank: 'Opening', closingRank: 'Rank', closingPercentile: 'Percentile',
    closingScore: 'Score', seats: 'Seats', annualFee: 'Fee', nirfRank: 'NIRF',
};
const good = { College: 'Fixture college', Branch: 'B.Tech', Category: 'General', Rank: '9,000' };
describe('shared CSV cutoff row validation', () => {
    it('preserves valid ranks, decimal scores/percentiles, Indian fees and defaults without fabricating blanks', () => {
        const result = validateCutoffRows([
            { ...good, Fee: '1,23,456.50', Score: '78.125', Percentile: '99.999', Opening: '2,000', NIRF: '10', Seats: '20', Round: '2' },
            { ...good, Rank: ' ', Score: '0', Fee: ' ', Round: '' },
        ], mapping);
        expect(result.invalidRows).toBe(0);
        expect(result.issues).toEqual([]);
        expect(result.rows[0]).toMatchObject({ collegeName: 'Fixture college', closingRank: 9000, closingScore: 78.125, closingPercentile: 99.999, annualFee: 123456.5, openingRank: 2000, nirfRank: 10, seats: 20, round: 2, quota: 'All India' });
        expect(result.rows[1]).toMatchObject({ closingScore: 0, round: 1 });
        expect(result.rows[1]).not.toHaveProperty('closingRank');
        expect(result.rows[1]).not.toHaveProperty('annualFee');
    });
    it('rejects each mapped invalid optional value even when a closing metric exists', () => {
        const malformed: Record<string, string>[] = [
            { Rank: '-1' }, { Rank: '1.5' }, { Rank: 'Infinity' }, { Rank: '0x10' }, { Rank: '1,,0' },
            { Opening: '-1' }, { Opening: '1.5' }, { Percentile: '101' }, { Percentile: 'oops' },
            { Score: '-0.1' }, { Score: 'NaN' }, { Seats: '-1' }, { Seats: '1.5' }, { Fee: '-1' },
            { Fee: 'Infinity' }, { NIRF: '0' }, { Round: '0' }, { Round: '13' }, { Round: '1.5' },
            { College: 'x'.repeat(221) }, { Branch: 'y'.repeat(201) }, { Category: ' ' },
            { Rank: ' ', Score: ' ', Percentile: '' },
        ];
        const result = validateCutoffRows(malformed.map(row => ({ ...good, ...row })), mapping);
        expect(result.rows).toEqual([]);
        expect(result.invalidRows).toBe(malformed.length);
        for (let i = 0; i < malformed.length; i++) expect(result.issues.some(issue => issue.row === i + 2)).toBe(true);
    });
    it('bounds diagnostics while retaining exact rejected row count for a large invalid file and rejects blank required mappings', () => {
        const rows = Array.from({ length: 20_000 }, () => ({ ...good, College: '', Branch: '', Rank: '-4' }));
        const result = validateCutoffRows(rows, mapping);
        expect(result.invalidRows).toBe(20_000);
        expect(result.rows).toHaveLength(0);
        expect(result.issues).toHaveLength(200);
        expect(missingCutoffMappings({ collegeName: 'College', branchName: ' ', category: '' })).toEqual(['branchName', 'category']);
    });
});

import { describe, expect, it } from 'vitest';
import data from '../../../data/verified/josaa-2026-round5-iit-cohort.json';
import { DEFAULT_JOSAA_FILTERS, filterJosaaRows, josaaFilterOptions, josaaRankListLabel, validateJosaaCohort } from '@/lib/josaa-cutoffs';
import { josaaCutoffRows } from '@/lib/josaa-cutoff-data';

describe('official JoSAA source reference', () => {
    it('validates all 160 exact rows, including 5 preparatory rows without numeric projection', () => {
        expect(josaaCutoffRows).toHaveLength(160);
        expect(new Set(josaaCutoffRows.map(row => row.sourceId)).size).toBe(4);
        expect(new Set(josaaCutoffRows.map(row => row.sourceId + row.programmeName)).size).toBe(11);
        const preparatory = josaaCutoffRows.filter(row => row.openingRankRaw.endsWith('P') || row.closingRankRaw.endsWith('P'));
        expect(preparatory).toHaveLength(5);
        for (const row of preparatory) {
            if (row.openingRankRaw.endsWith('P')) expect(row.openingRank).toBeUndefined();
            if (row.closingRankRaw.endsWith('P')) expect(row.closingRank).toBeUndefined();
        }
    });
    it('enforces exact institute/programme/seat type/pool/quota and does not combine rank lists', () => {
        const rows = filterJosaaRows(josaaCutoffRows, DEFAULT_JOSAA_FILTERS);
        expect(rows).toHaveLength(11);
        expect(rows.every(row => row.seatType === 'OPEN' && row.genderPool === 'Gender-Neutral' && row.quota === 'AI' && row.openingRankList === 'Common Rank List')).toBe(true);
        const choice = { ...DEFAULT_JOSAA_FILTERS, institute: 'IR-E-U-0456', programme: 'Mechanical Engineering (4 Years, Bachelor of Technology)', seatType: 'SC (PwD)' as const };
        const result = filterJosaaRows(josaaCutoffRows, choice);
        expect(result).toHaveLength(1);
        expect(result[0].openingRankRaw).toBe('21P');
        expect(result[0].closingRankRaw).toBe('21P');
        expect(filterJosaaRows(josaaCutoffRows, { ...choice, genderPool: 'Female-only (including Supernumerary)' })).toEqual([]);
        expect(josaaRankListLabel(result[0].closingRankList, result[0].seatType)).toBe('Preparatory rank list (P)');
        expect(josaaFilterOptions(josaaCutoffRows).institutes).toHaveLength(4);
        expect(josaaFilterOptions(josaaCutoffRows).programmes).toHaveLength(4);
    });
    it('rejects invalid source, altered rank-list labels, numeric P conversion and duplicate records', () => {
        const badUrl = structuredClone(data); badUrl.rows[0].programmeSourceUrl = 'https://iitb.ac.in.evil.example/';
        expect(() => validateJosaaCohort(badUrl)).toThrow();
        const bad = structuredClone(data); const row = bad.rows.find(row => row.closingRankRaw.endsWith('P'))!;
        row.closingRank = Number(row.closingRankRaw.slice(0, -1));
        expect(() => validateJosaaCohort(bad)).toThrow(/rank/);
        const mixed = structuredClone(data); mixed.rows[0].openingRankList = 'Category rank';
        expect(() => validateJosaaCohort(mixed)).toThrow(/rank/);
        const dup = structuredClone(data); dup.rows[1] = dup.rows[0];
        expect(() => validateJosaaCohort(dup)).toThrow(/Duplicate/);
    });
});

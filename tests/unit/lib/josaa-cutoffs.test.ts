import { describe, expect, it } from 'vitest';
import supplemental from '../../../data/verified/josaa-2026-round5-iit-cohort-2.json';
import expansion from '../../../data/verified/josaa-2026-round5-iit-cohort-3.json';
import data from '../../../data/verified/josaa-2026-round5-iit-cohort.json';
import { DEFAULT_JOSAA_FILTERS, filterJosaaRows, josaaFilterOptions, josaaRankListLabel, validateJosaaCohort, validateJosaaSupplement,validateJosaaExpansion,packJosaaRows,unpackJosaaRows } from '@/lib/josaa-cutoffs';
import { josaaCutoffRows,josaaPreviousRows } from '@/lib/josaa-cutoff-data';

describe('official JoSAA source reference', () => {
    it('cross-checks the existing 301 rows and adds all 240 exact source-coordinate expansion rows',()=>{
        expect(josaaPreviousRows).toHaveLength(301);expect(josaaCutoffRows.slice(0,301)).toEqual(josaaPreviousRows);
        const extra=validateJosaaExpansion(expansion,josaaPreviousRows);expect(extra).toHaveLength(240);
        const patna=filterJosaaRows(extra,{...DEFAULT_JOSAA_FILTERS,institute:'IR-E-U-0064',programme:'Mechanical Engineering (4 Years, Bachelor of Technology)'});
        expect(patna[0]).toMatchObject({sourceTableRow:2067,openingRankRaw:'9017',closingRankRaw:'12088'});
        const prep=filterJosaaRows(extra,{...DEFAULT_JOSAA_FILTERS,institute:'IR-E-U-0184',programme:'Mechanical Engineering (4 Years, Bachelor of Technology)',seatType:'OPEN (PwD)'});
        expect(prep[0]).toMatchObject({openingRankRaw:'554P',closingRankList:'Preparatory Rank List'});expect(prep[0].openingRank).toBeUndefined();
        const packed=packJosaaRows(josaaCutoffRows),unpacked=unpackJosaaRows(packed);
        expect(packJosaaRows(unpacked)).toEqual(packed);expect(JSON.stringify(packed).length).toBeLessThan(JSON.stringify(josaaCutoffRows).length*0.6);
        expect(filterJosaaRows(unpacked,{...DEFAULT_JOSAA_FILTERS,institute:'IR-E-U-0064',programme:'Mechanical Engineering (4 Years, Bachelor of Technology)'})).toHaveLength(1);
        const previous=structuredClone(josaaPreviousRows);previous[0].openingRankRaw='9999';expect(()=>validateJosaaExpansion(expansion,previous)).toThrow(/Prior 301/);
        const wrong=structuredClone(expansion);wrong.rows[0].closingRankRaw='99999';expect(()=>validateJosaaExpansion(wrong,josaaPreviousRows)).toThrow(/source row/);
        const duplicate=structuredClone(expansion);duplicate.rows[0]=duplicate.rows[1];expect(()=>validateJosaaExpansion(duplicate,josaaPreviousRows)).toThrow(/duplicate/);
    });
    it('validates all 541 exact rows, including 38 preparatory rows without numeric projection', () => {
        expect(josaaCutoffRows).toHaveLength(541);
        expect(new Set(josaaCutoffRows.map(row => row.sourceId)).size).toBe(14);
        expect(new Set(josaaCutoffRows.map(row => row.sourceId + row.reportedAcademicProgramName)).size).toBe(41);
        const preparatory = josaaCutoffRows.filter(row => row.openingRankRaw.endsWith('P') || row.closingRankRaw.endsWith('P'));
        expect(preparatory).toHaveLength(38);
        for (const row of preparatory) {
            if (row.openingRankRaw.endsWith('P')) expect(row.openingRank).toBeUndefined();
            if (row.closingRankRaw.endsWith('P')) expect(row.closingRank).toBeUndefined();
        }
    });
    it('enforces exact institute/programme/seat type/pool/quota and does not combine rank lists', () => {
        const rows = filterJosaaRows(josaaCutoffRows, DEFAULT_JOSAA_FILTERS);
        expect(rows).toHaveLength(41);
        expect(rows.every(row => row.seatType === 'OPEN' && row.genderPool === 'Gender-Neutral' && row.quota === 'AI' && row.openingRankList === 'Common Rank List')).toBe(true);
        const choice = { ...DEFAULT_JOSAA_FILTERS, institute: 'IR-E-U-0456', programme: 'Mechanical Engineering (4 Years, Bachelor of Technology)', seatType: 'SC (PwD)' as const };
        const result = filterJosaaRows(josaaCutoffRows, choice);
        expect(result).toHaveLength(1);
        expect(result[0].openingRankRaw).toBe('21P');
        expect(result[0].closingRankRaw).toBe('21P');
        expect(filterJosaaRows(josaaCutoffRows, { ...choice, genderPool: 'Female-only (including Supernumerary)' })).toEqual([]);
        expect(josaaRankListLabel(result[0].closingRankList, result[0].seatType)).toBe('Preparatory rank list (P)');
        expect(josaaFilterOptions(josaaCutoffRows).institutes).toHaveLength(14);
        expect(josaaFilterOptions(josaaCutoffRows).programmes).toHaveLength(4);
    });
    it('validates supplemental counts, exact source/programme, no overlapping institution IDs, and known exact raw ranks', () => {
        const extra = validateJosaaSupplement(supplemental), original = validateJosaaCohort(data);
        expect(extra).toHaveLength(141);
        expect(new Set(extra.map(row=>row.sourceId)).size).toBe(10);
        expect(extra.some(row=>original.some(old=>old.sourceId===row.sourceId))).toBe(false);
        const patna = filterJosaaRows(extra, {...DEFAULT_JOSAA_FILTERS, institute:'IR-E-U-0064'});
        expect(patna[0].openingRankRaw).toBe('2184');
        expect(patna[0].closingRankRaw).toBe('3635');
        const dhanbad=filterJosaaRows(extra,{...DEFAULT_JOSAA_FILTERS,institute:'IR-E-U-0205',seatType:'OBC-NCL (PwD)',genderPool:'Female-only (including Supernumerary)'});
        expect(dhanbad[0].openingRankRaw).toBe('187P');
        expect(dhanbad[0].openingRank).toBeUndefined();
        const wrong=structuredClone(supplemental);wrong.rows[0].reportedInstituteName='Other institute';
        expect(()=>validateJosaaSupplement(wrong)).toThrow(/identity/);
        const forged=structuredClone(supplemental);forged.rows[0].programmeSourceUrl='https://scee.iitmandi.ac.in/unverified';
        expect(()=>validateJosaaSupplement(forged)).toThrow(/identity/);
        const dup=structuredClone(supplemental);dup.rows[1]=dup.rows[0];
        expect(()=>validateJosaaSupplement(dup)).toThrow(/Duplicate/);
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

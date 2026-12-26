import { describe, expect, it } from 'vitest';
import {
    parseUgcDebFilters, searchUgcDebProgrammes, ugcDebPageHref, ugcDebLevelLabel,
    ugcDebModeLabel, ugcDebRegions, ugcDebSummary, validateUgcDebManifest, UGC_DEB_PAGE_SIZE, UGC_DEB_SOURCE,
} from '@/lib/official-ugc-deb-programmes';
import manifest from '../../../data/verified/ugc-deb-july-2026-programmes.json';

describe('reviewed UGC-DEB July 2026–27 source-only programme listings', () => {
    it('pins every reviewed field to the source snapshot and removes incomplete/test/duplicate entries', () => {
        const snapshot = validateUgcDebManifest(manifest);
        expect(snapshot.records).toHaveLength(2809);
        expect(snapshot.sourceRowsCycle).toBe(2862);
        expect(snapshot.excluded).toEqual({ incompleteIdentity: 30, placeholderIdentity: 1, outsideReviewedScope: 0, duplicateFacts: 22 });
        expect(snapshot.institutionNameStateCount).toBe(210);
        expect(snapshot.sourceProgrammeLabelCount).toBe(850);
        expect(snapshot.sourceUrl).toBe(UGC_DEB_SOURCE);
        expect(snapshot.records.every(row => row.institution && row.state && row.programme)).toBe(true);
        expect(snapshot.records.map(row => row.institution).join(' ')).not.toContain('TEST INFLIBNET');
        expect(snapshot.records.flatMap(row => row.sourceRows)).toHaveLength(2831);
        expect(new Set(snapshot.records.flatMap(row => row.sourceRows)).size).toBe(2831);
        expect(ugcDebSummary.references).toBe(2809);
    });
    it('fails closed on altered title, arbitrary source URL, fake institution, or added unverified fields', () => {
        const change = structuredClone(manifest);
        change.records[0].programme = 'Unsupported programme title';
        expect(() => validateUgcDebManifest(change)).toThrow(/pinned digest/);
        expect(() => validateUgcDebManifest({ ...manifest, sourceUrl: 'https://other.example/' })).toThrow();
        const another = structuredClone(manifest);
        another.records[1].institution = 'TEST DUMMY';
        expect(() => validateUgcDebManifest(another)).toThrow();
        const fields = structuredClone(manifest);
        Object.assign(fields.records[0], { annualFee: 10000, admissionOpen: true });
        expect(() => validateUgcDebManifest(fields)).toThrow();
    });
    it('keeps an unstated academic level unknown and preserves exact source mode', () => {
        const rows = searchUgcDebProgrammes(parseUgcDebFilters({ level: 'not-reported' }));
        expect(rows.total).toBeGreaterThan(0);
        expect(rows.rows.every(r => r.level === null)).toBe(true);
        expect(ugcDebLevelLabel(null)).toBe('Not stated in source');
        expect(ugcDebModeLabel('ODL (Recognised)')).toBe('Open and distance learning (ODL)');
    });
    it('supports bounded server pagination, including clamping oversized page and precise last result', () => {
        const first = searchUgcDebProgrammes(parseUgcDebFilters({}));
        expect(first.rows).toHaveLength(UGC_DEB_PAGE_SIZE);
        expect(first.first).toBe(1);
        expect(first.last).toBe(24);
        expect(first.pageCount).toBe(118);
        const last = searchUgcDebProgrammes(parseUgcDebFilters({ page: '99999' }));
        expect(last.page).toBe(118);
        expect(last.first).toBe(2809);
        expect(last.last).toBe(2809);
        expect(last.rows).toHaveLength(1);
    });
    it('combines name/progamme search, mode, state and level without invented joins', () => {
        const filters = parseUgcDebFilters({ q: 'Guru Ghasidas english', state: 'Chhattisgarh', mode: 'online', level: 'pg' });
        const result = searchUgcDebProgrammes(filters);
        expect(result.total).toBe(1);
        expect(result.rows[0]).toMatchObject({
            institution: 'Guru Ghasidas Vishwavidyalaya', programme: 'MASTER OF ARTS (ENGLISH LITERATURE)', sourceRows: [1],
            state: 'Chhattisgarh', level: 'PG', mode: 'Online(OL)',
        });
        expect(ugcDebPageHref(filters, 2)).toEqual('/official-online-distance-programmes?q=Guru+Ghasidas+english&state=Chhattisgarh&mode=online&level=pg&page=2');
    });
    it('does not conflate identical institution names in separate states', () => {
        const result = searchUgcDebProgrammes(parseUgcDebFilters({ q:'Amity University', state:'Rajasthan' }));
        expect(result.total).toBe(9);
        expect(result.rows.every(row => row.institution === 'Amity University' && row.state === 'Rajasthan')).toBe(true);
        expect(searchUgcDebProgrammes(parseUgcDebFilters({ q:'Amity University', state:'Uttar Pradesh' })).total).toBe(21);
    });
    it('validates single-value filter parameters and bounds malformed input', () => {
        expect(parseUgcDebFilters({state:'fake state',q:['a','b'],mode:'dual',level:'doctorate',page:'-2'}))
            .toEqual({state:'',q:'',mode:'',level:'',page:1});
        expect(parseUgcDebFilters({q:'a'.repeat(200)}).q).toHaveLength(160);
        expect(ugcDebRegions).toContain('Delhi');
        const empty = searchUgcDebProgrammes(parseUgcDebFilters({q:'no such claimed programme 00000',page:'34'}));
        expect(empty).toEqual({rows:[],total:0,page:1,pageCount:1,first:0,last:0});
    });
});

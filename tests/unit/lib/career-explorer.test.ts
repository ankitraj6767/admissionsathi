import { describe, expect, it } from 'vitest';
import { CAREER_ACTION_LINKS, CAREER_PATHWAYS, CAREER_SECTORS, CAREER_STAGES } from '@/config/career-explorer';
import { EMPTY_CAREER_FILTERS, filterCareers, shortlistedCareers, toggleCareerShortlist } from '@/lib/career-explorer';

describe('source-linked career explorer', () => {
    it('contains 13 unique practical pathways across all seven declared career areas', () => {
        expect(CAREER_PATHWAYS).toHaveLength(13);
        expect(new Set(CAREER_PATHWAYS.map((p) => p.id)).size).toBe(13);
        expect(new Set(CAREER_PATHWAYS.map((p) => p.sector))).toEqual(new Set(CAREER_SECTORS.map((s) => s.id)));
        for (const item of CAREER_PATHWAYS) {
            expect(item.stages.every((stage) => CAREER_STAGES.some((s) => s.id === stage))).toBe(true);
            expect(item.work.length).toBeGreaterThan(20);
            expect(item.experiment.length).toBeGreaterThan(20);
            expect(item.verify.length).toBeGreaterThan(20);
            expect(new URL(item.source.url).protocol).toBe('https:');
            expect(item.source.publisher).toBeTruthy();
            expect(item.source.context).toBeTruthy();
        }
        expect(CAREER_ACTION_LINKS.every((link) => new URL(link.url).protocol === 'https:')).toBe(true);
    });
    it('filters keyword punctuation, sector and stage as an exploration preference, without fuzzy ranking', () => {
        expect(filterCareers({ ...EMPTY_CAREER_FILTERS, query: 'B.Arch' }).map((item) => item.id)).toEqual(['architect']);
        expect(filterCareers({ ...EMPTY_CAREER_FILTERS, query: 'SOLAR electrical' }).map((item) => item.id)).toEqual(['solar-pv-installer']);
        expect(filterCareers({ ...EMPTY_CAREER_FILTERS, sector: 'healthcare' })).toHaveLength(3);
        expect(filterCareers({ ...EMPTY_CAREER_FILTERS, stage: 'school', sector: 'healthcare' }).map((item) => item.id)).toEqual(['nursing-professional', 'pharmacist']);
        expect(filterCareers({ ...EMPTY_CAREER_FILTERS, query: 'nonexistent role' })).toEqual([]);
    });
    it('retains explicit historical status rather than claiming a current qualification offer', () => {
        expect(CAREER_PATHWAYS.find((p) => p.id === 'precision-farming-technician')?.source.context).toContain('historical reference only');
        expect(CAREER_PATHWAYS.find((p) => p.id === 'graphic-designer')?.source.context).toContain('no validity date');
        expect(CAREER_PATHWAYS.find((p) => p.id === 'solar-pv-installer')?.source.context).toContain('29 May 2027');
    });
    it('caps, deduplicates and removes shortlist entries while refusing unknown IDs', () => {
        let list: string[] = [];
        for (const id of ['software-developer', 'architect', 'pharmacist', 'web-developer']) list = toggleCareerShortlist(list, id);
        expect(list).toEqual(['software-developer', 'architect', 'pharmacist']);
        expect(toggleCareerShortlist(list, 'architect')).toEqual(['software-developer', 'pharmacist']);
        expect(toggleCareerShortlist(list, 'unknown')).toEqual(list);
        expect(shortlistedCareers(['pharmacist', 'pharmacist', 'architect']).map((p) => p.id)).toEqual(['pharmacist', 'architect']);
    });
});

import { describe, expect, it } from 'vitest';
import {
    OFFICIAL_EXAM_RESOURCES, OFFICIAL_EXAM_RESOURCES_REVIEWED_ON,
    EXAM_RESOURCE_EXAMS, examResourceEdition, examResourceYearLabel, filterOfficialExamResources,
} from '@/config/official-exam-resources';

const issuerHosts = new Set([
    'jeemain.nta.nic.in', 'jeeadv.ac.in', 'gate2027.iitm.ac.in', 'neet.nta.nic.in',
    'cuet.nta.nic.in', 'nta.gov.in', 'consortiumofnlus.ac.in',
    'nationallawuniversitydelhi.in', 'xatonline.in', 'www.xatonline.in',
]);

describe('official exam preparation links', () => {
    it('contains unique dated official HTTPS resources, without reproduced exam content', () => {
        expect(OFFICIAL_EXAM_RESOURCES).toHaveLength(25);
        expect(new Set(OFFICIAL_EXAM_RESOURCES.map((x) => x.id)).size).toBe(25);
        expect(new Set(OFFICIAL_EXAM_RESOURCES.map((x) => x.url)).size).toBe(25);
        expect(new Set(OFFICIAL_EXAM_RESOURCES.map((x) => x.exam)).size).toBe(Object.keys(EXAM_RESOURCE_EXAMS).length);
        for (const row of OFFICIAL_EXAM_RESOURCES) {
            const url = new URL(row.url);
            expect(issuerHosts.has(url.hostname)).toBe(true);
            expect(url.protocol).toBe('https:');
            expect(url.username).toBe('');
            expect(url.password).toBe('');
            expect(url.port).toBe('');
            expect(url.search).toBe('');
            expect(row.checkedOn).toBe(OFFICIAL_EXAM_RESOURCES_REVIEWED_ON);
            expect(row.yearFrom).toBeLessThanOrEqual(row.yearTo);
            expect(row.yearTo).toBeLessThanOrEqual(2027);
            expect(row).not.toHaveProperty('questions');
            expect(row).not.toHaveProperty('answers');
            expect(row).not.toHaveProperty('downloadUrl');
        }
    });
    it('combines filters, trims and normalises punctuation/case and preserves archive-year matching', () => {
        expect(filterOfficialExamResources({ query: ' GATE   2027 Mock ', exam: 'gate', kind: 'mock', edition: '2027' }).map((x) => x.id)).toEqual(['gate-2027-mock']);
        expect(filterOfficialExamResources({ query: 'JEE-Advanced 2022', kind: 'papers' }).map((x) => x.id)).toEqual(['jee-advanced-archive']);
        expect(filterOfficialExamResources({ query: 'CUET (PG) 2027', kind: 'syllabus' }).map((x) => x.id)).toEqual(['cuet-pg-2027-syllabus']);
        expect(filterOfficialExamResources({ query: 'XAT 2021', edition: 'historical' }).map((x) => x.id)).toEqual(['xat-archive']);
        expect(filterOfficialExamResources({ query: 'NEET 2027' })).toEqual([]);
        expect(filterOfficialExamResources({ exam: 'cuet-ug', edition: '2027' })).toEqual([]);
    });
    it('labels pending publication without presenting a downloadable syllabus', () => {
        const result = filterOfficialExamResources({ exam: 'jee-advanced', kind: 'syllabus' });
        expect(result[0].availability).toBe('pending');
        expect(result[0].detail).toContain('no 2027 syllabus file is confirmed');
        expect(result[0].url).toMatch(/syllabus\.html$/);
        const archive = OFFICIAL_EXAM_RESOURCES.find((x) => x.id === 'gate-archive')!;
        expect(examResourceEdition(archive)).toBe('historical');
        expect(examResourceYearLabel(archive)).toBe('Historical 2007–2026');
        expect(examResourceYearLabel(result[0])).toBe('2027 cycle');
    });
    it('distinguishes sample interface, historical material and completed 2027 admission-cycle exam papers', () => {
        expect(filterOfficialExamResources({ kind: 'mock' }).map((x) => x.id)).toEqual(['gate-2027-mock', 'clat-2027-ug-mock2', 'clat-2027-pg-mock2']);
        expect(filterOfficialExamResources({ exam: 'ailet', kind: 'papers', edition: '2027' }).every((x) => x.scope.includes('Already-held December 2026 exam'))).toBe(true);
        expect(filterOfficialExamResources({ edition: 'historical' }).every((x) => x.yearTo < 2027)).toBe(true);
    });
});

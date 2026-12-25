import { describe, expect, it } from 'vitest';
import manifest from '../../../data/verified/programme-recognition-evidence-1.json';
import cohort1 from '../../../data/verified/nirf-2025-cohort.json';
import cohort2 from '../../../data/verified/nirf-2025-cohort-2.json';
import cohort3 from '../../../data/verified/nirf-2025-cohort-3.json';
import cohort4 from '../../../data/verified/nirf-2025-cohort-4.json';
import programmes1 from '../../../data/verified/programmes-1.json';
import programmes2 from '../../../data/verified/programmes-2.json';
import programmes3 from '../../../data/verified/programmes-3.json';
import { getProgrammeRecognitionEvidence, programmeRecognitionReviewedOn, recognitionEvidenceLabel, validateRecognitionDataset, type ProgrammeRecognitionRow } from '@/lib/programme-recognition-evidence';
const data = validateRecognitionDataset(manifest);
const catalogue = [...cohort1.institutions, ...cohort2.institutions, ...cohort3.institutions, ...cohort4.institutions];
const programmes = [...programmes1.institutions, ...programmes2.institutions, ...programmes3.institutions];
const college = (r: ProgrammeRecognitionRow) => ({
    _id: 'college1', name: r.institutionName, slug: 'exact-college', cityName: r.city, stateName: r.state,
    status: 'published', isDeleted: false, contact: { website: r.officialWebsite },
    dataSourceNote: 'Source (' + r.sourceId + '): ' + r.rankingSource + '. Identity reviewed.',
    approvals: ['Preserve admin field'],
});
const relation = (r: ProgrammeRecognitionRow) => ({
    college: 'college1', collegeName: r.institutionName, collegeSlug: 'exact-college', courseName: r.programmeName,
    status: 'active', provenance: { sourceId: r.sourceId, programmeSourceUrl: r.programmeSourceUrl, retrievedOn: r.programmeRetrievedOn },
});
describe('exact regulator evidence', () => {
    it('matches nine reviewed college identities and eleven exact programme source relationships', () => {
        expect(data.rows).toHaveLength(11);
        expect(new Set(data.rows.map(r => r.sourceId)).size).toBe(9);
        expect(programmeRecognitionReviewedOn).toBe('2026-12-26');
        for (const row of data.rows) {
            const cat = catalogue.find(i => i.sourceId === row.sourceId)!;
            const programInstitution = programmes.find(i => i.sourceId === row.sourceId)!;
            const p = programInstitution.programmes.find(x => x.programmeName === row.programmeName)!;
            expect([cat.name, cat.city, cat.state, cat.website, cat.rankingSource]).toEqual([row.institutionName, row.city, row.state, row.officialWebsite, row.rankingSource]);
            expect([p.programmeSourceUrl, p.retrievedOn]).toEqual([row.programmeSourceUrl, row.programmeRetrievedOn]);
            const c = college(row);
            expect(getProgrammeRecognitionEvidence(c, [relation(row)]).map(x => x.programmeName)).toEqual([row.programmeName]);
            expect(c.approvals).toEqual(['Preserve admin field']);
        }
    });
    it('requires exact active relationship, college id, title and source provenance; no general approval from category', () => {
        const row = data.rows[0]!, c = college(row), p = relation(row);
        expect(getProgrammeRecognitionEvidence(c, [{ ...p, courseName: 'BSc Degree in Nursing' }])).toEqual([]);
        expect(getProgrammeRecognitionEvidence(c, [{ ...p, college: 'foreign' }])).toEqual([]);
        expect(getProgrammeRecognitionEvidence(c, [{ ...p, status: 'inactive' }])).toEqual([]);
        expect(getProgrammeRecognitionEvidence(c, [{ ...p, provenance: { ...p.provenance, programmeSourceUrl: 'https://example.org/' } }])).toEqual([]);
        expect(getProgrammeRecognitionEvidence(c, [p, p])).toEqual([]);
        expect(getProgrammeRecognitionEvidence({ ...c, status: 'draft' }, [p])).toEqual([]);
        expect(getProgrammeRecognitionEvidence({ ...c, isDeleted: true }, [p])).toEqual([]);
        expect(getProgrammeRecognitionEvidence({ ...c, cityName: 'Ludhiana' }, [p])).toEqual([]);
        expect(getProgrammeRecognitionEvidence({ ...c, dataSourceNote: 'NIRF source only' }, [p])).toEqual([]);
        expect(getProgrammeRecognitionEvidence({ ...c, contact: { website: 'https://evil.example.org/' } }, [p])).toEqual([]);
    });
    it('keeps dated records separate from lookup-only and never supplies intake figures', () => {
        const dated = data.rows.filter(x => x.evidenceKind !== 'verification-only');
        expect(dated).toHaveLength(6);
        expect(dated.every(x => x.academicYear === '2026-27')).toBe(true);
        const lookups = data.rows.filter(x => x.evidenceKind === 'verification-only');
        expect(lookups).toHaveLength(5);
        expect(lookups.every(x => x.academicYear === undefined && x.sourceAsOf === undefined)).toBe(true);
        expect(lookups.every(x => recognitionEvidenceLabel(x) === 'Verify course and year directly')).toBe(true);
        expect(data.rows.every(x => !Object.hasOwn(x,'seats') && !Object.hasOwn(x,'approved'))).toBe(true);
        expect(data.rows.find(x => x.sourceId === 'IR-D-N-15')?.limitation).toContain('not evidence of nonrecognition');
        expect(data.rows.find(x => x.sourceId === 'IR-P-U-0391')?.summary).toContain('Mesra, Ranchi');
        const jamiaB = data.rows.find(x => x.sourceId === 'IR-P-U-0107' && x.evidenceKind === 'dated-extension')!;
        expect(jamiaB.regulatorReferences).toEqual(['PCI-624', 'PCI-630']);
        expect(jamiaB.limitation).toContain('SFS extension');
    });
    it('fails schema on forged regulator links, duplicate programmes, inferred approval dates and undeclared seat counts', () => {
        const orig = structuredClone(manifest);
        for (const mutate of [
            (v: typeof orig) => { v.rows[0]!.sourceUrl = 'https://nmc.org.in.example.org/fake'; },
            (v: typeof orig) => { v.rows[0]!.sourceUrl = 'https://nmc.org.in/other-source'; },
            (v: typeof orig) => { Object.assign(v.rows[0]!, { seats: 100 }); },
            (v: typeof orig) => { v.rows[1]!.academicYear = '2026-27'; },
            (v: typeof orig) => { v.rows[0]!.regulator = 'CoA'; },
            (v: typeof orig) => { v.rows[1] = structuredClone(v.rows[0]!); },
        ]) {
            const changed = structuredClone(orig); mutate(changed);
            expect(() => validateRecognitionDataset(changed)).toThrow();
        }
    });
});

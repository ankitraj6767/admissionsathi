import { describe, expect, it, vi } from 'vitest';
import snapshot from '../../../data/verified/underserved-ug-programme-references-1.json';
import { validateUnderservedProgrammeReferences, matchReviewedUnderservedProgrammeInstitution } from '@/lib/underserved-ug-programme-references';
import { programmeReferenceCandidate, resolveProgrammeReferences, type ProgrammeReferenceInstitution } from '@/lib/programme-reference-fallback';
const reviewed = validateUnderservedProgrammeReferences(snapshot);
function profile(r: ProgrammeReferenceInstitution) {
    return { _id: 'exact-id', name: r.institutionName, cityName: r.city, stateName: r.state,
        status: 'published', isDeleted: false, contact: { website: r.officialWebsite }, courses: [] as unknown[],
        dataSourceNote: 'NIRF ('+r.sourceId+'): '+r.rankingSource+'. Source reviewed.' };
}
describe('underserved undergraduate programme sources', () => {
    it('links all 15 references to seven exact official identities, only after known zero stored relations', async () => {
        expect(reviewed).toHaveLength(7);
        expect(reviewed.flatMap(i => i.programmes)).toHaveLength(15);
        for (const i of reviewed) {
            const c = profile(i);
            expect(matchReviewedUnderservedProgrammeInstitution(c)).toEqual(i);
            expect(await resolveProgrammeReferences(c, [], async () => false)).toEqual(i.programmes);
            expect(i.programmes.every(p => p.sourceScope && p.evidenceNote && p.level === 'Undergraduate')).toBe(true);
        }
    });
    it('suppresses any identity or provenance mismatch before any relation DB read', async () => {
        const r = reviewed[0]!, c = profile(r), read = vi.fn(async () => false);
        for (const invalid of [
            {...c,name:'Other'}, {...c,cityName:'Other'}, {...c,stateName:'Other'}, {...c,isDeleted:true},
            {...c,status:'draft'}, {...c,contact:{website:c.contact.website+'different'}},
            {...c,contact:{website:'https://evil.example.org'}},
            {...c,dataSourceNote:r.rankingSource}, {...c,dataSourceNote:c.dataSourceNote.replace(r.rankingSource,r.rankingSource+'?forged=1')},
        ]) expect(await resolveProgrammeReferences(invalid,[],read)).toEqual([]);
        expect(read).not.toHaveBeenCalled();
    });
    it('does not overwrite any stored editor relation or treat uncertainty as absence', async () => {
        const c = profile(reviewed[0]!);
        expect(programmeReferenceCandidate(c,[{}])).toBeNull();
        expect(programmeReferenceCandidate({...c,courses:['editor course']},[])).toBeNull();
        for (const result of [true,null]) expect(await resolveProgrammeReferences(c,[],async () => result)).toEqual([]);
        expect(await resolveProgrammeReferences(c,[],async () => {throw new Error('DB failure');})).toEqual([]);
    });
    it('rejects mutated identity, evidence, duration, duplicate, unexpected admissions or monetary claims', () => {
        for (const mutate of [
            (v: typeof snapshot) => {v.institutions[0]!.city='Wrong';},
            (v: typeof snapshot) => {v.institutions[0]!.programmes[0]!.durationLabel='1 year';},
            (v: typeof snapshot) => {v.institutions[0]!.programmes[0]!.sourceScope='Admission is open';},
            (v: typeof snapshot) => {v.institutions[0]!.programmes[0]!.programmeSourceUrl='https://evil.example.org';},
            (v: typeof snapshot) => {Object.assign(v.institutions[0]!.programmes[0]!,{fees:100});},
            (v: typeof snapshot) => {v.institutions[1]=structuredClone(v.institutions[0]!);},
        ]) { const v=structuredClone(snapshot); mutate(v); expect(() => validateUnderservedProgrammeReferences(v)).toThrow(); }
    });
    it('separates older degree frameworks and explicitly historical source scope', () => {
        const puc=reviewed.find(i=>i.sourceId==='IR-C-C-8308')!;
        expect(puc.programmes.every(p=>p.sourceScope?.includes('2022–23') && p.additionalSourceUrl)).toBe(true);
        expect(reviewed.find(i=>i.sourceId==='IR-C-C-43705')!.programmes.every(p=>p.sourceScope?.includes('2025–26'))).toBe(true);
        expect(reviewed.find(i=>i.sourceId==='IR-D-U-0368')!.programmes.every(p=>p.sourceScope?.includes('2026–27'))).toBe(true);
    });
});

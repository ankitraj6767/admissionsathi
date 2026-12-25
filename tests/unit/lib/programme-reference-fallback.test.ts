import { describe, expect, it, vi } from 'vitest';
import p1 from '../../../data/verified/programmes-1.json';
import p2 from '../../../data/verified/programmes-2.json';
import p3 from '../../../data/verified/programmes-3.json';
import { programmeReferenceCandidate, resolveProgrammeReferences, validateProgrammeReferences, type ProgrammeReferenceInstitution } from '@/lib/programme-reference-fallback';

const reviewed = validateProgrammeReferences([p1,p2,p3]);
function profile(row: ProgrammeReferenceInstitution) {
    return { _id: 'real-college-id', name: row.institutionName, cityName: row.city, stateName: row.state,
        status: 'published', isDeleted: false, contact: { website: row.officialWebsite }, courses: [],
        dataSourceNote: 'Source (' + row.sourceId + '): ' + row.rankingSource + '. Identity reviewed.' };
}
describe('official programme references, no stored relation fallback', () => {
    it('checks all 39 reviewed identities and shows all 97 source programme references only as reference fields', async () => {
        expect(reviewed).toHaveLength(39);
        expect(reviewed.flatMap(i => i.programmes)).toHaveLength(97);
        const hasStored = vi.fn(async () => false);
        for (const row of reviewed) {
            const result = await resolveProgrammeReferences(profile(row), [], hasStored);
            expect(result).toEqual(row.programmes);
            for (const item of result) {
                expect(Object.keys(item).sort()).toEqual(['admissionsUrl','durationLabel','level','programmeName','programmeSourceUrl','retrievedOn'].sort());
                expect(item.programmeSourceUrl).toMatch(/^https:/);
                expect(item.admissionsUrl).toMatch(/^https:/);
            }
        }
        expect(hasStored).toHaveBeenCalledTimes(39);
    });
    it('never supplants active or denormalised admin courses and blocks any stored relation or uncertain read', async () => {
        const row = reviewed[0]!, c = profile(row), read = vi.fn(async () => false);
        expect(await resolveProgrammeReferences(c, [{ status: 'active' }], read)).toEqual([]);
        expect(await resolveProgrammeReferences({ ...c, courses: ['existing'] }, [], read)).toEqual([]);
        expect(read).not.toHaveBeenCalled();
        for (const answer of [true, null]) {
            expect(await resolveProgrammeReferences(c, [], async () => answer)).toEqual([]);
        }
        expect(await resolveProgrammeReferences(c, [], async () => { throw new Error('db unavailable'); })).toEqual([]);
    });
    it('accepts only exact reviewed migration aliases, never similar official URLs or altered names/locations', async () => {
        const jamia = reviewed.find(i => i.sourceId === 'IR-P-U-0107')!;
        const niper = reviewed.find(i => i.sourceId === 'IR-P-U-0380')!;
        for (const [row, website] of [[jamia,'https://www.jamiahamdard.ac.in/'],[niper,'https://niper.gov.in/']] as const) {
            expect(programmeReferenceCandidate({ ...profile(row), contact: { website } }, [])?.sourceId).toBe(row.sourceId);
            expect(programmeReferenceCandidate({ ...profile(row), contact: { website: website + 'fake' } }, [])).toBeNull();
        }
        const row = reviewed[0]!, c = profile(row);
        const invalid = [
            { ...c, name: 'Wrong college' }, { ...c, cityName: 'Wrong city' }, { ...c, stateName: 'Wrong state' },
            { ...c, status: 'archived' }, { ...c, isDeleted: true },
            { ...c, dataSourceNote: row.rankingSource },
            { ...c, dataSourceNote: c.dataSourceNote.replace(row.rankingSource, row.rankingSource + '?fake=1') },
            { ...c, contact: { website: 'https://evil.example.org/' } },
        ];
        const check = vi.fn(async () => false);
        for (const x of invalid) expect(await resolveProgrammeReferences(x, [], check)).toEqual([]);
        expect(check).not.toHaveBeenCalled();
    });
    it('fails validation for forged sources, unsupported fields, duplicate identities, or substituted source identity', () => {
        for (const mutate of [
            (v: typeof p1) => { v.institutions[0]!.name = 'Fake College'; },
            (v: typeof p1) => { v.institutions[0]!.programmes[0]!.programmeSourceUrl = 'https://iitm.ac.in.example.org/fake'; },
            (v: typeof p1) => { Object.assign(v.institutions[0]!.programmes[0]!, { totalSeats: 100 }); },
            (v: typeof p1) => { v.institutions[1] = structuredClone(v.institutions[0]!); },
        ]) {
            const data = structuredClone(p1); mutate(data); expect(() => validateProgrammeReferences([data])).toThrow();
        }
    });
});

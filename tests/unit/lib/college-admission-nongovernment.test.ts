import { describe, expect, it } from 'vitest';
import { collegeAdmissionNotices } from '@/lib/college-admission-notices';
import { nongovernmentAdmissionNotices } from '@/lib/nongovernment-admission-notices';
import identities from '../../../data/verified/official-nongovernment-institution-identities-1.json';

function collegeFor(sourceId: string) {
    const row = identities.institutions.find(item => item.sourceId === sourceId)!;
    return {
        _id: 'college-fixture', name: row.name, cityName: row.city, stateName: row.state, ownership: row.ownership,
        status: 'published', isDeleted: false, contact: { website: row.website },
        dataSourceNote: `Official institution identity (${row.sourceId}): ${row.governmentSource}. Campus: ${row.locationSource}. Rank and other metrics not verified.`,
    };
}

describe('college profile private and deemed admission source notices', () => {
    it('associates all nineteen validated notices, regardless of active programme catalogue relations', () => {
        expect(nongovernmentAdmissionNotices).toHaveLength(19);
        for (const notice of nongovernmentAdmissionNotices) {
            const profile = collegeFor(notice.sourceId);
            const rows = collegeAdmissionNotices(profile);
            expect(rows).toEqual([expect.objectContaining({
                id: notice.id, title: notice.programme, cycle: notice.cycle, scope: notice.campusScope,
                sourceUrl: notice.sourceUrl, limitation: notice.limitation,
            })]);
            expect(rows[0]!.milestones).toHaveLength(notice.milestones.length);
            expect(collegeAdmissionNotices({ ...profile, courses: ['editor-managed'] })).toEqual(rows);
            expect(rows[0]).not.toHaveProperty('admissionOpen');
        }
    });
    it('fails closed for mismatched or modified ownership, campus, identity provenance and website', () => {
        const profile = collegeFor(nongovernmentAdmissionNotices[0]!.sourceId);
        for (const edited of [
            { ...profile, ownership: 'Government' }, { ...profile, ownership: undefined },
            { ...profile, name: profile.name + ' extension' }, { ...profile, cityName: 'Other campus' },
            { ...profile, stateName: 'Other state' }, { ...profile, dataSourceNote: profile.dataSourceNote + ' edited' },
            { ...profile, contact: { website: 'https://example.org/' } },
            { ...profile, contact: { website: profile.contact.website + '?ref=wrong' } },
            { ...profile, status: 'draft' }, { ...profile, isDeleted: true }, { ...profile, isDeleted: undefined },
        ]) expect(collegeAdmissionNotices(edited)).toEqual([]);
    });
    it('preserves tentative, historical and absent dates without inferring live availability', () => {
        const ashoka = collegeAdmissionNotices(collegeFor('issuer-private-ashoka-university'))[0]!;
        expect(ashoka.milestones[0]!.certainty).toMatch(/Historical/);
        expect(ashoka.milestones.at(-1)!.certainty).toMatch(/Tentative/);
        const undated = nongovernmentAdmissionNotices.find(row => row.milestones.length === 0)!;
        expect(collegeAdmissionNotices(collegeFor(undated.sourceId))[0]!.milestones).toEqual([]);
    });
});

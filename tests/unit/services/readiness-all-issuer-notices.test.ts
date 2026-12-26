import { describe, expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
vi.mock('@/db/repositories/application-readiness.repository', () => ({ readSavedReadinessPage: vi.fn() }));
import { presentReadinessCollege } from '@/services/application-readiness.service';
import type { ReadinessLiveCollege, ReadinessSavedCollege } from '@/db/repositories/application-readiness.repository';
import { matchedCollegeAdmissionNoticeSources, collegeAdmissionNotices } from '@/lib/college-admission-notices';
import { nongovernmentAdmissionNotices } from '@/lib/nongovernment-admission-notices';
import { rankNeutralAdmissionNotices } from '@/lib/rank-neutral-admission-notices';
import identities from '../../../data/verified/official-nongovernment-institution-identities-1.json';
import regional1 from '../../../data/verified/official-institution-identities-1.json';
import regional2 from '../../../data/verified/official-institution-identities-2.json';
import regional4 from '../../../data/verified/official-institution-identities-4.json';
import regional5 from '../../../data/verified/official-institution-identities-5.json';
import regional3 from '../../../data/verified/official-institution-identities-3.json';
import { DEMO_COLLEGE_SLUGS } from '@/config/demo-catalog';
import { DEMO_DATA_NOTICE } from '@/config/constants';

const entityId = new Types.ObjectId();
const saved: ReadinessSavedCollege = { _id: new Types.ObjectId(), entityId, entityName: 'Private previous label', note: 'My private next step' };
const allIdentities = [...identities.institutions, ...regional1.institutions, ...regional2.institutions,...regional3.institutions,...regional4.institutions,...regional5.institutions];
const collegeFor = (sourceId: string): ReadinessLiveCollege => {
    const row = allIdentities.find(value => value.sourceId === sourceId)!;
    return {
        _id: entityId, name: row.name, slug: sourceId, cityName: row.city, stateName: row.state,
        ownership: row.ownership, status: 'published', isDeleted: false, contact: { website: row.website },
        dataSourceNote: `Official institution identity (${row.sourceId}): ${row.governmentSource}. Campus: ${row.locationSource}. Rank and other metrics not verified.`,
        currentProgrammes: [{ _id: new Types.ObjectId(), courseName: 'Own active programme' }],
    };
};

describe('saved readiness exact issuer notice coverage', () => {
    it('matches all 19 private/deemed issuer identities and preserves independent active programme entries', () => {
        expect(nongovernmentAdmissionNotices).toHaveLength(19);
        for (const notice of nongovernmentAdmissionNotices) {
            const college = collegeFor(notice.sourceId);
            const row = presentReadinessCollege(saved, college, '2026-12-27');
            expect(row.available).toBe(true);
            if (!row.available) throw Error('Expected published owner-saved college');
            expect(row.note).toBe(saved.note);
            expect(row.programmes).toHaveLength(1);
            expect(row.programmes[0]?.name).toBe('Own active programme');
            expect(row.notices).toEqual([expect.objectContaining({
                id: notice.id, kind: notice.campusScope, programmes: [notice.programme], cycle: notice.cycle,
                sourceUrl: notice.sourceUrl, limitation: notice.limitation, reviewedOn: '2026-12-26',
            })]);
            expect(row.notices[0]!.milestones).toHaveLength(notice.milestones.length);
            expect(row.calendarChoices).toHaveLength(notice.milestones.length);
            expect(JSON.stringify(row.calendarChoices)).not.toContain('My private next step');
            expect(JSON.stringify(row.calendarChoices)).not.toContain(String(saved._id));
            expect(JSON.stringify(row.calendarChoices)).not.toContain(String(entityId));
            expect(row).not.toHaveProperty('admissionOpen');
            expect(matchedCollegeAdmissionNoticeSources(college)[0]).toMatchObject({ family: 'nongovernment' });
            expect(collegeAdmissionNotices(college)[0]).toMatchObject({ id: notice.id, sourceUrl: notice.sourceUrl });
        }
    });

    it('matches all 57 regional notice identities without a programme catalogue reference dependency', () => {
        expect(rankNeutralAdmissionNotices).toHaveLength(57);
        for (const notice of rankNeutralAdmissionNotices) {
            const college = { ...collegeFor(notice.sourceId), currentProgrammes: [] };
            expect(presentReadinessCollege(saved, college, '2026-12-27')).toMatchObject({
                available: true, programmes: [], notices: [{ id: notice.id, kind: notice.campusScope, programmes: [notice.programme] }],
            });
            expect(matchedCollegeAdmissionNoticeSources(college)[0]).toMatchObject({ family: 'regional' });
            expect(matchedCollegeAdmissionNoticeSources({ ...college, ownership: 'Private' })).toEqual([]);
        }
    });

    it('rejects mismatched ownership, campus, proven source/host and unsafe publication while preserving the private note', () => {
        const college = collegeFor(nongovernmentAdmissionNotices[0]!.sourceId);
        for (const candidate of [
            { ...college, ownership: 'Government' }, { ...college, ownership: undefined }, { ...college, cityName: 'Other campus' },
            { ...college, stateName: 'Unrelated state' }, { ...college, name: college.name + ' extension' },
            { ...college, dataSourceNote: college.dataSourceNote + ' changed' },
            { ...college, contact: { website: 'https://example.test/' } },
            { ...college, contact: { website: college.contact!.website + '?secret=wrong' } },
            { ...college, isDeleted: undefined },
        ]) {
            expect(presentReadinessCollege(saved, candidate, '2026-12-27')).toMatchObject({ available: true, note: saved.note, notices: [], calendarChoices: [] });
        }
        for (const candidate of [
            { ...college, status: 'draft' }, { ...college, isDeleted: true }, { ...college, _id: new Types.ObjectId() },
            { ...college, slug: DEMO_COLLEGE_SLUGS[0]!, dataSourceNote: DEMO_DATA_NOTICE },
        ]) {
            const row = presentReadinessCollege(saved, candidate, '2026-12-27');
            expect(row).toMatchObject({ available: false, label: saved.entityName, note: saved.note });
            expect(row).not.toHaveProperty('slug');
            expect(row).not.toHaveProperty('notices');
            expect(row).not.toHaveProperty('calendarChoices');
        }
    });

    it('shows date-less and month-only source timing without inferring an application window', () => {
        const noDate = nongovernmentAdmissionNotices.find(notice => notice.milestones.length === 0)!;
        expect(presentReadinessCollege(saved, collegeFor(noDate.sourceId), '2026-12-27')).toMatchObject({ available: true, notices: [{ milestones: [] }], calendarChoices: [] });
        const monthNotice = rankNeutralAdmissionNotices.find(notice => notice.milestones.some(m => m.timing.precision === 'month'))!;
        const record = presentReadinessCollege(saved, collegeFor(monthNotice.sourceId), '2026-12-27');
        expect(record).toMatchObject({ available: true, notices: [{ milestones: expect.arrayContaining([expect.objectContaining({ period: 'undated', certainty: 'tentative' })]) }] });
    });
});

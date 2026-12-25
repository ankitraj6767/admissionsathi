import { describe, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { College, CollegeCourse } from '@/db/models/college.model';
import { Course, CourseCategory } from '@/db/models/course.model';
import { PROGRAMME_MANIFESTS, programmeManifestKey, feeManifestKey } from '@/lib/admin/programme-manifest-coverage';
import { REVIEWED_COHORTS, expectedImportId } from '@/lib/admin/import-review';
import { resolveProgrammeFeeSchedules } from '@/lib/programme-fee-fallback';
import { slugify } from '@/lib/utils';
import { getProgrammeManifestCoverage } from '@/services/admin/programme-manifest-coverage.service';

const actor = { roles: ['super_admin'], permissions: ['college.read', 'college.update', 'course.read'] };
describe('programme and fee Mongo projection semantics', () => {
    it('distinguishes missing field fallback, stored exact schedule and explicit empty suppression', async () => {
        const source = PROGRAMME_MANIFESTS!.programmes.find(p => p.cohort === '1' && PROGRAMME_MANIFESTS!.fees.some(f => f.sourceId === p.sourceId && f.programmeName === p.programme.programmeName))!;
        const fee = PROGRAMME_MANIFESTS!.fees.find(f => f.sourceId === source.sourceId && f.programmeName === source.programme.programmeName)!;
        const institution = REVIEWED_COHORTS.flatMap(cohort => cohort.institutions).find(row => row.sourceId === source.sourceId)!;
        const collegeId = new Types.ObjectId(expectedImportId('college:' + source.sourceId)), courseId = new Types.ObjectId(), categoryId = new Types.ObjectId(), relationId = new Types.ObjectId();
        const college = { _id: collegeId, name: source.institutionName, slug: slugify(source.institutionName + ' ' + source.city), cityName: source.city, stateName: source.state, status: 'published', isDeleted: false,
            dataSourceNote: '(' + source.sourceId + '): ' + institution.rankingSource + '.', contact: { website: source.officialWebsite, phone: 'fixture-private-phone' }, courses: [courseId] };
        const relation = { _id: relationId, college: collegeId, course: courseId, collegeName: college.name, collegeSlug: college.slug, courseName: source.programme.programmeName, level: source.mapping!.level,
            status: 'active', durationMonths: source.programme.durationMonths, durationLabel: source.programme.durationLabel, ...(source.programme.studyMode ? { studyMode: 'Full Time' } : {}),
            provenance: { sourceId: source.sourceId, programmeSourceUrl: source.programme.programmeSourceUrl, admissionsUrl: source.programme.admissionsUrl, retrievedOn: source.programme.retrievedOn } };
        await College.collection.insertOne(college);
        await CourseCategory.collection.insertOne({ _id: categoryId, slug: source.mapping!.category, name: 'Fixture category', status: 'active' });
        await Course.collection.insertOne({ _id: courseId, slug: source.mapping!.slug, name: source.mapping!.name, category: categoryId, categoryName: 'Fixture category', status: 'published', isDeleted: false, level: source.mapping!.level, durationMonths: source.programme.durationMonths, studyModes: source.programme.studyMode ? ['Full Time'] : [] });
        await CollegeCourse.collection.insertOne(relation);
        const compare = async () => {
            const report = await getProgrammeManifestCoverage(actor);
            expect(report?.programmes.find(row => programmeManifestKey(row.source) === programmeManifestKey(source))?.state).toBe('stored_exact');
            expect(JSON.stringify(report)).not.toContain('fixture-private');
            return report?.fees.find(row => feeManifestKey(row.source) === feeManifestKey(fee))?.state;
        };
        expect(await compare()).toBe('source_only');
        const schedules = resolveProgrammeFeeSchedules(college, relation).schedules;
        await CollegeCourse.collection.updateOne({ _id: relationId }, { $set: { feeEvidence: schedules } });
        expect(await compare()).toBe('stored_exact');
        await CollegeCourse.collection.updateOne({ _id: relationId }, { $set: { feeEvidence: [] } });
        expect(await compare()).toBe('protected');
    });
});

import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import '@/db/models';
import { College, CollegeCourse } from '@/db/models/college.model';
import { Course } from '@/db/models/course.model';
import { loadPlannerCatalogue } from '@/services/planner-catalogue.service';

/** Runs only with the existing ephemeral MongoMemoryServer integration setup. */
describe('planner catalogue import: real public associations', () => {
    it('only returns programmes linked to a source-recorded active relation and published course', async () => {
        const college = new Types.ObjectId();
        const draftCollege = new Types.ObjectId();
        const demoCollege = new Types.ObjectId();
        const published = new Types.ObjectId();
        const draft = new Types.ObjectId();
        const deleted = new Types.ObjectId();
        const unverified = new Types.ObjectId();
        const inactive = new Types.ObjectId();
        await College.collection.insertMany([
            { _id: college, name: 'Public fixture college', slug: 'public-fixture', cityName: 'Pune', stateName: 'Maharashtra', status: 'published', isDeleted: false },
            { _id: draftCollege, name: 'Draft fixture college', slug: 'draft-fixture', status: 'draft', isDeleted: false },
            { _id: demoCollege, name: 'Sample fixture college', slug: 'sample-fixture', status: 'published', isDeleted: false, dataSourceNote: 'Demonstration data' },
        ]);
        await Course.collection.insertMany([
            { _id: published, slug: 'published-course', name: 'Published course', status: 'published', isDeleted: false },
            { _id: draft, slug: 'draft-course', name: 'Draft course', status: 'draft', isDeleted: false },
            { _id: deleted, slug: 'deleted-course', name: 'Deleted course', status: 'published', isDeleted: true },
            { _id: unverified, slug: 'unverified-course', name: 'Unverified course', status: 'published', isDeleted: false },
            { _id: inactive, slug: 'inactive-course', name: 'Inactive course', status: 'published', isDeleted: false },
        ]);
        const provenance = { sourceId: 'fixture-review-1', programmeSourceUrl: 'https://institution.test/programmes', admissionsUrl: 'https://institution.test/admissions', retrievedOn: '2026-12-25' };
        await CollegeCourse.collection.insertMany([
            { college, course: published, courseName: 'Source-linked B.Tech', status: 'active', provenance },
            { college, course: unverified, courseName: 'Unverified programme', status: 'active' },
            { college, course: inactive, courseName: 'Inactive programme', status: 'inactive', provenance },
            { college, course: draft, courseName: 'Draft programme', status: 'active', provenance },
            { college, course: deleted, courseName: 'Deleted programme', status: 'active', provenance },
            { college: draftCollege, course: published, courseName: 'Unpublished college programme', status: 'active', provenance },
        ]);
        expect(await loadPlannerCatalogue(['draft-fixture', 'public-fixture', 'sample-fixture', 'missing-fixture'])).toEqual({
            colleges: [{ slug: 'public-fixture', name: 'Public fixture college', location: 'Pune, Maharashtra', programmes: ['Source-linked B.Tech'] }],
            missingCount: 3,
        });
    });
});

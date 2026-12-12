import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { Course } from '@/db/models/course.model';
import { getPublishedCourseSummary } from '@/db/repositories/course.repository';

describe('getPublishedCourseSummary', () => {
    it('returns only public listing fields and omits rich content and references', async () => {
        const summary = {
            _id: new Types.ObjectId(),
            name: 'Bachelor of Engineering',
            shortName: 'BE',
            slug: 'be',
            categoryName: 'Engineering',
            collegeCount: 14,
        };
        await Course.collection.insertOne({
            ...summary,
            status: 'published',
            category: new Types.ObjectId(),
            entranceExams: [new Types.ObjectId()],
            syllabusHtml: '<p>Detailed syllabus</p>',
        });
        expect(await getPublishedCourseSummary('be')).toEqual(summary);
    });

    it('does not expose drafts through listing pages', async () => {
        await Course.collection.insertOne({ slug: 'draft-course', status: 'draft' });
        expect(await getPublishedCourseSummary('draft-course')).toBeNull();
    });
});

import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { Course } from '@/db/models/course.model';
import { Exam } from '@/db/models/exam.model';
import { getCourseSectionBySlug, getPublishedCourseSummary } from '@/db/repositories/course.repository';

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
        expect(await getCourseSectionBySlug('draft-course', 'fees')).toBeNull();
    });
});

it('projects only the selected course section and populates exams for admission', async () => {
    const exam = await Exam.collection.insertOne({ name: 'Entrance Test', slug: 'entrance-test', status: 'published', isDeleted: false });
    const common = { _id: new Types.ObjectId(), name: 'Engineering', slug: 'engineering', categoryName: 'Technology' };
    await Course.collection.insertOne({
        ...common, status: 'published', isDeleted: false, level: 'Undergraduate', durationMonths: 48, entranceExams: [exam.insertedId], eligibility: 'Class XII',
        syllabusHtml: '<p>Modules</p>', careerHtml: '<p>Career</p>', durationLabel: '4 years',
    });
    expect(await getCourseSectionBySlug(common.slug, 'career')).toEqual({ ...common, careerHtml: '<p>Career</p>' });
    expect(await getCourseSectionBySlug(common.slug, 'syllabus')).toEqual({ ...common, syllabusHtml: '<p>Modules</p>' });
    expect(await getCourseSectionBySlug(common.slug, 'fees')).toEqual({ ...common, durationLabel: '4 years' });
    expect(await getCourseSectionBySlug(common.slug, 'specializations')).toEqual(common);
    expect(await getCourseSectionBySlug(common.slug, 'admission')).toEqual({
        ...common, eligibility: 'Class XII', level: 'Undergraduate', durationMonths: 48, status: 'published', isDeleted: false,
        entranceExams: [{ _id: exam.insertedId, name: 'Entrance Test', slug: 'entrance-test' }],
    });
});

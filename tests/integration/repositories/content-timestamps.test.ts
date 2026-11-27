import { Types, type Model } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { College } from '@/db/models/college.model';
import { Course } from '@/db/models/course.model';
import { Exam } from '@/db/models/exam.model';
import { Article } from '@/db/models/content.model';
import { incrementCollegeViewCount, listCollegeSitemapSlugs } from '@/db/repositories/college.repository';
import { incrementCourseViewCount, listCourseSitemapSlugs } from '@/db/repositories/course.repository';
import { incrementExamViewCount, listExamSitemapSlugs } from '@/db/repositories/exam.repository';
import { incrementArticleViewCount, listArticleSitemapSlugs } from '@/db/repositories/content.repository';

const originalDate = new Date('2026-01-01T00:00:00Z');

describe('sitemap modification times', () => {
    const entities = [
        ['college', College, incrementCollegeViewCount, listCollegeSitemapSlugs],
        ['course', Course, incrementCourseViewCount, listCourseSitemapSlugs],
        ['exam', Exam, incrementExamViewCount, listExamSitemapSlugs],
        ['article', Article, incrementArticleViewCount, listArticleSitemapSlugs],
    ] as const;

    it.each(entities)('counts a %s view without touching its sitemap date, but retains real edit dates',
        async (type, rawModel, increment, listSlugs) => {
            const model = rawModel as unknown as Model<{
                slug: string; status: string; viewCount: number; updatedAt: Date;
            }>;
            const id = new Types.ObjectId();
            const slug = `budget-${type}`;
            // Only the fields involved in the counter and sitemap are relevant.
            await model.collection.insertOne({
                _id: id, slug, status: 'published', viewCount: 5, updatedAt: originalDate,
            });
            expect(await listSlugs(10)).toEqual(expect.arrayContaining([expect.objectContaining({ slug, updatedAt: originalDate })]));
            await increment(String(id));
            expect(await model.findById(id).lean()).toMatchObject({ viewCount: 6, updatedAt: originalDate });
            expect(await listSlugs(10)).toEqual(expect.arrayContaining([expect.objectContaining({ slug, updatedAt: originalDate })]));
            const renamed = slug + '-edited';
            await model.updateOne({ _id: id }, { $set: { slug: renamed } });
            const edited = await model.findById(id).lean();
            expect(edited?.updatedAt.getTime()).toBeGreaterThan(originalDate.getTime());
            expect(await listSlugs(10)).toEqual(expect.arrayContaining([expect.objectContaining({ slug: renamed, updatedAt: edited?.updatedAt })]));
        });
});

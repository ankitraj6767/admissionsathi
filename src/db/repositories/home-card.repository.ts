import 'server-only';
import { EXCLUDE_DEMO_COUNSELLORS } from '@/config/demo-counsellors';
import type { FilterQuery } from 'mongoose';
import { CourseCategory, type CourseCategoryDoc } from '@/db/models/course.model';
import { Counsellor, type CounsellorDoc } from '@/db/models/counselling.model';
import { Predictor, type PredictorDoc } from '@/db/models/predictor.model';
import { FAQ, type FaqDoc } from '@/db/models/content.model';
import { Scholarship, type ScholarshipDoc } from '@/db/models/finance.model';
import { Exam, ExamDate, type ExamDateDoc } from '@/db/models/exam.model';
import { homeExamDayStart } from '@/config/home-upcoming-dates';
import { homeScholarshipEligibilityFilter } from '@/config/home-scholarships';
import { aggregateLean, findLean } from './base.repository';

/** Public directory/home tiles. Never load editorial SEO, descriptions or audit metadata. */
export const HOME_CATEGORY_FIELDS = {
    name: 1, slug: 1, subtitle: 1, icon: 1, themeColor: 1, collegeCount: 1, courseCount: 1,
} as const;
export function listHomeCategoryCards(options: { featuredOnly?: boolean; slugs?: string[]; limit: number }): Promise<CourseCategoryDoc[]> {
    const filter: FilterQuery<CourseCategoryDoc> = { status: 'active' };
    if (options.featuredOnly) filter.isFeatured = true;
    if (options.slugs?.length) filter.slug = { $in: options.slugs };
    return findLean(CourseCategory, filter, { sort: { displayOrder: 1 }, limit: options.limit, projection: HOME_CATEGORY_FIELDS });
}

/** Excludes counsellor email, phone, assignment, lead, calendar and meeting details from data cache. */
export const HOME_COUNSELLOR_FIELDS = {
    _id: 0, name: 1, slug: 1, designation: 1, experienceYears: 1, specializations: 1,
    status: 1, isDeleted: 1, isAcceptingLeads: 1, sessionModes: 1, freeSessionMinutes: 1,
    'photo.url': 1, 'photo.alt': 1, 'rating.average': 1, 'rating.count': 1,
} as const;
export function listSelectedHomeCounsellors(slugs: string[]): Promise<CounsellorDoc[]> {
    return findLean(Counsellor, { status: 'active', isDeleted: { $ne: true }, slug: { $in: slugs }, ...EXCLUDE_DEMO_COUNSELLORS },
        { sort: {}, limit: slugs.length, projection: HOME_COUNSELLOR_FIELDS });
}

export function listHomeCounsellorCards(limit: number): Promise<CounsellorDoc[]> {
    // Match the former two-step read: featured true first, then display order/rating
    // for the rest (including legacy rows with an unset featured flag).
    // Mongoose's soft-delete plugin guards find, not aggregate; keep the guard explicit.
    return aggregateLean<CounsellorDoc>(Counsellor, [
        { $match: { status: 'active', isDeleted: { $ne: true }, ...EXCLUDE_DEMO_COUNSELLORS } },
        { $addFields: { homeFeatured: { $cond: [{ $eq: ['$isFeatured', true] }, 1, 0] } } },
        { $sort: { homeFeatured: -1, displayOrder: 1, 'rating.average': -1 } },
        { $limit: limit },
        { $project: HOME_COUNSELLOR_FIELDS },
    ]);
}

export function listHomePredictorCards(options: { homepageOnly: boolean; slugs?: string[]; limit: number }): Promise<PredictorDoc[]> {
    const filter: FilterQuery<PredictorDoc> = { status: 'published' };
    if (options.homepageOnly) filter.showOnHomepage = true;
    if (options.slugs?.length) filter.slug = { $in: options.slugs };
    return findLean(Predictor, filter, {
        sort: { displayOrder: 1 }, limit: options.limit,
        projection: { name: 1, slug: 1, examShortName: 1, icon: 1, themeColor: 1, ctaLabel: 1 },
    });
}

export function listHomeFaqCards(scope: string, limit: number): Promise<FaqDoc[]> {
    return findLean(FAQ, { scope, status: 'active' }, {
        sort: { displayOrder: 1 }, limit, projection: { question: 1, answerHtml: 1 },
    });
}

// The legacy/verified identity check also consumes application, details and
// eligibility fields; retaining them prevents a projection from incorrectly
// making an old or edited record appear to be a verified cleaned scheme.
export const HOME_SCHOLARSHIP_FIELDS = {
    name: 1, slug: 1, provider: 1, providerType: 1, benefitType: 1,
    amountMin: 1, amountMax: 1, amountNote: 1, applicationStart: 1, applicationDeadline: 1,
    applicationUrl: 1, detailsHtml: 1, description: 1, eligibilityHtml: 1,
    sourceUrl: 1, sourceRetrievedAt: 1, sourceNote: 1,
} as const;
export function listSelectedHomeScholarships(slugs: string[]): Promise<ScholarshipDoc[]> {
    return findLean(Scholarship, { slug: { $in: slugs }, status: 'published' }, {
        sort: {}, limit: slugs.length, projection: HOME_SCHOLARSHIP_FIELDS,
    });
}
export function listHomeScholarshipCards(limit: number, now: Date): Promise<ScholarshipDoc[]> {
    return findLean(Scholarship, { status: 'published', isFeatured: true, ...homeScholarshipEligibilityFilter(now) }, {
        sort: { applicationDeadline: 1 }, limit, projection: HOME_SCHOLARSHIP_FIELDS,
    });
}

export function listHomeDateCards(limit: number): Promise<ExamDateDoc[]> {
    // Active date rows do not independently publish their parent. Filter the
    // indexed event window, then resolve the exact published parent before
    // limiting; never let an orphan or draft crowd out eligible later rows.
    if (!Number.isFinite(limit) || limit < 1) return Promise.resolve([]);
    const bounded = Math.min(500, Math.floor(limit));
    return aggregateLean<ExamDateDoc>(ExamDate, [
        { $match: {
            status: 'active', isDeleted: { $ne: true }, startDate: { $gte: homeExamDayStart(new Date()) },
            examYear: { $gte: 2000, $lte: 2100 },
            $expr: { $and: [
                { $eq: ['$status', 'active'] },
                { $eq: [{ $type: '$startDate' }, 'date'] },
                { $eq: [{ $type: '$exam' }, 'objectId'] },
                { $eq: [{ $type: '$examShortName' }, 'string'] },
                { $ne: ['$examShortName', ''] },
                { $cond: [{ $isNumber: '$examYear' }, { $eq: ['$examYear', { $trunc: '$examYear' }] }, false] },
            ] },
        } },
        { $sort: { startDate: 1 } },
        { $lookup: {
            from: Exam.collection.name, localField: 'exam', foreignField: '_id',
            let: { eventExamName: '$examShortName', eventExamYear: '$examYear' },
            pipeline: [
                { $match: {
                    status: 'published', isDeleted: { $ne: true },
                    $expr: { $and: [
                        { $eq: ['$status', 'published'] },
                        { $eq: ['$shortName', '$$eventExamName'] },
                        { $eq: ['$examYear', '$$eventExamYear'] },
                    ] },
                } },
                { $project: { _id: 1 } },
            ],
            as: 'publicParent',
        } },
        { $match: { 'publicParent.0': { $exists: true } } },
        { $limit: bounded },
        { $project: {
            examShortName: 1, examYear: 1, event: 1, description: 1, startDate: 1, endDate: 1,
            isTentative: 1, isKeyDate: 1, sessionLabel: 1, sourceUrl: 1, sourceRetrievedAt: 1,
        } },
    ]);
}

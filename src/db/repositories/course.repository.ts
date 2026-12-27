import 'server-only';
import type { FilterQuery } from 'mongoose';
import {
    Course,
    CourseCategory,
    Specialization,
    type CourseCategoryDoc,
    type CourseDoc,
    type SpecializationDoc,
} from '@/db/models/course.model';
import { Exam } from '@/db/models/exam.model';
import { connectToDatabase } from '@/db/connect';
import { catalogQuery, rankCatalogCandidates } from '@/lib/catalog-search';
import {
    countDocs,
    findLean,
    findOneLean,
    listSlugRows,
    paginate,
    type SlugRow,
} from './base.repository';
import type { Paginated } from '@/types/common';

const PUBLISHED = { status: 'published' as const };

/** Published, indexable and not soft-deleted — what the sitemap may advertise. */
const SITEMAP_FILTER = {
    status: 'published',
    isDeleted: { $ne: true },
    'seo.noIndex': { $ne: true },
} as const;

/** Same rule for collections that use the `active` status enum. */
const ACTIVE_SITEMAP_FILTER = {
    status: 'active',
    isDeleted: { $ne: true },
    'seo.noIndex': { $ne: true },
} as const;

export const COURSE_CARD_PROJECTION = {
    name: 1,
    slug: 1,
    shortName: 1,
    categoryName: 1,
    category: 1,
    level: 1,
    durationLabel: 1,
    studyModes: 1,
    averageFee: 1,
    averageSalary: 1,
    collegeCount: 1,
    icon: 1,
    themeColor: 1,
    heroImage: 1,
    isFeatured: 1,
    overview: 1,
} as const;

/* ------------------------------- categories ------------------------------ */

export async function listCourseCategories(options?: {
    featuredOnly?: boolean;
    limit?: number;
    slugs?: string[];
}): Promise<CourseCategoryDoc[]> {
    const filter: FilterQuery<CourseCategoryDoc> = { status: 'active' };
    if (options?.featuredOnly) filter.isFeatured = true;
    if (options?.slugs?.length) filter.slug = { $in: options.slugs };

    return findLean<CourseCategoryDoc>(CourseCategory, filter, {
        sort: { displayOrder: 1 },
        limit: options?.limit ?? 20,
    });
}

export async function getCourseCategoryBySlug(slug: string): Promise<CourseCategoryDoc | null> {
    return findOneLean<CourseCategoryDoc>(CourseCategory, { slug, status: 'active' });
}

/* -------------------------------- courses -------------------------------- */

export interface CourseListFilters {
    q?: string;
    unresolvedFilters?: string[];
    categorySlug?: string;
    categoryId?: string;
    level?: string;
    studyMode?: string;
    durationMax?: number;
    examSlug?: string;
    examId?: string;
    specialization?: string;
    feeMax?: number;
    featured?: boolean;
    page?: number;
    pageSize?: number;
    sort?: string;
}

const COURSE_SORTS: Record<string, Record<string, 1 | -1>> = {
    popular: { viewCount: -1, collegeCount: -1 },
    colleges: { collegeCount: -1 },
    'fee-low': { 'averageFee.min': 1 },
    'fee-high': { 'averageFee.min': -1 },
    'name-asc': { name: 1 },
    newest: { publishedAt: -1 },
    default: { displayOrder: 1, isFeatured: -1, collegeCount: -1 },
};

export async function listPopularCourseOptions(): Promise<{ label: string; value: string }[]> {
    const rows = await findLean<CourseDoc>(Course, PUBLISHED, {
        sort: COURSE_SORTS.popular,
        limit: 40,
        projection: { _id: 0, name: 1, slug: 1 },
    });
    return rows.map((course) => ({ label: course.name, value: course.slug }));
}

export async function listCourses(filters: CourseListFilters): Promise<Paginated<CourseDoc>> {
    const empty = () => ({ items: [], page: filters.page ?? 1, pageSize: filters.pageSize ?? 12, total: 0, totalPages: 1, hasNext: false, hasPrev: false });
    if (filters.unresolvedFilters?.length) return empty();
    const filter: FilterQuery<CourseDoc> = { ...PUBLISHED, isDeleted: { $ne: true } };

    if (filters.q) {
        Object.assign(filter, catalogQuery([filters.q], 'course'));
    }
    if (filters.categoryId) filter.category = filters.categoryId;
    if (filters.categorySlug && !filters.categoryId) {
        const category = await getCourseCategoryBySlug(filters.categorySlug);
        if (!category) {
            return empty();
        }
        filter.category = category._id;
    }
    if (filters.level) filter.level = filters.level;
    if (filters.studyMode) filter.studyModes = filters.studyMode;
    if (filters.durationMax !== undefined) {
        if (!Number.isSafeInteger(filters.durationMax) || filters.durationMax < 1 || filters.durationMax > 120) return empty();
        filter.durationMonths = { $type: 'number', $gte: 1, $lte: filters.durationMax };
    }
    if (filters.examId) filter.entranceExams = filters.examId;
    if (filters.feeMax !== undefined) {
        if (!Number.isFinite(filters.feeMax) || filters.feeMax < 0 || filters.feeMax > Number.MAX_SAFE_INTEGER) return empty();
        filter['averageFee.currency'] = 'INR';
        filter['averageFee.min'] = { $type: 'number', $gte: 0, $lte: filters.feeMax };
    }
    const scalarConditions: object[] = [];
    if (filters.durationMax !== undefined) scalarConditions.push({ $isNumber: '$durationMonths' });
    if (filters.feeMax !== undefined) scalarConditions.push({ $isNumber: '$averageFee.min' }, { $eq: ['$averageFee.currency', 'INR'] });
    if (scalarConditions.length) filter.$and = [...(filter.$and ?? []), { $expr: { $and: scalarConditions } }];
    if (filters.featured) filter.isFeatured = true;

    return paginate<CourseDoc>(Course, {
        filter,
        page: filters.page,
        pageSize: filters.pageSize,
        sort: COURSE_SORTS[filters.sort ?? 'default'] ?? COURSE_SORTS.default,
        projection: COURSE_CARD_PROJECTION,
    });
}

type CourseSummary = Pick<CourseDoc, '_id' | 'name' | 'slug' | 'shortName' | 'collegeCount' | 'categoryName' | 'level'>;

export function getPublishedCourseSummary(slug: string): Promise<CourseSummary | null> {
    return findOneLean<CourseDoc>(
        Course,
        { slug, status: 'published' },
        { projection: { name: 1, slug: 1, shortName: 1, collegeCount: 1, categoryName: 1, level: 1 } },
    );
}

const sectionFields = {
    career: { averageSalary: 1, careerHtml: 1, jobRoles: 1, topRecruiters: 1, overview: 1 },
    syllabus: { syllabusHtml: 1, skills: 1 },
    fees: { averageFee: 1, durationLabel: 1 },
    admission: { entranceExams: 1, eligibility: 1, admissionProcess: 1, level: 1, durationMonths: 1, status: 1, isDeleted: 1 },
    specializations: {},
} as const;

export type CourseSection = keyof typeof sectionFields;

// Editorial references do not publish their targets. Filter the target before
// its projection/limit so draft or archived exams cannot appear on public courses.
const entranceExams = { path: 'entranceExams', model: Exam, match: { status: 'published', isDeleted: { $ne: true } }, select: 'name shortName slug examYear', options: { limit: 12 } };

export function getCourseSectionBySlug(slug: string, section: CourseSection) {
    return findOneLean<CourseDoc>(Course, { slug, status: 'published' }, {
        projection: { name: 1, shortName: 1, slug: 1, categoryName: 1, ...sectionFields[section] },
        populate: section === 'admission' ? entranceExams : undefined,
    });
}

export async function getCourseBySlug(slug: string, { populateCategory = true } = {}): Promise<CourseDoc | null> {
    return findOneLean<CourseDoc>(
        Course,
        { slug, status: 'published' },
        {
            populate: populateCategory
                ? [entranceExams, { path: 'category', model: CourseCategory, match: { status: 'active', isDeleted: { $ne: true } }, select: 'name slug icon themeColor' }]
                : entranceExams,
        },
    );
}

export async function getCourseBySlugHistory(slug: string): Promise<CourseDoc | null> {
    return findOneLean<CourseDoc>(Course, { 'slugHistory.slug': slug, status: 'published' }, { projection: { slug: 1 } });
}

export async function listFeaturedCourses(limit = 8): Promise<CourseDoc[]> {
    return findLean<CourseDoc>(
        Course,
        { ...PUBLISHED, isFeatured: true },
        { sort: { displayOrder: 1 }, limit, projection: COURSE_CARD_PROJECTION },
    );
}

export async function listCoursesByCategory(
    categoryId: string,
    limit = 8,
): Promise<CourseDoc[]> {
    return findLean<CourseDoc>(
        Course,
        { ...PUBLISHED, category: categoryId },
        { sort: { collegeCount: -1 }, limit, projection: COURSE_CARD_PROJECTION },
    );
}

export async function listRelatedCourses(
    course: Pick<CourseDoc, '_id' | 'category'>,
    limit = 6,
): Promise<CourseDoc[]> {
    return findLean<CourseDoc>(
        Course,
        { ...PUBLISHED, category: course.category, _id: { $ne: course._id } },
        { sort: { collegeCount: -1 }, limit, projection: COURSE_CARD_PROJECTION },
    );
}

export async function countPublishedCourses(): Promise<number> {
    return countDocs(Course, PUBLISHED);
}

/** Indexable course slugs for the sitemap, most recently updated first. */
export async function listCourseSitemapSlugs(limit: number): Promise<SlugRow[]> {
    return listSlugRows<CourseDoc>(Course, SITEMAP_FILTER as FilterQuery<CourseDoc>, { limit });
}

/** Indexable course category slugs for the sitemap. */
export async function listCourseCategorySitemapSlugs(limit: number): Promise<SlugRow[]> {
    return listSlugRows<CourseCategoryDoc>(
        CourseCategory,
        ACTIVE_SITEMAP_FILTER as FilterQuery<CourseCategoryDoc>,
        { limit },
    );
}

/**
 * Slugs for a known set of course ids, in natural collection order.
 * The sitemap uses it to publish `/colleges/course/[slug]` only for courses a
 * college actually offers.
 */
export async function listCourseSlugsByIds(ids: unknown[], limit: number): Promise<string[]> {
    if (ids.length === 0) return [];
    await connectToDatabase();
    const rows = (await Course.find({ _id: { $in: ids }, ...SITEMAP_FILTER } as FilterQuery<CourseDoc>)
        .select({ slug: 1 })
        .limit(limit)
        .lean()
        .exec()) as { slug?: string }[];
    return rows.map((row) => row.slug).filter((slug): slug is string => Boolean(slug));
}

/**
 * Published courses for a set of ids, with just enough fields to render a
 * directory tile. Used by `/scholarships/course` so the index only links to
 * courses that actually have a scholarship mapped to them.
 */
export async function listCourseOptionsByIds(ids: unknown[], limit = 200): Promise<CourseDoc[]> {
    if (ids.length === 0) return [];
    return findLean<CourseDoc>(
        Course,
        { _id: { $in: ids }, ...SITEMAP_FILTER } as FilterQuery<CourseDoc>,
        {
            sort: { displayOrder: 1, name: 1 },
            limit,
            projection: { name: 1, shortName: 1, slug: 1, categoryName: 1, level: 1 },
        },
    );
}

/** Best-effort page-view counter. */
export async function incrementCourseViewCount(id: string): Promise<void> {
    await connectToDatabase();
    // Page views are analytics, not edits to indexed content or sitemap lastmod.
    await Course.updateOne({ _id: id }, { $inc: { viewCount: 1 } }, { timestamps: false }).exec();
}

/** Resolves a course slug to its id, for filter params that arrive as slugs. */
export async function findCourseIdBySlug(slug: string): Promise<string | null> {
    const course = await findOneLean<CourseDoc>(Course, { slug, status: 'published', isDeleted: { $ne: true } }, { projection: { _id: 1 } });
    return course ? String(course._id) : null;
}

/**
 * Course identity from either a slug or an id — public forms send whichever the
 * caller had. Casting an invalid id throws, so callers guard the call.
 */
export async function findCourseBySlugOrId(
    value: string,
): Promise<Pick<CourseDoc, '_id' | 'name'> | null> {
    return findOneLean<CourseDoc>(
        Course,
        { ...PUBLISHED, isDeleted: { $ne: true }, $or: [{ slug: value }, ...(/^[a-f0-9]{24}$/i.test(value) ? [{ _id: value }] : [])] } as FilterQuery<CourseDoc>,
        { projection: { name: 1 } },
    );
}

const COURSE_AUTOCOMPLETE_PROJECTION = { name: 1, shortName: 1, slug: 1, categoryName: 1, level: 1 } as const;

/** Fixed-size public search snapshot; caller checks the sentinel before using any rows. */
export async function listCourseSearchCandidates(limit: number): Promise<CourseDoc[]> {
    return findLean<CourseDoc>(Course, { ...PUBLISHED, isDeleted: { $ne: true } }, {
        sort: { name: 1, slug: 1 },
        limit,
        projection: COURSE_AUTOCOMPLETE_PROJECTION,
    });
}

export async function courseAutocomplete(terms: string | readonly string[], limit = 6): Promise<CourseDoc[]> {
    const queries = typeof terms === 'string' ? [terms] : terms;
    const rows = await findLean<CourseDoc>(
        Course,
        { ...PUBLISHED, isDeleted: { $ne: true }, ...catalogQuery(queries, 'course') },
        {
            sort: { name: 1, slug: 1 },
            limit: Math.min(120, Math.max(40, limit * 12)),
            projection: COURSE_AUTOCOMPLETE_PROJECTION,
        },
    );
    return rankCatalogCandidates(rows, queries, 'course', limit);
}

/* ----------------------------- specializations --------------------------- */

export async function listSpecializations(
    courseId: string,
    limit = 40,
): Promise<SpecializationDoc[]> {
    return findLean<SpecializationDoc>(
        Specialization,
        { course: courseId, status: 'active' },
        {
            sort: { displayOrder: 1 }, limit,
            projection: { name: 1, slug: 1, courseName: 1, description: 1, durationMonths: 1, averageSalary: 1, careerScope: 1 },
        },
    );
}

export async function getSpecializationBySlug(
    courseId: string,
    slug: string,
): Promise<SpecializationDoc | null> {
    return findOneLean<SpecializationDoc>(Specialization, { course: courseId, slug });
}

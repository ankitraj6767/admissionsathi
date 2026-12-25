import 'server-only';
import { Types, type FilterQuery, type PipelineStage, type ProjectionType } from 'mongoose';
import {
    College,
    CollegeCourse,
    Ranking,
    type CollegeCourseDoc,
    type CollegeDoc,
    type RankingDoc,
} from '@/db/models/college.model';
import { City, State } from '@/db/models/geo.model';
import { CourseCategory } from '@/db/models/course.model';
import { Exam } from '@/db/models/exam.model';
import { connectToDatabase } from '@/db/connect';
import { markReadFailure } from '@/lib/db-read-context';
import { logger } from '@/lib/logger';
import { law2027DemoColleges } from '@/config/law-2027-colleges';
import { managementDemoColleges, type ManagementCollegeExam } from '@/config/management-exam-colleges';
import { catalogQuery, rankCatalogCandidates } from '@/lib/catalog-search';
import { DEMO_COLLEGE_FINGERPRINT, PUBLIC_COLLEGE_FILTER } from '@/config/demo-catalog';
import {
    aggregateLean,
    countDocs,
    distinctLean,
    findLean,
    findOneLean,
    listSlugRows,
    paginate,
    type SlugRow,
} from './base.repository';
import type { Paginated } from '@/types/common';

const PUBLISHED = PUBLIC_COLLEGE_FILTER;

/** Published, indexable and not soft-deleted — what the sitemap may advertise. */
const SITEMAP_FILTER = {
    ...PUBLISHED,
    isDeleted: { $ne: true },
    'seo.noIndex': { $ne: true },
} as const;

export const COLLEGE_CARD_PROJECTION = {
    name: 1,
    slug: 1,
    shortName: 1,
    logo: 1,
    banner: 1,
    cityName: 1,
    stateName: 1,
    ownership: 1,
    establishedYear: 1,
    approvals: 1,
    accreditation: 1,
    'feeRange.min': 1,
    'feeRange.max': 1,
    'rating.overall': 1,
    'rating.count': 1,
    'ranking.nirfOverall': 1,
    'ranking.nirfCategory': 1,
    'ranking.nirfCategoryName': 1,
    'ranking.year': 1,
    'placement.averagePackage': 1,
    'placement.highestPackage': 1,
    'placement.placementPercentage': 1,
    hostelAvailable: 1,
    isFeatured: 1,
    isVerified: 1,
    description: 1,
} as const;

/**
 * Repository-level filters. Callers pass resolved ids, not slugs: slug lookup is
 * the service's job (`resolveCollegeFilters`), which keeps this layer free of a
 * second round-trip and makes an unknown slug an explicit decision up there.
 */
export interface CollegeListFilters {
    q?: string;
    stateId?: string;
    cityId?: string;
    courseId?: string;
    categoryId?: string;
    examId?: string;
    /** Internal opt-in by the exact 2027 law public directories only. */
    excludeLaw2027Demo?: boolean;
    /** Internal exclusion for confirmed demo associations in CAT or XAT. */
    excludeManagementDemo?: ManagementCollegeExam;
    ownership?: string[];
    approval?: string[];
    accreditation?: string[];
    rankingMax?: number;
    feeMin?: number;
    feeMax?: number;
    studyMode?: string;
    ratingMin?: number;
    hostel?: boolean;
    placementMin?: number;
    featured?: boolean;
    page?: number;
    pageSize?: number;
    sort?: string;
}

const COLLEGE_SORTS: Record<string, Record<string, 1 | -1>> = {
    relevance: { isFeatured: -1, 'ranking.nirfOverall': 1, 'rating.overall': -1 },
    ranking: { 'ranking.nirfOverall': 1 },
    rating: { 'rating.overall': -1, 'rating.count': -1 },
    'fee-low': { 'feeRange.min': 1 },
    'fee-high': { 'feeRange.min': -1 },
    'name-asc': { name: 1 },
    placement: { 'placement.averagePackage': -1 },
    newest: { publishedAt: -1 },
};

export function buildCollegeFilter(filters: CollegeListFilters): FilterQuery<CollegeDoc> {
    const filter: FilterQuery<CollegeDoc> = { ...PUBLISHED };

    if (filters.q) {
        Object.assign(filter, catalogQuery([filters.q], 'college'));
    }
    if (filters.stateId) filter.state = filters.stateId;
    if (filters.cityId) filter.city = filters.cityId;
    if (filters.courseId) filter.courses = filters.courseId;
    if (filters.categoryId) filter.categories = filters.categoryId;
    if (filters.examId) {
        filter.examsAccepted = filters.examId;
        if (filters.excludeLaw2027Demo) {
            filter.$nor = [...(filter.$nor ?? []), ...law2027DemoColleges.map(({ slug, name }) => ({ slug, name }))];
        }
        if (filters.excludeManagementDemo) {
            filter.$nor = [...(filter.$nor ?? []), ...managementDemoColleges(filters.excludeManagementDemo).map(({ slug, name }) => ({ slug, name }))];
        }
    }
    if (filters.ownership?.length) filter.ownership = { $in: filters.ownership };
    if (filters.approval?.length) filter.approvals = { $in: filters.approval };
    if (filters.accreditation?.length) filter.accreditation = { $in: filters.accreditation };
    if (filters.rankingMax) filter['ranking.nirfOverall'] = { $lte: filters.rankingMax, $gt: 0 };
    if (filters.studyMode) filter.studyModes = filters.studyMode;
    if (filters.ratingMin) filter['rating.overall'] = { $gte: filters.ratingMin };
    if (filters.hostel) filter.hostelAvailable = true;
    if (filters.placementMin) filter['placement.placementPercentage'] = { $gte: filters.placementMin };
    if (filters.featured) filter.isFeatured = true;

    if (filters.feeMin !== undefined || filters.feeMax !== undefined) {
        filter['feeRange.min'] = {
            ...(filters.feeMin !== undefined ? { $gte: filters.feeMin } : {}),
            ...(filters.feeMax !== undefined ? { $lte: filters.feeMax } : {}),
        };
    }

    return filter;
}

export async function listColleges(
    filters: CollegeListFilters,
    projection: ProjectionType<CollegeDoc> = COLLEGE_CARD_PROJECTION,
): Promise<Paginated<CollegeDoc>> {
    return paginate<CollegeDoc>(College, {
        filter: buildCollegeFilter(filters),
        page: filters.page,
        pageSize: filters.pageSize,
        sort: COLLEGE_SORTS[filters.sort ?? 'relevance'] ?? COLLEGE_SORTS.relevance,
        projection,
    });
}

/** Non-paginated related links need neither a result count nor full card data. */
export function listRankedCollegeLinks(
    filters: Pick<CollegeListFilters, 'stateId' | 'categoryId' | 'examId' | 'excludeManagementDemo'>,
    limit: number,
) {
    return findLean<CollegeDoc>(College, buildCollegeFilter(filters), {
        sort: COLLEGE_SORTS.ranking,
        limit,
        projection: { name: 1, slug: 1, cityName: 1, stateName: 1, ownership: 1, 'ranking.nirfOverall': 1 },
    });
}

export async function getCollegeBySlug(
    slug: string,
    { populateReferences = true } = {},
): Promise<CollegeDoc | null> {
    return findOneLean<CollegeDoc>(
        College,
        { slug, ...PUBLISHED },
        {
            populate: populateReferences ? [
                { path: 'examsAccepted', model: Exam, select: 'name shortName slug' },
                { path: 'categories', model: CourseCategory, select: 'name slug icon themeColor' },
            ] : undefined,
        },
    );
}

export async function getCollegeBySlugHistory(slug: string): Promise<CollegeDoc | null> {
    return findOneLean<CollegeDoc>(College, { 'slugHistory.slug': slug, ...PUBLISHED });
}

export async function getCollegesBySlugs(slugs: string[], projection?: ProjectionType<CollegeDoc>): Promise<CollegeDoc[]> {
    if (slugs.length === 0) return [];
    return findLean<CollegeDoc>(
        College,
        { slug: { $in: slugs.slice(0, 4) }, ...PUBLISHED },
        { limit: 4, sort: { name: 1 }, projection },
    );
}

export async function listFeaturedColleges(limit = 6, projection: ProjectionType<CollegeDoc> = COLLEGE_CARD_PROJECTION): Promise<CollegeDoc[]> {
    return findLean<CollegeDoc>(
        College,
        { ...PUBLISHED, isFeatured: true },
        {
            sort: { displayOrder: 1, 'ranking.nirfOverall': 1 },
            limit,
            projection,
        },
    );
}

export async function listSimilarColleges(
    college: Pick<CollegeDoc, '_id' | 'state' | 'categories'>,
    limit = 6,
): Promise<CollegeDoc[]> {
    return findLean<CollegeDoc>(
        College,
        {
            ...PUBLISHED,
            _id: { $ne: college._id },
            $or: [{ state: college.state }, { categories: { $in: college.categories ?? [] } }],
        },
        { sort: { 'rating.overall': -1 }, limit, projection: { name: 1, slug: 1, cityName: 1, stateName: 1, 'feeRange.min': 1 } },
    );
}

const COLLEGE_AUTOCOMPLETE_PROJECTION = { name: 1, slug: 1, shortName: 1, aliases: 1, cityName: 1, stateName: 1, ownership: 1 } as const;

/** Fixed-size public search snapshot; caller checks the sentinel before using any rows. */
export async function listCollegeSearchCandidates(limit: number): Promise<CollegeDoc[]> {
    return findLean<CollegeDoc>(College, { ...PUBLISHED, isDeleted: { $ne: true } }, {
        sort: { name: 1, slug: 1 },
        limit,
        projection: COLLEGE_AUTOCOMPLETE_PROJECTION,
    });
}

export async function collegeAutocomplete(terms: string | readonly string[], limit = 6): Promise<CollegeDoc[]> {
    const queries = typeof terms === 'string' ? [terms] : terms;
    const rows = await findLean<CollegeDoc>(
        College,
        { ...PUBLISHED, isDeleted: { $ne: true }, ...catalogQuery(queries, 'college') },
        {
            sort: { name: 1, slug: 1 },
            limit: Math.min(120, Math.max(40, limit * 12)),
            projection: COLLEGE_AUTOCOMPLETE_PROJECTION,
        },
    );
    return rankCatalogCandidates(rows, queries, 'college', limit);
}

export async function countPublishedColleges(filter: FilterQuery<CollegeDoc> = {}): Promise<number> {
    return countDocs(College, { ...filter, ...PUBLISHED, $nor: [...PUBLISHED.$nor, ...(filter.$nor ?? [])] });
}

/**
 * Indexable college slugs for the sitemap, most recently updated first.
 * `noIndex` rows are excluded so the sitemap never advertises a page that asks
 * crawlers to stay away.
 */
export async function listCollegeSitemapSlugs(limit: number): Promise<SlugRow[]> {
    return listSlugRows<CollegeDoc>(College, SITEMAP_FILTER, { limit });
}

interface FacetOption {
    id: string;
    label: string;
    value: string;
    count: number;
}

interface CollegeFacets {
    ownership: Omit<FacetOption, 'id'>[];
    states: FacetOption[];
    cities: FacetOption[];
    categories: FacetOption[];
    exams: Pick<FacetOption, 'label' | 'value'>[];
}

function optionsBranch(
    key: 'states' | 'cities' | 'categories' | 'exams',
    coll: string,
    sort: Record<string, 1 | -1>,
    limit: number,
): PipelineStage.UnionWith {
    const exams = key === 'exams';
    return {
        $unionWith: {
            coll,
            pipeline: [
                // Aggregations bypass the exam model's soft-delete find hook.
                { $match: exams ? { status: 'published', isDeleted: { $ne: true } } : { status: 'active' } },
                { $sort: sort },
                { $limit: limit },
                // Preserve the directory's top-N window before excluding empty locations.
                ...(key === 'states' || key === 'cities' ? [{ $match: { collegeCount: { $gt: 0 } } }] : []),
                { $project: exams
                    ? { _id: 0, label: '$shortName', value: '$slug' }
                    : { _id: 0, id: { $toString: '$_id' }, label: '$name', value: '$slug', count: '$collegeCount' },
                },
                { $group: { _id: key, options: { $push: '$$ROOT' } } },
            ],
        },
    };
}

// One pool checkout per refresh. Each branch returns a single ordered group,
// so even a full directory fits in the first MongoDB cursor batch.
export async function loadCollegeFacets(): Promise<CollegeFacets> {
    type Group = { [K in keyof CollegeFacets]: { _id: K; options: CollegeFacets[K] } }[keyof CollegeFacets];
    const groups = await aggregateLean<Group>(College, [
        { $match: { ...PUBLISHED, isDeleted: { $ne: true } } },
        { $group: { _id: '$ownership', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $group: { _id: 'ownership', options: { $push: { label: '$_id', value: '$_id', count: '$count' } } } },
        optionsBranch('states', State.collection.name, { displayOrder: 1, name: 1 }, 40),
        optionsBranch('cities', City.collection.name, { displayOrder: 1, collegeCount: -1, name: 1 }, 40),
        optionsBranch('categories', CourseCategory.collection.name, { displayOrder: 1 }, 12),
        optionsBranch('exams', Exam.collection.name, { displayOrder: 1 }, 20),
    ]);
    const result: CollegeFacets = { ownership: [], states: [], cities: [], categories: [], exams: [] };
    for (const group of groups) {
        if (group._id === 'ownership') result.ownership = group.options;
        else if (group._id === 'exams') result.exams = group.options;
        else result[group._id] = group.options;
    }
    return result;
}

/** Ids for a set of slugs, used when persisting a comparison. */
export async function listCollegeIdsBySlugs(slugs: string[]): Promise<unknown[]> {
    if (slugs.length === 0) return [];
    const rows = await findLean<CollegeDoc>(
        College,
        { slug: { $in: slugs }, ...PUBLISHED },
        { projection: { _id: 1 }, limit: slugs.length, sort: { name: 1 } },
    );
    return rows.map((row) => row._id);
}

/** Bumps the "added to a comparison" counter for every college in a comparison. */
export async function incrementCollegeCompareCounts(slugs: string[]): Promise<void> {
    if (slugs.length === 0) return;
    await connectToDatabase();
    await College.updateMany({ slug: { $in: slugs } }, { $inc: { compareCount: 1 } }).exec();
}

/** Best-effort page-view counter. */
export async function incrementCollegeViewCount(id: string): Promise<void> {
    await connectToDatabase();
    // Page views are analytics, not edits to indexed content or sitemap lastmod.
    await College.updateOne({ _id: id }, { $inc: { viewCount: 1 } }, { timestamps: false }).exec();
}

/** Denormalised name for a slug, for the CRM fields on a lead. */
export async function findCollegeNameBySlug(
    slug: string,
): Promise<Pick<CollegeDoc, '_id' | 'name'> | null> {
    return findOneLean<CollegeDoc>(College, { slug }, { projection: { name: 1 } });
}

/* ----------------------------- college courses --------------------------- */

export async function listCollegeCourses(
    collegeId: string,
    limit = 100,
): Promise<CollegeCourseDoc[]> {
    return findLean<CollegeCourseDoc>(
        CollegeCourse,
        { college: collegeId, status: 'active' },
        {
            sort: { level: 1, courseName: 1 },
            limit,
            projection: {
                college: 1, collegeName: 1, collegeSlug: 1, status: 1,
                courseName: 1, level: 1, durationLabel: 1, durationMonths: 1, studyMode: 1, totalSeats: 1, provenance: 1, feeEvidence: 1,
                annualFee: 1, totalFee: 1, hostelFee: 1, admissionOpen: 1, applicationDeadline: 1,
            },
        },
    );
}

/** Distinguish authoritative absence from a degraded database read. No
 * status filter: inactive/archived records also suppress source fallback. */
export async function hasStoredCollegeCourseRelations(collegeId: string): Promise<boolean | null> {
    try {
        await connectToDatabase();
        const exists = await CollegeCourse.exists({ college: collegeId }).maxTimeMS(8_000).exec();
        return exists !== null;
    } catch (error) {
        markReadFailure();
        logger.warn('db.college_course_existence_failed', { error: error instanceof Error ? error.message : String(error) });
        return null;
    }
}

/** How many active programmes a college lists. */
export async function countActiveCollegeCourses(collegeId: unknown): Promise<number> {
    // Counted in the database rather than by fetching rows and reading `.length`:
    // the comparison page only needs the integer, and the old form pulled up to
    // 200 full documents per college over the wire to produce it.
    return countDocs<CollegeCourseDoc>(CollegeCourse, {
        college: collegeId,
        status: 'active',
    } as FilterQuery<CollegeCourseDoc>);
}

/**
 * Ids of every course at least one college actively offers.
 * The sitemap uses it so `/colleges/course/[slug]` is only published for courses
 * that will render a non-empty page.
 */
async function demoCollegeIds(): Promise<unknown[]> {
    return distinctLean<CollegeDoc, unknown>(College, '_id', DEMO_COLLEGE_FINGERPRINT);
}

export async function distinctOfferedCourseIds(): Promise<unknown[]> {
    return distinctLean<CollegeCourseDoc, unknown>(CollegeCourse, 'course', {
        status: 'active', college: { $nin: await demoCollegeIds() },
    });
}

export type CourseCollegeFeeOption = Pick<CollegeCourseDoc,
    '_id' | 'college' | 'collegeName' | 'collegeSlug' | 'courseName' | 'durationLabel' | 'studyMode' | 'totalSeats' | 'annualFee' | 'totalFee'
    | 'provenance' | 'admissionOpen' | 'applicationDeadline' | 'status'> & { feeScheduleCount: number };

/** Bounded public programme examples. Join the active relation to its actual
 * published, non-deleted, non-demo college. Never join by a copied name/slug
 * alone; stale/mismatched denormalised identity is withheld pending correction. */
export async function listCourseCollegeFeeOptions(courseId: string): Promise<CourseCollegeFeeOption[]> {
    if (!/^[a-f0-9]{24}$/i.test(courseId)) return [];
    type Joined = Omit<CourseCollegeFeeOption, 'feeScheduleCount'> & {
        institution: Pick<CollegeDoc, 'name' | 'slug' | 'cityName' | 'stateName' | 'dataSourceNote' | 'contact'>;
        feeEvidence?: CollegeCourseDoc['feeEvidence'];
    };
    const rows = await aggregateLean<Joined>(CollegeCourse, [
        { $match: { course: new Types.ObjectId(courseId), status: 'active' } },
        { $sort: { annualFee: 1 } },
        { $lookup: {
            from: College.collection.name, localField: 'college', foreignField: '_id', as: 'institution',
            pipeline: [
                { $match: { ...PUBLISHED, isDeleted: { $ne: true } } },
                { $project: { name: 1, slug: 1, cityName: 1, stateName: 1, dataSourceNote: 1, 'contact.website': 1 } },
            ],
        } },
        { $unwind: '$institution' },
        { $match: { $expr: { $and: [
            { $eq: ['$collegeName', '$institution.name'] },
            { $eq: ['$collegeSlug', '$institution.slug'] },
        ] } } },
        { $limit: 10 },
        { $project: {
            college: 1, collegeName: 1, collegeSlug: 1, courseName: 1, durationLabel: 1, studyMode: 1,
            totalSeats: 1, annualFee: 1, totalFee: 1, admissionOpen: 1, applicationDeadline: 1, status: 1,
            'provenance.sourceId': 1, 'provenance.programmeSourceUrl': 1, 'provenance.admissionsUrl': 1,
            'provenance.retrievedOn': 1, feeEvidence: 1, institution: 1,
        } },
    ]);
    // Resolve exactly the same persisted/source snapshot schedules as the
    // college fee page; don't put identity notes or raw schedules in this cache.
    if (rows.length === 0) return [];
    const { resolveProgrammeFeeSchedules } = await import('@/lib/programme-fee-fallback');
    return rows.filter((row) => row.status === 'active' && row.collegeName === row.institution?.name && row.collegeSlug === row.institution?.slug)
        .map(({ institution, feeEvidence, ...relation }) => ({
        ...relation,
        feeScheduleCount: resolveProgrammeFeeSchedules(institution, { ...relation, ...(feeEvidence === undefined ? {} : { feeEvidence }) }).schedules.length,
    }));
}

/* --------------------------------- rankings ------------------------------ */

export async function listCollegeRankings(collegeId: string): Promise<RankingDoc[]> {
    return findLean<RankingDoc>(
        Ranking,
        { college: collegeId, status: 'active', publisher: { $ne: 'NIRF (demonstration data)' } },
        { sort: { year: -1, rank: 1 }, limit: 20, projection: { publisher: 1, categoryName: 1, year: 1, rank: 1 } },
    );
}

/* ------------------------- admin counts & recency ------------------------ */

export async function countColleges(filter: FilterQuery<CollegeDoc> = {}): Promise<number> {
    return countDocs(College, filter);
}

export async function listRecentlyUpdatedColleges(limit = 5): Promise<CollegeDoc[]> {
    return findLean<CollegeDoc>(
        College,
        {},
        {
            sort: { updatedAt: -1 },
            limit,
            projection: { name: 1, slug: 1, status: 1, updatedAt: 1 },
        },
    );
}

/** Keeps the denormalised shortlist counter in step with SavedItem rows. */
export async function adjustCollegeSavedCount(collegeId: string, delta: 1 | -1): Promise<void> {
    await connectToDatabase();
    await College.updateOne({ _id: collegeId }, { $inc: { savedCount: delta } }).exec();
}

/**
 * Minimal public college identity lookup by id.
 * Review submission needs the denormalised name/slug it stamps on the review.
 */
export async function findCollegeIdentity(
    id: string,
): Promise<Pick<CollegeDoc, '_id' | 'name' | 'slug'> | null> {
    return findOneLean<CollegeDoc>(College, { _id: id, status: 'published', isDeleted: { $ne: true } }, { projection: { name: 1, slug: 1 } });
}

export interface CollegeRatingValues {
    overall: number;
    placement: number;
    faculty: number;
    infrastructure: number;
    campusLife: number;
    valueForMoney: number;
    count: number;
}

/** Writes the denormalised rating block recomputed from approved reviews. */
export async function setCollegeRating(
    collegeId: string,
    rating: CollegeRatingValues,
): Promise<void> {
    await connectToDatabase();
    await College.updateOne({ _id: collegeId }, { $set: { rating } }).exec();
}

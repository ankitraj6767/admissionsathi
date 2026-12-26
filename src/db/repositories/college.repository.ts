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
import { activeCityParentStages } from './public-geo-pipeline';
import { CourseCategory } from '@/db/models/course.model';
import { Exam } from '@/db/models/exam.model';
import { connectToDatabase } from '@/db/connect';
import { publicRankingRow, type PublicRankingRow, type RankingScopeRow } from '@/lib/public-ranking-evidence';
import { publicProgrammeProvenance } from '@/lib/programme-source-policy';
import { publicCollegeContact } from '@/lib/college-contact-safety';
import { markReadFailure } from '@/lib/db-read-context';
import { logger } from '@/lib/logger';
import { law2027DemoColleges } from '@/config/law-2027-colleges';
import { managementDemoColleges, type ManagementCollegeExam } from '@/config/management-exam-colleges';
import { catalogQuery, rankCatalogCandidates } from '@/lib/catalog-search';
import { ACCREDITATIONS, APPROVAL_BODIES, OWNERSHIP_TYPES, STUDY_MODES } from '@/config/constants';
import { PUBLIC_COLLEGE_FILTER } from '@/config/demo-catalog';
import {
    aggregateLean,
    countDocs,
    findLean,
    findOneLean,
    listSlugRows,
    paginate,
    type SlugRow,
} from './base.repository';
import type { Paginated } from '@/types/common';
import { listCourseDirectoryColleges, listOfferedDirectoryCourseIds, type CourseDirectoryEvidence } from './course-directory-membership.repository';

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
    'feeRange.currency': 1,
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
    /** Invalid or unresolved public facet selections must never broaden results. */
    unresolvedFilters?: string[];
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

    if (filters.unresolvedFilters?.length) filter._id = { $in: [] };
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
    if (filters.ratingMin !== undefined) {
        filter['rating.overall'] = { $gte: filters.ratingMin, $lte: 5 };
        filter['rating.count'] = { $gt: 0 };
    }
    if (filters.hostel) filter.hostelAvailable = true;
    if (filters.placementMin !== undefined) filter['placement.placementPercentage'] = { $gte: filters.placementMin, $lte: 100 };
    if (filters.featured) filter.isFeatured = true;

    if (filters.feeMin !== undefined || filters.feeMax !== undefined) {
        filter['feeRange.currency'] = 'INR';
        filter['feeRange.min'] = {
            $gte: Math.max(0, filters.feeMin ?? 0),
            ...(filters.feeMax !== undefined ? { $lte: filters.feeMax } : {}),
        };
    }

    return filter;
}

export async function listColleges(
    filters: CollegeListFilters,
    projection: ProjectionType<CollegeDoc> = COLLEGE_CARD_PROJECTION,
): Promise<Paginated<CollegeDoc & { courseDirectoryEvidence?: CourseDirectoryEvidence }>> {
    if (filters.unresolvedFilters?.length) {
        const page = filters.page ?? 1, pageSize = filters.pageSize ?? 12;
        return { items: [], total: 0, page, pageSize, totalPages: 1, hasNext: false, hasPrev: false };
    }
    if (filters.courseId) {
        // Programme relations and reviewed issuer source membership, not the
        // stale College.courses array, define this directory filter.
        const filter=buildCollegeFilter({...filters,courseId:undefined});
        return listCourseDirectoryColleges(filters.courseId,filter,COLLEGE_SORTS[filters.sort ?? 'relevance'] ?? COLLEGE_SORTS.relevance,projection,filters.page,filters.pageSize);
    }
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
    const college=await findOneLean<CollegeDoc>(
        College,
        { slug, ...PUBLISHED },
        {
            populate: populateReferences ? [
                { path: 'examsAccepted', model: Exam, match: { status: 'published', isDeleted: { $ne: true } }, select: 'name shortName slug' },
                { path: 'categories', model: CourseCategory, match: { status: 'active', isDeleted: { $ne: true } }, select: 'name slug icon themeColor' },
            ] : undefined,
        },
    );
    return college?{...college,contact:publicCollegeContact(college.contact)}:null;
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
        { sort: { 'rating.overall': -1 }, limit, projection: { name: 1, slug: 1, cityName: 1, stateName: 1, 'feeRange.min': 1, 'feeRange.currency': 1 } },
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

type CountedFacet = Omit<FacetOption, 'id'>;
export interface CollegeFacets {
    ownership: CountedFacet[];
    states: FacetOption[];
    cities: FacetOption[];
    categories: FacetOption[];
    exams: Pick<FacetOption, 'label' | 'value'>[];
    approvals: CountedFacet[];
    accreditation: CountedFacet[];
    modes: CountedFacet[];
    ranking: CountedFacet[];
    fees: CountedFacet[];
    rating: CountedFacet[];
    placement: CountedFacet[];
    hostel: CountedFacet[];
}

type FacetStage = PipelineStage.FacetPipelineStage;

function recordedEnumBranch(field: string, values: readonly string[], array = true): FacetStage[] {
    return [
        ...(array ? [{ $unwind: '$' + field }, { $group: { _id: { college: '$_id', value: '$' + field } } }, { $group: { _id: '$_id.value', count: { $sum: 1 } } }] as FacetStage[]
            : [{ $group: { _id: '$' + field, count: { $sum: 1 } } }] as FacetStage[]),
        { $match: { _id: { $in: [...values] } } },
        { $sort: { count: -1, _id: 1 } },
        { $project: { _id: 0, label: '$_id', value: '$_id', count: 1 } },
    ];
}

function recordedReferenceBranch(field: string, collection: string, limit: number, array = false, exam = false): FacetStage[] {
    return [
        ...(array ? [{ $unwind: '$' + field }, { $group: { _id: { college: '$_id', value: '$' + field } } }, { $group: { _id: '$_id.value', count: { $sum: 1 } } }] as FacetStage[]
            : [{ $group: { _id: '$' + field, count: { $sum: 1 } } }] as FacetStage[]),
        { $match: { $expr: { $eq: [{ $type: '$_id' }, 'objectId'] } } },
        { $lookup: {
            from: collection, localField: '_id', foreignField: '_id', as: 'reference',
            pipeline: [
                { $match: { status: exam ? 'published' : 'active', isDeleted: { $ne: true }, $expr: { $eq: ['$status', exam ? 'published' : 'active'] } } },
                ...(field === 'city' ? activeCityParentStages() : []),
                { $project: { name: 1, shortName: 1, slug: 1, displayOrder: 1 } },
            ],
        } },
        { $unwind: '$reference' },
        { $sort: { 'reference.displayOrder': 1, count: -1, 'reference.slug': 1 } },
        { $limit: limit },
        { $project: exam
            ? { _id: 0, label: '$reference.shortName', value: '$reference.slug' }
            : { _id: 0, id: { $toString: '$_id' }, label: '$reference.name', value: '$reference.slug', count: 1 },
        },
    ];
}

type MetricThreshold = { value: string; label: string; condition: Record<string, unknown> };
function thresholdBranch(thresholds: MetricThreshold[]): FacetStage[] {
    const sums = Object.fromEntries(thresholds.map((threshold, index) => ['n' + index, { $sum: { $cond: [threshold.condition, 1, 0] } }]));
    return [
        { $group: { _id: null, ...sums } },
        { $project: { _id: 0, options: thresholds.map((threshold, index) => ({ value: threshold.value, label: threshold.label, count: '$n' + index })) } },
    ];
}

const boundedMetric = (path: string, min: number, max: number) => ({ $and: [{ $isNumber: '$' + path }, { $gte: ['$' + path, min] }, { $lte: ['$' + path, max] }] });

/** A single bounded aggregate over published, non-demo college documents.
 * Reference counts come from actual eligible relationships, never the
 * denormalized totals on city/state/category documents. Array facets
 * count each college once per option even if an old record repeats a value. */
export async function loadCollegeFacets(): Promise<CollegeFacets> {
    type Direct = Pick<CollegeFacets, 'ownership' | 'states' | 'cities' | 'categories' | 'exams' | 'approvals' | 'accreditation' | 'modes'>;
    type Metrics = Pick<CollegeFacets, 'ranking' | 'fees' | 'rating' | 'placement' | 'hostel'>;
    const [row] = await aggregateLean<Direct & { [K in keyof Metrics]: { options: CountedFacet[] }[] }>(College, [
        { $match: { ...PUBLISHED, isDeleted: { $ne: true } } },
        { $project: { ownership: 1, state: 1, city: 1, categories: 1, examsAccepted: 1, approvals: 1, accreditation: 1, studyModes: 1,
            'ranking.nirfOverall': 1, 'feeRange.min': 1, 'feeRange.currency': 1, 'rating.overall': 1, 'rating.count': 1, 'placement.placementPercentage': 1, hostelAvailable: 1 } },
        { $facet: {
            ownership: recordedEnumBranch('ownership', OWNERSHIP_TYPES, false),
            states: recordedReferenceBranch('state', State.collection.name, 40),
            cities: recordedReferenceBranch('city', City.collection.name, 40),
            categories: recordedReferenceBranch('categories', CourseCategory.collection.name, 12, true),
            // Exam link counts can include non-admission directory associations;
            // show only actual linked published exam options, no acceptance claim.
            exams: recordedReferenceBranch('examsAccepted', Exam.collection.name, 20, true, true),
            approvals: recordedEnumBranch('approvals', APPROVAL_BODIES),
            accreditation: recordedEnumBranch('accreditation', ACCREDITATIONS),
            modes: recordedEnumBranch('studyModes', STUDY_MODES),
            ranking: thresholdBranch([25,50,100,200].map(value => ({
                value: String(value), label: 'Top ' + value, condition: { $and: [{ $isNumber: '$ranking.nirfOverall' }, { $gt: ['$ranking.nirfOverall', 0] }, { $lte: ['$ranking.nirfOverall', value] }] },
            }))),
            fees: thresholdBranch([0,50000,100000,200000,500000,1000000].map(value => ({
                value: String(value), label: value === 0 ? '₹0 (recorded annual fee floor)' : 'Up to ₹' + value.toLocaleString('en-IN'), condition: { $and: [{ $eq: ['$feeRange.currency', 'INR'] }, boundedMetric('feeRange.min', 0, value)] },
            }))),
            rating: thresholdBranch([4.5,4,3.5].map(value => ({
                value: String(value), label: value.toFixed(1) + ' and above', condition: { $and: [boundedMetric('rating.overall', value, 5), { $isNumber: '$rating.count' }, { $gt: ['$rating.count', 0] }] },
            }))),
            placement: thresholdBranch([90,80,70].map(value => ({
                value: String(value), label: value + '% and above', condition: boundedMetric('placement.placementPercentage', value, 100),
            }))),
            hostel: thresholdBranch([{ value: 'true', label: 'Hostel recorded as available', condition: { $eq: ['$hostelAvailable', true] } }]),
        } },
    ]);
    const positive = (options: CountedFacet[] | undefined) => (options ?? []).filter(option => typeof option.count === 'number' && option.count > 0);
    const linked = (options: FacetOption[] | undefined) => (options ?? []).filter(option => typeof option.count === 'number' && option.count > 0);
    return {
        ownership: positive(row?.ownership), states: linked(row?.states), cities: linked(row?.cities), categories: linked(row?.categories), exams: row?.exams ?? [],
        approvals: positive(row?.approvals), accreditation: positive(row?.accreditation), modes: positive(row?.modes),
        ranking: positive(row?.ranking?.[0]?.options), fees: positive(row?.fees?.[0]?.options), rating: positive(row?.rating?.[0]?.options),
        placement: positive(row?.placement?.[0]?.options), hostel: positive(row?.hostel?.[0]?.options),
    };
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
    return findOneLean<CollegeDoc>(College, { slug, ...PUBLISHED }, { projection: { name: 1 } });
}

/* ----------------------------- college courses --------------------------- */

export async function listCollegeCourses(
    collegeId: string,
    limit = 100,
): Promise<CollegeCourseDoc[]> {
    const rows=await findLean<CollegeCourseDoc>(
        CollegeCourse,
        { college: collegeId, status: 'active' },
        {
            sort: { level: 1, courseName: 1 },
            limit,
            projection: {
                college: 1, collegeName: 1, collegeSlug: 1, status: 1,
                courseName: 1, level: 1, durationLabel: 1, durationMonths: 1, studyMode: 1, totalSeats: 1,
                'provenance.sourceId': 1, 'provenance.programmeSourceUrl': 1, 'provenance.admissionsUrl': 1, 'provenance.retrievedOn': 1, feeEvidence: 1,
                annualFee: 1, totalFee: 1, hostelFee: 1, admissionOpen: 1, applicationDeadline: 1,
            },
        },
    );
    return rows.map(row=>({...row,provenance:publicProgrammeProvenance(row.provenance)}));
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
export async function distinctOfferedCourseIds(): Promise<unknown[]> {
    return listOfferedDirectoryCourseIds();
}

export type CourseCurriculumReference = Pick<import('@/lib/programme-curriculum-sources').ProgrammeCurriculumSource, 'sourceUrl' | 'sourceKind' | 'cycleLabel' | 'reviewNote'> & { reviewedOn: string };
export type CourseCollegeFeeOption = Pick<CollegeCourseDoc,
    '_id' | 'college' | 'collegeName' | 'collegeSlug' | 'courseName' | 'durationLabel' | 'studyMode' | 'totalSeats' | 'annualFee' | 'totalFee'
    | 'provenance' | 'admissionOpen' | 'applicationDeadline' | 'status'> & { feeScheduleCount: number; curriculumReference?: CourseCurriculumReference };

/** Bounded public programme examples. Join the active relation to its actual
 * published, non-deleted, non-demo college. Never join by a copied name/slug
 * alone; stale/mismatched denormalised identity is withheld pending correction. */
export async function listCourseCollegeFeeOptions(courseId: string, options: { curriculum?: boolean } = {}): Promise<CourseCollegeFeeOption[]> {
    if (!/^[a-f0-9]{24}$/i.test(courseId)) return [];
    type Joined = Omit<CourseCollegeFeeOption, 'feeScheduleCount' | 'curriculumReference'> & {
        institution: Pick<CollegeDoc, '_id' | 'name' | 'slug' | 'cityName' | 'stateName' | 'ownership' | 'dataSourceNote' | 'contact' | 'status' | 'isDeleted'>;
        feeEvidence?: CollegeCourseDoc['feeEvidence'];
    };
    const rows = await aggregateLean<Joined>(CollegeCourse, [
        { $match: { course: new Types.ObjectId(courseId), status: 'active' } },
        { $sort: { annualFee: 1 } },
        { $lookup: {
            from: College.collection.name, localField: 'college', foreignField: '_id', as: 'institution',
            pipeline: [
                { $match: { ...PUBLISHED, isDeleted: { $ne: true } } },
                { $project: { name: 1, slug: 1, cityName: 1, stateName: 1, ownership: 1, status: 1, isDeleted: 1, dataSourceNote: 1, 'contact.website': 1 } },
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
    const curriculum = options.curriculum ? await import('@/lib/programme-curriculum-sources') : null;
    const validRows = rows.filter((row) => row.status === 'active' && row.collegeName === row.institution?.name && row.collegeSlug === row.institution?.slug);
    return validRows.map(({ institution, feeEvidence, ...relation }) => {
        // Exact reviewed programme source and active college identity. Do not
        // infer a generic course curriculum from its name or publish identity
        // provenance notes. Conflicting matching active rows fail closed.
        const related = validRows.filter(row => String(row.college) === String(relation.college));
        const matches = curriculum?.getProgrammeCurriculumSources(institution, related) ?? [];
        const source = matches.find(match => match.programmeName === relation.courseName
            && match.sourceId === relation.provenance?.sourceId
            && match.programmeSourceUrl === relation.provenance.programmeSourceUrl
            && match.programmeRetrievedOn === relation.provenance.retrievedOn);
        const curriculumReference = source && curriculum?.curriculumReviewedOn ? {
            sourceUrl: source.sourceUrl, sourceKind: source.sourceKind, cycleLabel: source.cycleLabel, reviewNote: source.reviewNote,
            reviewedOn: curriculum.curriculumReviewedOn,
        } : undefined;
        return {
            ...relation,
            provenance:publicProgrammeProvenance(relation.provenance),
            feeScheduleCount: resolveProgrammeFeeSchedules(institution, { ...relation, ...(feeEvidence === undefined ? {} : { feeEvidence }) }).schedules.length,
            ...(curriculumReference ? { curriculumReference } : {}),
        };
    });
}

/* --------------------------------- rankings ------------------------------ */

export async function listCollegeRankings(collegeId: string, collegeName: string): Promise<PublicRankingRow[]> {
    if (!Types.ObjectId.isValid(collegeId)) return [];
    // One institution's indexed active ranks: collapse exact publisher/year/
    // category scope (case/outer whitespace only) before limiting. Multiple
    // rows are ambiguous, including identical-looking duplicate ranks.
    const rows = await aggregateLean<RankingScopeRow>(Ranking, [
        { $match: {
            college: new Types.ObjectId(collegeId), status: 'active', isDeleted: { $ne: true },
            publisher: { $ne: 'NIRF (demonstration data)' }, year: { $gte: 2000, $lte: 2100 },
            $expr: { $and: [
                { $eq: ['$status', 'active'] }, { $eq: [{ $type: '$college' }, 'objectId'] },
                { $eq: [{ $type: '$publisher' }, 'string'] }, { $eq: [{ $type: '$categoryName' }, 'string'] },
                { $cond: [{ $isNumber: '$year' }, { $eq: ['$year', { $trunc: '$year' }] }, false] },
            ] },
        } },
        { $group: {
            _id: { publisher: { $toLower: { $trim: { input: '$publisher' } } }, year: '$year', category: { $toLower: { $trim: { input: '$categoryName' } } } },
            recordId: { $first: '$_id' }, publisher: { $first: '$publisher' }, categoryName: { $first: '$categoryName' },
            year: { $first: '$year' }, rank: { $first: '$rank' }, collegeName: { $first: '$collegeName' },
            sourceUrl: { $first: '$sourceUrl' }, sourceRetrievedAt: { $first: '$sourceRetrievedAt' }, count: { $sum: 1 },
        } },
        { $match: { '_id.publisher': { $nin: ['', 'nirf (demonstration data)'] }, '_id.category': { $ne: '' } } },
        { $sort: { year: -1, publisher: 1, categoryName: 1 } },
        { $limit: 20 },
        { $project: { _id: '$recordId', publisher: 1, categoryName: 1, year: 1, rank: 1, count: 1, collegeName: 1, sourceUrl: 1, sourceRetrievedAt: 1 } },
    ]);
    return rows.map(row => publicRankingRow(row, collegeName));
}

/** Public comparison-only bounded batch. Exact selected institution/edition/category
 * rows (including conflicts) are read before deciding which rank has evidence. */
export async function listComparisonRankEvidence(requests: {collegeId:string;year:number;categoryName:string}[]):Promise<RankingDoc[]> {
    const terms=requests.slice(0,8).filter(row=>Types.ObjectId.isValid(row.collegeId)&&Number.isInteger(row.year)&&row.categoryName.length>0)
        .map(row=>({college:new Types.ObjectId(row.collegeId),year:row.year,categoryName:row.categoryName}));
    if(!terms.length)return [];
    return findLean<RankingDoc>(Ranking,{publisher:'NIRF',status:'active',$or:terms},{
        limit:33,projection:{college:1,collegeName:1,year:1,categoryName:1,publisher:1,status:1,rank:1,sourceUrl:1},
    });
}

/** Count active catalogue programme relations only for the authorized public
 * shortlist. A healthy missing group is zero; degraded reads remain marked. */
export async function countComparisonProgrammes(collegeIds:string[]):Promise<{_id:Types.ObjectId;count:number}[]> {
    const ids=collegeIds.slice(0,4).filter(id=>Types.ObjectId.isValid(id)).map(id=>new Types.ObjectId(id));
    if(!ids.length)return [];
    return aggregateLean<{_id:Types.ObjectId;count:number}>(CollegeCourse,[
        {$match:{college:{$in:ids},status:'active'}},
        {$group:{_id:'$college',count:{$sum:1}}},
    ]);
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
    // Count only confirmed saved-row mutations. Clamp malformed or negative
    // legacy counters opportunistically on that mutation, not a migration.
    const base = { $max: [0, { $cond: [{ $isNumber: '$savedCount' }, '$savedCount', 0] }] };
    await College.updateOne({ _id: collegeId, ...(delta === 1 ? { ...PUBLISHED, isDeleted: { $ne: true } } : {}) },
        [{ $set: { savedCount: { $max: [0, { $add: [base, delta] }] } } }], { timestamps: false }).exec();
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

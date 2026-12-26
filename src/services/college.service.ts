import 'server-only';
import { cache } from 'react';
import { collegeNumericFilter, invalidCollegeFilterKeys, normalizeCollegeSearchParams, type CollegeSearchParams } from '@/lib/college-directory-query';
export type { CollegeSearchParams } from '@/lib/college-directory-query';
import { managementCollegeExam } from '@/config/management-exam-colleges';
import {
    loadCollegeFacets,
    buildCollegeFilter,
    countColleges,
    getCollegeBySlug,
    getCollegeBySlugHistory,
    hasStoredCollegeCourseRelations,
    listColleges,
    listCollegeCourses,
    listCollegeRankings,
    listSimilarColleges,
    type CollegeListFilters,
} from '@/db/repositories/college.repository';
import { aggregateCollegeRating, aggregateDirectoryReviewRatings, listCollegeReviewPreviews } from '@/db/repositories/content.repository';
import {
    findCourseIdBySlug,
    getCourseCategoryBySlug,
} from '@/db/repositories/course.repository';
import { findExamIdBySlug, listExamLinksByIds } from '@/db/repositories/exam.repository';
import { getCityBySlug, getStateBySlug } from '@/db/repositories/geo.repository';
import { toPlain } from '@/db/repositories/base.repository';
import {
    ACCREDITATIONS,
    APPROVAL_BODIES,
    OWNERSHIP_TYPES,
    STUDY_MODES,
} from '@/config/constants';
import { CACHE_TAGS, CACHE_TTL, cached, cachePublicFirstPage, reviveDates } from '@/lib/cache';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';
import type { FilterGroup } from '@/components/shared/filter-panel';
import type { CollegeDoc } from '@/db/models/college.model';
import { directoryMembershipVersion, type CourseDirectoryEvidence } from '@/db/repositories/course-directory-membership.repository';
import type { Paginated, SortOption } from '@/types/common';

export const COLLEGE_SORTS: SortOption[] = [
    { label: 'Recommended (catalogue)', value: 'relevance' },
    { label: 'Recorded NIRF rank', value: 'ranking' },
    { label: 'Stored catalogue rating', value: 'rating' },
    { label: 'Recorded fee: low to high', value: 'fee-low' },
    { label: 'Recorded fee: high to low', value: 'fee-high' },
    { label: 'Recorded average package', value: 'placement' },
    { label: 'Name A–Z', value: 'name-asc' },
];

type FacetReference = { id: string; value: string };

function resolveFacetId(
    slug: string | undefined,
    options: FacetReference[] | undefined,
    lookup: (slug: string) => Promise<{ _id: unknown } | null>,
) {
    if (!slug) return undefined;
    const known = options?.find((option) => option.value === slug);
    if (known) return known.id;
    // The filter panel is capped. A direct URL can still reference any active row.
    return lookup(slug).then((row) => row ? String(row._id) : undefined);
}

/** Converts URL search params into repository filters (all values validated). */
export async function resolveCollegeFilters(
    input: CollegeSearchParams,
    overrides: Partial<CollegeListFilters> = {},
    facets?: Pick<Awaited<ReturnType<typeof getCollegeFacets>>, 'states' | 'cities' | 'categories'>,
): Promise<CollegeListFilters> {
    const params = normalizeCollegeSearchParams(input);
    const invalid = new Set(invalidCollegeFilterKeys(params));
    const authoritative = { state: overrides.stateId, city: overrides.cityId, course: overrides.courseId, category: overrides.categoryId, exam: overrides.examId };
    for (const [key, id] of Object.entries(authoritative)) if (id) invalid.delete(key);
    const [stateId, cityId, courseId, categoryId, examId] = await Promise.all([
        overrides.stateId ?? resolveFacetId(invalid.has('state') ? undefined : params.state, facets?.states, getStateBySlug),
        overrides.cityId ?? resolveFacetId(invalid.has('city') ? undefined : params.city, facets?.cities, getCityBySlug),
        params.course && !overrides.courseId && !invalid.has('course') ? findCourseIdBySlug(params.course) : null,
        overrides.categoryId ?? resolveFacetId(invalid.has('category') ? undefined : params.category, facets?.categories, getCourseCategoryBySlug),
        params.exam && !overrides.examId && !invalid.has('exam') ? findExamIdBySlug(params.exam) : null,
    ]);

    for (const [key, id] of Object.entries({ state: stateId, city: cityId, course: courseId ?? overrides.courseId, category: categoryId, exam: examId ?? overrides.examId })) {
        if (params[key as keyof CollegeSearchParams] && !id) invalid.add(key);
    }

    return {
        q: params.q,
        ...(invalid.size ? { unresolvedFilters: [...invalid] } : {}),
        stateId,
        cityId,
        courseId: courseId ?? undefined,
        categoryId,
        examId: examId ?? undefined,
        ...(examId && !overrides.examId ? { excludeManagementDemo: managementCollegeExam(params.exam) } : {}),
        ownership: params.ownership?.split(',').filter((v) => (OWNERSHIP_TYPES as readonly string[]).includes(v)),
        approval: params.approval?.split(',').filter((v) => (APPROVAL_BODIES as readonly string[]).includes(v)),
        accreditation: params.accreditation
            ?.split(',')
            .filter((v) => (ACCREDITATIONS as readonly string[]).includes(v)),
        rankingMax: collegeNumericFilter(params.ranking),
        feeMax: collegeNumericFilter(params.feeMax),
        studyMode: params.mode && (STUDY_MODES as readonly string[]).includes(params.mode) ? params.mode : undefined,
        ratingMin: collegeNumericFilter(params.rating),
        hostel: params.hostel === 'true' || params.hostel === '1',
        placementMin: collegeNumericFilter(params.placement),
        sort: params.sort,
        page: Number(params.page) || 1,
        pageSize: 12,
        ...overrides,
    };
}

// Directory cards and tiles only need these fields. Leave rich descriptions,
// banner metadata and unused placement statistics out of the cache payload.
const COLLEGE_DIRECTORY_PROJECTION = {
    name: 1,
    slug: 1,
    shortName: 1,
    'logo.url': 1,
    'logo.mediaId': 1,
    cityName: 1,
    stateName: 1,
    ownership: 1,
    establishedYear: 1,
    approvals: 1,
    accreditation: 1,
    'feeRange.min': 1, 'feeRange.currency': 1,
    'ranking.nirfOverall': 1, 'ranking.nirfCategory': 1, 'ranking.nirfCategoryName': 1, 'ranking.year': 1,
    'placement.averagePackage': 1,
    'placement.placementPercentage': 1,
    'placement.year': 1,
    isFeatured: 1,
    isVerified: 1,
} as const;

export type DirectoryCollegeDoc = CollegeDoc & {
    directoryReview: { count: number; average: number | null } | null;
    courseDirectoryEvidence?: CourseDirectoryEvidence;
};

async function loadDirectoryCollegePage(filters: CollegeListFilters): Promise<Paginated<DirectoryCollegeDoc>> {
    const result = await listColleges(filters, COLLEGE_DIRECTORY_PROJECTION);
    const ids = [...new Set(result.items.map(item => String(item._id)).filter(id => /^[a-f0-9]{24}$/i.test(id)))].slice(0,24);
    let summaries: Awaited<ReturnType<typeof aggregateDirectoryReviewRatings>> | null = null;
    if (ids.length) {
        try { summaries = await withHealthyReads(() => aggregateDirectoryReviewRatings(ids)); }
        catch (error) { if (!(error instanceof UncacheableRead)) throw error; }
    }
    const byId = new Map((summaries ?? []).map(row => [String(row._id), row]));
    const readIds = new Set(ids);
    const items = result.items.map(college => {
        const id = String(college._id);
        const row = byId.get(id);
        const valid = row && Number.isSafeInteger(row.count) && row.count > 0 && Number.isFinite(row.average) && row.average >= 1 && row.average <= 5;
        const directoryReview = summaries === null || !readIds.has(id) ? null
            : row ? valid ? { count: row.count, average: row.average } : null
                : { count: 0, average: null };
        return { ...college, directoryReview };
    });
    return toPlain({ ...result, items });
}

export const searchColleges = cachePublicFirstPage(
    loadDirectoryCollegePage,
    'college-directory-search-v4-reviewed-degree-families-'+directoryMembershipVersion,
    {
        tags: [CACHE_TAGS.colleges, CACHE_TAGS.courses, CACHE_TAGS.courseCategories, CACHE_TAGS.geo, CACHE_TAGS.exams, CACHE_TAGS.reviews],
        revalidate: CACHE_TTL.medium,
        firstPage: { page: 1, pageSize: 12 },
        defaultSort: 'relevance',
        emptyFilters: ['ownership', 'approval', 'accreditation', 'hostel'],
        singleIdFilters: ['courseId', 'stateId', 'cityId', 'categoryId', 'examId'],
    },
);

export const getCollegeFacets = cache(cached(
    loadCollegeFacets,
    ['college-facets-v3-active-city-parent'],
    { tags: [CACHE_TAGS.colleges, CACHE_TAGS.geo, CACHE_TAGS.courseCategories, CACHE_TAGS.exams], revalidate: CACHE_TTL.long },
));

export async function buildCollegeFilterGroups(
    supplied?: Awaited<ReturnType<typeof getCollegeFacets>>,
    params: CollegeSearchParams = {},
): Promise<FilterGroup[]> {
    const facets = supplied ?? await getCollegeFacets();
    const option = ({ label, value, count }: { label: string; value: string; count: number }) => ({ label, value, count });
    const groups: FilterGroup[] = [
        { key: 'ownership', label: 'Ownership (recorded)', type: 'checkbox', options: facets.ownership },
        { key: 'state', label: 'State', type: 'select', options: facets.states.map(option) },
        { key: 'city', label: 'City', type: 'select', options: facets.cities.map(option) },
        { key: 'category', label: 'Stream', type: 'radio', options: facets.categories.map(option) },
        { key: 'approval', label: 'Approvals (recorded)', type: 'checkbox', options: facets.approvals, collapsed: true },
        { key: 'accreditation', label: 'Accreditation (recorded)', type: 'checkbox', options: facets.accreditation, collapsed: true },
        { key: 'exam', label: 'Exam linked in catalogue', type: 'select', options: facets.exams, collapsed: true },
        { key: 'mode', label: 'Study mode (recorded)', type: 'radio', options: facets.modes, collapsed: true },
        { key: 'ranking', label: 'Recorded NIRF overall rank', type: 'select', options: facets.ranking, collapsed: true },
        { key: 'rating', label: 'Stored catalogue rating', type: 'radio', options: facets.rating, collapsed: true },
        { key: 'feeMax', label: 'Recorded annual fee (₹, from)', type: 'select', options: facets.fees },
        { key: 'placement', label: 'Recorded placement rate', type: 'radio', options: facets.placement, collapsed: true },
        { key: 'hostel', label: 'Hostel', type: 'radio', options: facets.hostel, collapsed: true },
    ];
    // No empty unsupported options on a fresh directory. Keep applied
    // deep-link values removable even when outside the capped facet set.
    return groups.filter((group) => Boolean(group.options?.length || params[group.key as keyof CollegeSearchParams]));
}

/** Shared record and approved-review rating for the layout, metadata and tabs. */
const loadCollegeDetail = cached(
    async (slug: string) => {
        const college = await getCollegeBySlug(slug, { populateReferences: false });
        if (!college) {
            const legacy = await getCollegeBySlugHistory(slug);
            return legacy ? { redirectTo: legacy.slug as string } : null;
        }

        // Public pages and their structured data must not inherit seeded catalogue ratings.
        const rating = await aggregateCollegeRating(String(college._id)) ?? {
            overall: 0, placement: 0, faculty: 0, infrastructure: 0, campusLife: 0, valueForMoney: 0, count: 0,
        };
        return toPlain({ college: { ...college, rating } });
    },
    ['college-detail-core-v3-safe-recorded-contact'],
    { tags: [CACHE_TAGS.colleges, CACHE_TAGS.reviews], revalidate: CACHE_TTL.long },
);

export const getCollegeDetail = cache(async (slug: string) =>
    reviveDates(await loadCollegeDetail(slug)),
);

export const getCollegeDetailCourses = cached(
    async (collegeId: string) => toPlain(await listCollegeCourses(collegeId)),
    ['college-detail-courses-v2-public-provenance'],
    { tags: [CACHE_TAGS.colleges], revalidate: CACHE_TTL.long },
);

/** Uncached all-status relation existence, used to prevent reference fallback
 * from bypassing admin edits or deliberately inactive programme records. */
export function checkCollegeProgrammeRelations(collegeId: string): Promise<boolean | null> {
    return hasStoredCollegeCourseRelations(collegeId);
}

const loadCollegeExamLinks = cached((examIds: string[]) => listExamLinksByIds(examIds), ['college-detail-exam-links-v2-published-targets'], {
    tags: [CACHE_TAGS.exams], revalidate: CACHE_TTL.long,
});

export function getCollegeExamLinks(examIds: string[]) {
    return examIds.length ? loadCollegeExamLinks(examIds) : Promise.resolve([]);
}

export const getCollegeOverviewLists = cached(
    async (college: Pick<CollegeDoc, '_id' | 'name' | 'state' | 'categories'>) => {
        const collegeId = String(college._id);
        const [reviews, similar, rankings] = await Promise.all([
            listCollegeReviewPreviews(collegeId),
            listSimilarColleges(college, 5),
            listCollegeRankings(collegeId, college.name),
        ]);
        return toPlain({ reviews, similar, rankings });
    },
    ['college-overview-lists-v3-ranking-evidence'],
    { tags: [CACHE_TAGS.colleges, CACHE_TAGS.reviews], revalidate: CACHE_TTL.long },
);

export async function countCollegesForFilter(filters: CollegeListFilters): Promise<number> {
    if(filters.courseId) return (await listColleges({...filters,page:1,pageSize:1})).total;
    return countColleges(buildCollegeFilter(filters));
}

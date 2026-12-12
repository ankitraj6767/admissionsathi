import 'server-only';
import { cache } from 'react';
import { managementCollegeExam } from '@/config/management-exam-colleges';
import {
    aggregateCollegeOwnershipCounts,
    buildCollegeFilter,
    countColleges,
    getCollegeBySlug,
    getCollegeBySlugHistory,
    listColleges,
    listCollegeCourses,
    listCollegeRankings,
    listSimilarColleges,
    type CollegeListFilters,
} from '@/db/repositories/college.repository';
import { aggregateCollegeRating, listCollegeReviewPreviews } from '@/db/repositories/content.repository';
import {
    findCourseIdBySlug,
    getCourseCategoryBySlug,
    listCourseCategories,
} from '@/db/repositories/course.repository';
import { findExamIdBySlug, listExamLinksByIds, listPublishedExamOptions } from '@/db/repositories/exam.repository';
import { getCityBySlug, getStateBySlug, listCities, listStates } from '@/db/repositories/geo.repository';
import { toPlain } from '@/db/repositories/base.repository';
import {
    ACCREDITATIONS,
    APPROVAL_BODIES,
    OWNERSHIP_TYPES,
    STUDY_MODES,
} from '@/config/constants';
import { CACHE_TAGS, CACHE_TTL, cached, cachePublicFirstPage, reviveDates } from '@/lib/cache';
import type { FilterGroup } from '@/components/shared/filter-panel';
import type { CollegeDoc } from '@/db/models/college.model';
import type { Paginated, SortOption } from '@/types/common';

export const COLLEGE_SORTS: SortOption[] = [
    { label: 'Relevance', value: 'relevance' },
    { label: 'Ranking', value: 'ranking' },
    { label: 'Rating', value: 'rating' },
    { label: 'Fees: low to high', value: 'fee-low' },
    { label: 'Fees: high to low', value: 'fee-high' },
    { label: 'Placement', value: 'placement' },
    { label: 'Name A–Z', value: 'name-asc' },
];

export interface CollegeSearchParams {
    q?: string;
    state?: string;
    city?: string;
    course?: string;
    category?: string;
    exam?: string;
    ownership?: string;
    approval?: string;
    accreditation?: string;
    ranking?: string;
    feeMax?: string;
    mode?: string;
    rating?: string;
    hostel?: string;
    placement?: string;
    sort?: string;
    page?: string;
}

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
    params: CollegeSearchParams,
    overrides: Partial<CollegeListFilters> = {},
    facets?: Pick<Awaited<ReturnType<typeof getCollegeFacets>>, 'states' | 'cities' | 'categories'>,
): Promise<CollegeListFilters> {
    const [stateId, cityId, courseId, categoryId, examId] = await Promise.all([
        overrides.stateId ?? resolveFacetId(params.state, facets?.states, getStateBySlug),
        overrides.cityId ?? resolveFacetId(params.city, facets?.cities, getCityBySlug),
        params.course && !overrides.courseId ? findCourseIdBySlug(params.course) : null,
        overrides.categoryId ?? resolveFacetId(params.category, facets?.categories, getCourseCategoryBySlug),
        params.exam && !overrides.examId ? findExamIdBySlug(params.exam) : null,
    ]);

    const numeric = (value?: string) => {
        const n = Number(value);
        return Number.isFinite(n) && n > 0 ? n : undefined;
    };

    return {
        q: params.q?.slice(0, 80),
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
        rankingMax: numeric(params.ranking),
        feeMax: numeric(params.feeMax),
        studyMode: params.mode && (STUDY_MODES as readonly string[]).includes(params.mode) ? params.mode : undefined,
        ratingMin: numeric(params.rating),
        hostel: params.hostel === 'true' || params.hostel === '1',
        placementMin: numeric(params.placement),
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
    cityName: 1,
    stateName: 1,
    ownership: 1,
    establishedYear: 1,
    approvals: 1,
    accreditation: 1,
    'feeRange.min': 1,
    'rating.overall': 1,
    'rating.count': 1,
    'ranking.nirfOverall': 1,
    'placement.averagePackage': 1,
    'placement.placementPercentage': 1,
    isFeatured: 1,
    isVerified: 1,
} as const;

export const searchColleges = cachePublicFirstPage(
    async (filters: CollegeListFilters): Promise<Paginated<CollegeDoc>> =>
        toPlain(await listColleges(filters, COLLEGE_DIRECTORY_PROJECTION)),
    'college-directory-search',
    { tags: [CACHE_TAGS.colleges], revalidate: CACHE_TTL.medium, firstPage: { page: 1, pageSize: 12 }, defaultSort: 'relevance', emptyFilters: ['ownership', 'approval', 'accreditation', 'hostel'] },
);

/** Facet counts for the filter panel, computed from the current filter set. */
export const getCollegeFacets = cache(cached(
    async () => {
        const [ownershipRows, states, cities, categories, exams] = await Promise.all([
            aggregateCollegeOwnershipCounts(),
            listStates({ limit: 40 }),
            listCities({ limit: 40 }),
            listCourseCategories({ limit: 12 }),
            listPublishedExamOptions({ limit: 20, sort: { displayOrder: 1 } }),
        ]);

        return {
            ownership: ownershipRows.map((r) => ({ label: r._id, value: r._id, count: r.count })),
            states: states
                .filter((s) => s.collegeCount > 0)
                .map((s) => ({ id: String(s._id), label: s.name, value: s.slug, count: s.collegeCount })),
            cities: cities
                .filter((c) => c.collegeCount > 0)
                .map((c) => ({ id: String(c._id), label: c.name, value: c.slug, count: c.collegeCount })),
            categories: categories.map((c) => ({ id: String(c._id), label: c.name, value: c.slug, count: c.collegeCount })),
            exams: exams.map((e) => ({ label: e.shortName, value: e.slug })),
        };
    },
    ['college-facets'],
    { tags: [CACHE_TAGS.colleges, CACHE_TAGS.geo, CACHE_TAGS.courseCategories, CACHE_TAGS.exams], revalidate: CACHE_TTL.long },
));

export async function buildCollegeFilterGroups(): Promise<FilterGroup[]> {
    const facets = await getCollegeFacets();
    const option = ({ label, value, count }: { label: string; value: string; count: number }) => ({ label, value, count });

    return [
        { key: 'ownership', label: 'Ownership', type: 'checkbox', options: facets.ownership },
        { key: 'state', label: 'State', type: 'select', options: facets.states.map(option) },
        { key: 'city', label: 'City', type: 'select', options: facets.cities.map(option) },
        { key: 'category', label: 'Stream', type: 'checkbox', options: facets.categories.map(option) },
        {
            key: 'approval',
            label: 'Approvals',
            type: 'checkbox',
            options: APPROVAL_BODIES.map((a) => ({ label: a, value: a })),
        },
        {
            key: 'accreditation',
            label: 'Accreditation',
            type: 'checkbox',
            options: ACCREDITATIONS.map((a) => ({ label: a, value: a })),
        },
        {
            key: 'exam',
            label: 'Exam accepted',
            type: 'select',
            options: facets.exams.map((e) => ({ label: e.label, value: e.value })),
        },
        {
            key: 'mode',
            label: 'Study mode',
            type: 'radio',
            options: STUDY_MODES.map((m) => ({ label: m, value: m })),
        },
        {
            key: 'ranking',
            label: 'NIRF rank within',
            type: 'select',
            options: [
                { label: 'Top 25', value: '25' },
                { label: 'Top 50', value: '50' },
                { label: 'Top 100', value: '100' },
                { label: 'Top 200', value: '200' },
            ],
        },
        {
            key: 'rating',
            label: 'Minimum rating',
            type: 'radio',
            options: [
                { label: '4.5 and above', value: '4.5' },
                { label: '4.0 and above', value: '4' },
                { label: '3.5 and above', value: '3.5' },
            ],
        },
        {
            key: 'feeMax',
            label: 'Maximum annual fee (₹)',
            type: 'select',
            options: [
                { label: 'Under ₹50,000', value: '50000' },
                { label: 'Under ₹1 Lakh', value: '100000' },
                { label: 'Under ₹2 Lakh', value: '200000' },
                { label: 'Under ₹5 Lakh', value: '500000' },
                { label: 'Under ₹10 Lakh', value: '1000000' },
            ],
        },
        {
            key: 'placement',
            label: 'Placement rate',
            type: 'radio',
            options: [
                { label: '90% and above', value: '90' },
                { label: '80% and above', value: '80' },
                { label: '70% and above', value: '70' },
            ],
        },
        { key: 'hostel', label: 'Hostel', type: 'radio', options: [{ label: 'Hostel available', value: 'true' }] },
    ];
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
    ['college-detail-core'],
    { tags: [CACHE_TAGS.colleges, CACHE_TAGS.reviews], revalidate: CACHE_TTL.long },
);

export const getCollegeDetail = cache(async (slug: string) =>
    reviveDates(await loadCollegeDetail(slug)),
);

export const getCollegeDetailCourses = cached(
    async (collegeId: string) => toPlain(await listCollegeCourses(collegeId)),
    ['college-detail-courses'],
    { tags: [CACHE_TAGS.colleges], revalidate: CACHE_TTL.long },
);

const loadCollegeExamLinks = cached((examIds: string[]) => listExamLinksByIds(examIds), ['college-detail-exam-links'], {
    tags: [CACHE_TAGS.exams], revalidate: CACHE_TTL.long,
});

export function getCollegeExamLinks(examIds: string[]) {
    return examIds.length ? loadCollegeExamLinks(examIds) : Promise.resolve([]);
}

export const getCollegeOverviewLists = cached(
    async (college: Pick<CollegeDoc, '_id' | 'state' | 'categories'>) => {
        const collegeId = String(college._id);
        const [reviews, similar, rankings] = await Promise.all([
            listCollegeReviewPreviews(collegeId),
            listSimilarColleges(college, 5),
            listCollegeRankings(collegeId),
        ]);
        return toPlain({ reviews, similar, rankings });
    },
    ['college-overview-lists'],
    { tags: [CACHE_TAGS.colleges, CACHE_TAGS.reviews], revalidate: CACHE_TTL.long },
);

export async function countCollegesForFilter(filters: CollegeListFilters): Promise<number> {
    return countColleges(buildCollegeFilter(filters));
}

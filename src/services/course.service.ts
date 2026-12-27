import 'server-only';
import { cache } from 'react';
import {
    getCourseBySlug,
    getPublishedCourseSummary,
    getCourseBySlugHistory,
    getCourseSectionBySlug,
    type CourseSection,
    getCourseCategoryBySlug,
    listCourses,
    listRelatedCourses,
    listSpecializations,
    type CourseListFilters,
} from '@/db/repositories/course.repository';
import { listHomeCategoryCards } from '@/db/repositories/home-card.repository';
import { listCourseCollegeFeeOptions } from '@/db/repositories/college.repository';
import { listDegreeFamilyDirectoryCounts, directoryMembershipVersion, type DegreeFamilyDirectoryCount } from '@/db/repositories/course-directory-membership.repository';
import { degreeFamilyRoot } from '@/lib/course-degree-family';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';
import { listArticlesForEntity } from '@/db/repositories/content.repository';
import { findExamIdBySlug, listPublishedExamOptions } from '@/db/repositories/exam.repository';
import { toPlain } from '@/db/repositories/base.repository';
import { courseNumericFilter, invalidCourseFilterKeys, normalizeCourseSearchParams, type CourseSearchParams } from '@/lib/course-directory-query';
export type { CourseSearchParams } from '@/lib/course-directory-query';
import { COURSE_LEVELS, STUDY_MODES } from '@/config/constants';
import { CACHE_TAGS, CACHE_TTL, cached, cachePublicFirstPage, reviveDates } from '@/lib/cache';
import type { FilterGroup } from '@/components/shared/filter-panel';
import type { CourseDoc } from '@/db/models/course.model';
import type { Paginated, SortOption } from '@/types/common';

export const COURSE_SORTS: SortOption[] = [
    { label: 'Recommended (catalogue)', value: 'default' },
    { label: 'Stored college count', value: 'colleges' },
    { label: 'Recorded fee: low to high', value: 'fee-low' },
    { label: 'Recorded fee: high to low', value: 'fee-high' },
    { label: 'Name A–Z', value: 'name-asc' },
];

export async function resolveCourseFilters(
    input: CourseSearchParams,
    overrides: Partial<CourseListFilters> = {},
): Promise<CourseListFilters> {
    const params = normalizeCourseSearchParams(input);
    const invalid = new Set(invalidCourseFilterKeys(params));
    if (overrides.level) invalid.delete('level');
    if (overrides.categoryId) invalid.delete('category');
    if (overrides.examId) invalid.delete('exam');
    const [category, examId] = await Promise.all([
        params.category && !overrides.categoryId && !invalid.has('category') ? getCourseCategoryBySlug(params.category) : null,
        params.exam && !overrides.examId && !invalid.has('exam') ? findExamIdBySlug(params.exam) : null,
    ]);
    const categoryId = overrides.categoryId ?? (category ? String(category._id) : undefined);
    const resolvedExam = overrides.examId ?? examId ?? undefined;
    if (params.category && !categoryId) invalid.add('category');
    if (params.exam && !resolvedExam) invalid.add('exam');
    return {
        q: params.q, categoryId, examId: resolvedExam,
        level: invalid.has('level') ? undefined : params.level,
        studyMode: invalid.has('mode') ? undefined : params.mode,
        durationMax: courseNumericFilter(params.duration,'duration'),
        feeMax: courseNumericFilter(params.feeMax,'fee'),
        sort: params.sort, page: Number(params.page) || 1, pageSize: 12,
        ...(invalid.size ? { unresolvedFilters: [...invalid] } : {}),
        ...overrides,
    };
}

export type CourseDirectoryDoc = CourseDoc & { degreeFamilyMatch?: Omit<DegreeFamilyDirectoryCount,'rootId'> };

const getDirectoryFamilyCounts = cache(cached(
    listDegreeFamilyDirectoryCounts,
    ['degree-family-directory-counts-v1',directoryMembershipVersion],
    { tags: [CACHE_TAGS.courses,CACHE_TAGS.colleges],revalidate:CACHE_TTL.medium },
));

async function addDirectoryFamilyCounts(courses:CourseDoc[]):Promise<CourseDirectoryDoc[]> {
    // One shared bounded aggregate across all reviewed families, irrespective
    // of the number of cards on a directory page. Retain stored exact counts.
    if(!courses.some(course=>!!degreeFamilyRoot(course))) return courses;
    let counts:Awaited<ReturnType<typeof getDirectoryFamilyCounts>>;
    try { counts=await withHealthyReads(()=>getDirectoryFamilyCounts()); }
    catch(error) { if(error instanceof UncacheableRead)return courses;throw error; }
    const byId=new Map(counts.map(row=>[row.rootId,row]));
    return courses.map(course=>{
        const row=degreeFamilyRoot(course)?byId.get(String(course._id)):undefined;
        if(!row)return course;
        const {rootId:_id,...degreeFamilyMatch}=row;
        return {...course,degreeFamilyMatch};
    });
}

export const searchCourses = cachePublicFirstPage(
    async (filters: CourseListFilters): Promise<Paginated<CourseDirectoryDoc>> => {
        const result=await listCourses(filters);
        return toPlain({...result,items:await addDirectoryFamilyCounts(result.items)});
    },
    'course-search-v3-validated-facets-family-counts-'+directoryMembershipVersion,
    { tags: [CACHE_TAGS.courses,CACHE_TAGS.courseCategories,CACHE_TAGS.exams,CACHE_TAGS.colleges], revalidate: CACHE_TTL.medium, firstPage: { page: 1, pageSize: 12 }, defaultSort: 'default' },
);

// Both course directory URLs and scholarship listings use the same summary.
export const readCourseBySlug = cache(cached(
    async (slug: string) => toPlain(await getPublishedCourseSummary(slug)),
    ['published-course-summary-v2-family-level'],
    { tags: [CACHE_TAGS.courses, CACHE_TAGS.colleges], revalidate: CACHE_TTL.medium },
));

export const getCourseCategoryOptions = cache(cached(
    async () => toPlain(await listHomeCategoryCards({ limit: 12 })),
    ['course-category-options-public-card-v2'],
    { tags: [CACHE_TAGS.courseCategories], revalidate: CACHE_TTL.long },
));

export const buildCourseFilterGroups = cached(
    async (): Promise<FilterGroup[]> => {
        const [categories, exams] = await Promise.all([
            getCourseCategoryOptions(),
            listPublishedExamOptions({ limit: 20 }),
        ]);

        return [
            {
                key: 'category',
                label: 'Stream',
                type: 'radio',
                options: categories.map((c) => ({ label: c.name, value: c.slug })),
            },
            {
                key: 'level',
                label: 'Level',
                type: 'radio',
                options: COURSE_LEVELS.map((l) => ({ label: l, value: l })),
            },
            {
                key: 'mode',
                label: 'Recorded study mode',
                type: 'radio',
                options: STUDY_MODES.map((m) => ({ label: m, value: m })),
            },
            {
                key: 'duration',
                label: 'Recorded maximum duration',
                type: 'select',
                options: [
                    { label: 'Up to 1 year', value: '12' },
                    { label: 'Up to 2 years', value: '24' },
                    { label: 'Up to 3 years', value: '36' },
                    { label: 'Up to 4 years', value: '48' },
                    { label: 'Up to 5 years', value: '60' },
                ],
            },
            {
                key: 'exam',
                label: 'Exam linked in catalogue',
                type: 'select',
                options: exams.map((e) => ({ label: e.shortName, value: e.slug })),
            },
            {
                key: 'feeMax',
                label: 'Recorded fee from (₹)',
                type: 'select',
                options: [
                    { label: '₹0 recorded', value: '0' },
                    { label: 'Up to ₹50,000', value: '50000' },
                    { label: 'Up to ₹1 Lakh', value: '100000' },
                    { label: 'Up to ₹3 Lakh', value: '300000' },
                    { label: 'Up to ₹10 Lakh', value: '1000000' },
                ],
            },
        ];
    },
    ['course-filter-groups-v2-recorded'],
    { tags: [CACHE_TAGS.courses, CACHE_TAGS.courseCategories, CACHE_TAGS.exams], revalidate: CACHE_TTL.long },
);

// Metadata and the section body share a single read. Only the overview
// displays the full set of related courses, colleges, articles and exams.
export const getCourseSection = cache(cached(
    async (slug: string, section: CourseSection) => {
        const course = await getCourseSectionBySlug(slug, section);
        if (!course) {
            const legacy = await getCourseBySlugHistory(slug);
            return legacy ? { redirectTo: legacy.slug } : null;
        }
        const id = String(course._id);
        return toPlain({
            course,
            specializations: section === 'specializations' ? await listSpecializations(id) : [],
            colleges: section === 'fees' || section === 'admission' || section === 'syllabus'
                ? await listCourseCollegeFeeOptions(id, { curriculum: section === 'syllabus' }) : [],
        });
    },
    ['course-section-programme-sources-v8-ncahp-advisory-context'],
    { tags: [CACHE_TAGS.courses, CACHE_TAGS.colleges, CACHE_TAGS.exams], revalidate: CACHE_TTL.long },
));

const loadCourseDetail = cached(
    async (slug: string) => {
        const course = await getCourseBySlug(slug, { populateCategory: false });
        if (!course) {
            const legacy = await getCourseBySlugHistory(slug);
            return legacy ? { redirectTo: legacy.slug as string } : null;
        }

        const [specializations, colleges, related, articles] = await Promise.all([
            listSpecializations(String(course._id)),
            listCourseCollegeFeeOptions(String(course._id)),
            listRelatedCourses(course, 6),
            listArticlesForEntity('relatedCourses', String(course._id), 4),
        ]);

        const counted=await addDirectoryFamilyCounts([course,...related]);
        return toPlain({ course:counted[0]!, specializations, colleges, related:counted.slice(1), articles });
    },
    ['course-detail-programme-sources-v6-family-counts',directoryMembershipVersion],
    { tags: [CACHE_TAGS.courses, CACHE_TAGS.colleges, CACHE_TAGS.articles, CACHE_TAGS.exams], revalidate: CACHE_TTL.long },
);

export const getCourseDetail = cache(async (slug: string) =>
    reviveDates(await loadCourseDetail(slug)),
);

const loadCategoryDetail = cached(async (slug: string) => {
    const category = await getCourseCategoryBySlug(slug);
    if (!category) return null;
    const courses = await listCourses({ categoryId: String(category._id), pageSize: 24 });
    return toPlain({ category, courses:{...courses,items:await addDirectoryFamilyCounts(courses.items)} });
}, ['course-category-detail-v2-family-counts',directoryMembershipVersion], {
    tags: [CACHE_TAGS.courseCategories, CACHE_TAGS.courses,CACHE_TAGS.colleges],
    revalidate: CACHE_TTL.medium,
});

export const getCategoryDetail = cache(async (slug: string) => loadCategoryDetail(slug));

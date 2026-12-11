import 'server-only';
import { cache } from 'react';
import { managementCollegeExam } from '@/config/management-exam-colleges';
import { isCat2026SamplePaper } from '@/config/cat-2026-sample-paper';
import {
    getExamBySlug,
    listExamDates,
    listExams,
    type ExamListFilters,
} from '@/db/repositories/exam.repository';
import { listColleges } from '@/db/repositories/college.repository';
import { listArticlesForEntity, listResourcesForExam } from '@/db/repositories/content.repository';
import { listPredictors } from '@/db/repositories/predictor.repository';
import { toPlain } from '@/db/repositories/base.repository';
import { EXAM_CATEGORIES, EXAM_LEVELS, EXAM_MODES } from '@/config/constants';
import { CACHE_TAGS, CACHE_TTL, cached, cachePublicFirstPage, reviveDates } from '@/lib/cache';
import type { FilterGroup } from '@/components/shared/filter-panel';
import type { ExamDoc } from '@/db/models/exam.model';
import type { Paginated, SortOption } from '@/types/common';

export const EXAM_SORTS: SortOption[] = [
    { label: 'Recommended', value: 'default' },
    { label: 'Upcoming first', value: 'upcoming' },
    { label: 'Most viewed', value: 'popular' },
    { label: 'Name A–Z', value: 'name-asc' },
];

export interface ExamSearchParams {
    q?: string;
    category?: string;
    level?: string;
    mode?: string;
    year?: string;
    sort?: string;
    page?: string;
}

export function resolveExamFilters(params: ExamSearchParams): ExamListFilters {
    return {
        q: params.q?.slice(0, 80),
        category:
            params.category && (EXAM_CATEGORIES as readonly string[]).includes(params.category)
                ? params.category
                : undefined,
        level: params.level && (EXAM_LEVELS as readonly string[]).includes(params.level) ? params.level : undefined,
        mode: params.mode && (EXAM_MODES as readonly string[]).includes(params.mode) ? params.mode : undefined,
        year: Number(params.year) || undefined,
        sort: params.sort,
        page: Number(params.page) || 1,
        pageSize: 12,
    };
}

export const searchExams = cachePublicFirstPage(
    async (filters: ExamListFilters): Promise<Paginated<ExamDoc>> => toPlain(await listExams(filters)),
    'exam-search',
    { tags: [CACHE_TAGS.exams], revalidate: CACHE_TTL.medium, firstPage: { page: 1, pageSize: 12 }, defaultSort: 'default' },
);

export const buildExamFilterGroups = cached(
    async (): Promise<FilterGroup[]> => [
        {
            key: 'category',
            label: 'Category',
            type: 'radio',
            options: EXAM_CATEGORIES.map((c) => ({ label: c, value: c })),
        },
        { key: 'level', label: 'Level', type: 'checkbox', options: EXAM_LEVELS.map((l) => ({ label: l, value: l })) },
        { key: 'mode', label: 'Mode', type: 'radio', options: EXAM_MODES.map((m) => ({ label: m, value: m })) },
    ],
    ['exam-filter-groups'],
    { tags: [CACHE_TAGS.exams], revalidate: CACHE_TTL.day },
);

const loadExam = cached(async (slug: string) => toPlain(await getExamBySlug(slug, { populateRelatedCourses: false })),
    ['exam-detail-core'], { tags: [CACHE_TAGS.exams], revalidate: CACHE_TTL.examDetail });
const getExamCore = cache(async (slug: string) => reviveDates(await loadExam(slug)));

const loadDates = cached(async (examId: string) => toPlain(await listExamDates(examId)),
    ['exam-detail-dates'], { tags: [CACHE_TAGS.exams], revalidate: CACHE_TTL.examDetail });
const loadPapers = cached(async (examId: string) =>
    toPlain((await listResourcesForExam(examId, 'previous_year_paper', 6)).filter((paper) => !isCat2026SamplePaper(paper))),
    ['exam-detail-papers'], { tags: [CACHE_TAGS.exams, CACHE_TAGS.resources], revalidate: CACHE_TTL.examDetail });
const loadMocks = cached(async (examId: string) => toPlain(await listResourcesForExam(examId, 'mock_test', 4)),
    ['exam-detail-mocks'], { tags: [CACHE_TAGS.exams, CACHE_TAGS.resources], revalidate: CACHE_TTL.examDetail });

const loadOverviewLists = cached(async (examId: string, slug: string, shortName: string) => {
    const [colleges, articles, predictors] = await Promise.all([
        listColleges({ examId, excludeManagementDemo: managementCollegeExam(slug), pageSize: 10, sort: 'ranking' }),
        listArticlesForEntity('relatedExams', examId, 4),
        listPredictors({ limit: 24 }),
    ]);
    return toPlain({
        colleges,
        articles,
        predictors: predictors.filter((p) => p.examShortName === shortName || String(p.exam) === examId),
    });
}, ['exam-detail-overview-lists'], {
    tags: [CACHE_TAGS.exams, CACHE_TAGS.colleges, CACHE_TAGS.articles, CACHE_TAGS.predictors],
    revalidate: CACHE_TTL.examDetail,
});

const emptyColleges = { items: [], total: 0, page: 1, pageSize: 10, totalPages: 1, hasNext: false, hasPrev: false };

/** Only load the related records that this page has room to render. */
export const getExamDetail = cache(async (slug: string, view: 'overview' | 'dates' | 'papers' | 'core' = 'overview') => {
    const exam = await getExamCore(slug);
    if (!exam) return null;
    const id = String(exam._id);
    const [dates, papers, mocks, overview] = await Promise.all([
        view === 'overview' || view === 'dates' ? loadDates(id) : [],
        view === 'overview' || view === 'papers' ? loadPapers(id) : [],
        view === 'papers' ? loadMocks(id) : [],
        view === 'overview' ? loadOverviewLists(id, exam.slug, exam.shortName) : null,
    ]);
    const lists = reviveDates(overview);
    return {
        exam,
        dates: reviveDates(dates),
        papers: reviveDates(papers),
        mocks: reviveDates(mocks),
        colleges: lists?.colleges ?? emptyColleges,
        articles: lists?.articles ?? [],
        predictors: lists?.predictors ?? [],
    };
});

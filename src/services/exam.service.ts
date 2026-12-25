import 'server-only';
import { cache } from 'react';
import { managementCollegeExam } from '@/config/management-exam-colleges';
import {
    getExamBySlug,
    listExamDates,
    listExams,
    listPublishedExamYears,
    type ExamListFilters,
} from '@/db/repositories/exam.repository';
import { listRankedCollegeLinks } from '@/db/repositories/college.repository';
import { listArticlesForEntity, listResourcesForExam } from '@/db/repositories/content.repository';
import { listPredictors } from '@/db/repositories/predictor.repository';
import { examCycleYear, invalidExamFilterKeys, normalizeExamSearchParams, type ExamSearchParams } from '@/lib/exam-directory-query';
export type { ExamSearchParams } from '@/lib/exam-directory-query';
import { toPlain } from '@/db/repositories/base.repository';
import { EXAM_CATEGORIES, EXAM_LEVELS, EXAM_MODES } from '@/config/constants';
import { CACHE_TAGS, CACHE_TTL, cached, cachePublicFirstPage, reviveDates } from '@/lib/cache';
import type { FilterGroup } from '@/components/shared/filter-panel';
import type { ExamDoc } from '@/db/models/exam.model';
import type { Paginated, SortOption } from '@/types/common';

export const EXAM_SORTS: SortOption[] = [
    { label: 'Recommended (catalogue)', value: 'default' },
    { label: 'Recorded catalogue start date', value: 'upcoming' },
    { label: 'Recorded views', value: 'popular' },
    { label: 'Name A–Z', value: 'name-asc' },
];

export function resolveExamFilters(input: ExamSearchParams): ExamListFilters {
    const params=normalizeExamSearchParams(input);
    const invalid=invalidExamFilterKeys(params);
    return {
        q:params.q,
        category:invalid.includes('category')?undefined:params.category,
        level:invalid.includes('level')?undefined:params.level,
        mode:invalid.includes('mode')?undefined:params.mode,
        year:examCycleYear(params.year),
        sort:params.sort,page:Number(params.page)||1,pageSize:12,
        ...(invalid.length?{unresolvedFilters:invalid}:{}),
    };
}

export const searchExams = cachePublicFirstPage(
    async (filters: ExamListFilters): Promise<Paginated<ExamDoc>> => toPlain(await listExams(filters)),
    'exam-search-v2-exact-facets',
    { tags: [CACHE_TAGS.exams], revalidate: CACHE_TTL.medium, firstPage: { page: 1, pageSize: 12 }, defaultSort: 'default' },
);

// Enum facets come from code; the cycle selector uses actual published years.
const examFilterGroups: FilterGroup[] = [
    {
        key: 'category',
        label: 'Category',
        type: 'radio',
        options: EXAM_CATEGORIES.map((c) => ({ label: c, value: c })),
    },
    { key: 'level', label: 'Level', type: 'radio', options: EXAM_LEVELS.map((l) => ({ label: l, value: l })) },
    { key: 'mode', label: 'Recorded exam mode', type: 'radio', options: EXAM_MODES.map((m) => ({ label: m, value: m })) },
];

const loadExamYearOptions=cached(async()=>toPlain(await listPublishedExamYears()),['exam-directory-published-years-v1'],{
    tags:[CACHE_TAGS.exams],revalidate:CACHE_TTL.medium,
});
export async function buildExamFilterGroups():Promise<FilterGroup[]> {
    const years=await loadExamYearOptions();
    return [...examFilterGroups,{key:'year',label:'Exam cycle year',type:'select',options:years.map(year=>({label:String(year),value:String(year)}))}];
}

const loadExam = cached(async (slug: string) => toPlain(await getExamBySlug(slug, { populateRelatedCourses: false })),
    ['exam-detail-core'], { tags: [CACHE_TAGS.exams], revalidate: CACHE_TTL.examDetail });
const getExamCore = cache(async (slug: string) => reviveDates(await loadExam(slug)));

const loadDates = cached(async (examId: string, examYear: number) => toPlain(await listExamDates(examId, examYear)),
    ['exam-detail-dates-v3-structured-evidence'], { tags: [CACHE_TAGS.exams], revalidate: CACHE_TTL.examDetail });
const loadPapers = cached(async (examId: string) =>
    toPlain(await listResourcesForExam(examId, 'previous_year_paper', 6)),
    ['exam-detail-papers'], { tags: [CACHE_TAGS.exams, CACHE_TAGS.resources], revalidate: CACHE_TTL.examDetail });
const loadMocks = cached(async (examId: string) => toPlain(await listResourcesForExam(examId, 'mock_test', 4)),
    ['exam-detail-mocks'], { tags: [CACHE_TAGS.exams, CACHE_TAGS.resources], revalidate: CACHE_TTL.examDetail });

const loadOverviewLists = cached(async (examId: string, slug: string, shortName: string) => {
    const [colleges, articles, predictors] = await Promise.all([
        listRankedCollegeLinks({ examId, excludeManagementDemo: managementCollegeExam(slug) }, 10),
        listArticlesForEntity('relatedExams', examId, 4),
        listPredictors({ limit: 24 }),
    ]);
    return toPlain({
        colleges: { items: colleges },
        articles,
        predictors: predictors.filter((p) => p.examShortName === shortName || String(p.exam) === examId),
    });
}, ['exam-detail-overview-lists'], {
    tags: [CACHE_TAGS.exams, CACHE_TAGS.colleges, CACHE_TAGS.articles, CACHE_TAGS.predictors],
    revalidate: CACHE_TTL.examDetail,
});

const emptyColleges = { items: [] };

/** Only load the related records that this page has room to render. */
export const getExamDetail = cache(async (slug: string, view: 'overview' | 'dates' | 'papers' | 'core' = 'overview') => {
    const exam = await getExamCore(slug);
    if (!exam) return null;
    const id = String(exam._id);
    const [dates, papers, mocks, overview] = await Promise.all([
        view === 'overview' || view === 'dates' ? loadDates(id, exam.examYear) : [],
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

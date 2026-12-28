import { Suspense } from 'react';
import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { ExamDirectoryCard } from '@/components/exams/exam-directory-card';
import { PageHeader } from '@/components/shared/page-header';
import { FilterPanel } from '@/components/shared/filter-panel';
import { DirectoryMobileJump } from '@/components/shared/directory-mobile-jump';
import { DirectoryQueryScope } from '@/components/shared/directory-query-scope';
import { DirectoryPaginationPending } from '@/components/shared/directory-pagination-pending';
import { SortSelect } from '@/components/shared/sort-select';
import { Pagination } from '@/components/shared/pagination';
import { SearchBox } from '@/components/search/search-box';
import { ExamDirectoryRecovery, ExamSortNotice } from '@/components/exams/exam-directory-recovery';
import { EXAM_FILTER_LABELS, normalizeExamSearchParams } from '@/lib/exam-directory-query';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';
import {
    EXAM_SORTS,
    buildExamFilterGroups,
    resolveExamFilters,
    searchExams,
    type ExamSearchParams,
} from '@/services/exam.service';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd, buildItemListJsonLd } from '@/lib/seo/json-ld';

export async function generateMetadata({
    searchParams,
}: {
    searchParams: Promise<ExamSearchParams>;
}): Promise<Metadata> {
    const params = normalizeExamSearchParams(await searchParams);
    return buildMetadata({
        title: 'Entrance Exams in India — Dates, Eligibility, Pattern & Results',
        description:
            'Track engineering, medical, management, law and university entrance exams: registration windows, exam dates, eligibility, pattern, syllabus, results and counselling.',
        path: '/exams',
        noIndex: Boolean(params.q),
    });
}

export default async function ExamsPage({
    searchParams,
}: {
    searchParams: Promise<ExamSearchParams>;
}) {
    const params = normalizeExamSearchParams(await searchParams);
    const filters = resolveExamFilters(params);
    async function read<T>(load:()=>Promise<T>):Promise<{data:T;unavailable:boolean}>{
        try{return {data:await withHealthyReads(load),unavailable:false};}
        catch(error){if(!(error instanceof UncacheableRead))throw error;return {data:error.getFallback() as T,unavailable:true};}
    }
    const [resultRead, groupsRead] = await Promise.all([read(()=>searchExams(filters)),read(buildExamFilterGroups)]);
    const result=resultRead.data,filterGroups=groupsRead.data,unresolved=filters.unresolvedFilters??[];
    const outOfRange=!resultRead.unavailable&&result.total>0&&result.page>result.totalPages;

    return (
        <>
            <JsonLd
                data={[
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: 'Exams', href: '/exams' },
                    ]),
                    buildItemListJsonLd(
                        result.items.map((e) => ({ name: e.shortName, url: `/exams/${e.slug}` })),
                        'Entrance exams',
                    ),
                ]}
            />

            <PageHeader
                variant="directory"
                eyebrow="Exam tracker"
                title="Entrance exams"
                description="Registration windows, exam dates, eligibility, pattern, syllabus, cut-off trends and counselling — for published exams. Always confirm dates on the exam authority’s website."
                breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Exams' }]}
            >
                <div className="max-w-2xl">
                    <SearchBox key={params.q ?? ''} initialQuery={params.q ?? ''} searchPath="/exams" directoryParams={{ ...params }} ariaLabel="Search exams" placeholder="Search exams, e.g. JEE Main, NEET, CAT…" types={['exam']} size="md" />
                    <DirectoryMobileJump targetId="exams-directory-controls" />
                </div>
            </PageHeader>

            <div className="shell py-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-navy-100 bg-navy-50 p-3">
                    <p className="min-w-0 text-sm leading-relaxed text-ink-soft">Use the source-linked calendar for upcoming dates. Directory dates may be historical or unverified.</p>
                    <div className="flex flex-wrap gap-2">
                        <Link href="/admission-calendar" className="inline-flex min-h-11 items-center rounded-xl bg-white px-3 text-sm font-bold text-navy-700">Official date calendar →</Link>
                        <Link href="/official-exam-calendar" className="inline-flex min-h-11 items-center rounded-xl bg-white px-3 text-sm font-bold text-navy-700">Source exam dates →</Link>
                        <Link href="/official-exam-catalogue" className="inline-flex min-h-11 items-center rounded-xl bg-white px-3 text-sm font-bold text-navy-700">Official examination catalogue →</Link>
                        <Link href="/official-exam-resources" className="inline-flex min-h-11 items-center rounded-xl bg-white px-3 text-sm font-bold text-navy-700">Official preparation sources →</Link>
                    </div>
                </div>
                {groupsRead.unavailable&&<p role="status" className="mb-3 rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm text-ink">Some exam cycle options could not be loaded. Existing selections can still be removed.</p>}
                <DirectoryQueryScope basePath="/exams">
                <div id="exams-directory-controls" tabIndex={-1} role="group" aria-label="Exam filters and results" className="grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
                    <Suspense><FilterPanel groups={filterGroups} basePath="/exams" contextFilters={Object.entries(EXAM_FILTER_LABELS).filter(([key])=>!!params[key as keyof ExamSearchParams]&&!filterGroups.some(group=>group.key===key)).map(([key,label])=>({key,label}))} className="sticky top-24 self-start" /></Suspense>

                    <section aria-label="Exam directory results" className="min-w-0">
                        <div className="mb-4 flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-panel border border-line bg-white p-3 sm:p-4">
                            <p role="status" className="text-sm text-ink-soft">{resultRead.unavailable?'Exam directory results unavailable or incomplete':unresolved.length?'Resolve unavailable selections':<><span className="font-bold text-ink">{result.total}</span> published exams match</>}</p>
                            <Suspense><SortSelect options={EXAM_SORTS} basePath="/exams" defaultValue="default" descriptionId={params.sort==='upcoming'?'exam-sort-note':undefined}/></Suspense>
                        </div>

                        <ExamSortNotice sort={params.sort}/>
                        <ExamDirectoryRecovery basePath="/exams" params={params} result={result} unavailable={resultRead.unavailable} unresolved={unresolved}/>
                        {result.items.length>0&&!outOfRange&&(!unresolved.length||resultRead.unavailable)&&<ul className="grid min-w-0 gap-3 sm:grid-cols-2">
                            {result.items.map(exam=><li key={String(exam._id)} className="min-w-0"><ExamDirectoryCard exam={exam}/></li>)}
                        </ul>}

                        {!resultRead.unavailable&&!outOfRange&&!unresolved.length&&<DirectoryPaginationPending basePath="/exams"><Pagination
                            className="mt-6"
                            basePath="/exams"
                            params={params as Record<string, string | undefined>}
                            page={result.page}
                            totalPages={result.totalPages}
                            total={result.total}
                            pageSize={result.pageSize}
                        /></DirectoryPaginationPending>}
                    </section>
                </div>
                </DirectoryQueryScope>
            </div>
        </>
    );
}

import { Suspense } from 'react';
import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { ExamDirectoryCard } from '@/components/exams/exam-directory-card';
import { PageHeader } from '@/components/shared/page-header';
import { FilterPanel } from '@/components/shared/filter-panel';
import { SortSelect } from '@/components/shared/sort-select';
import { Pagination } from '@/components/shared/pagination';
import { SearchBox } from '@/components/search/search-box';
import { EmptyState } from '@/components/ui/primitives';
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
    const params = await searchParams;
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
    const params = await searchParams;
    const filters = resolveExamFilters(params);
    const [result, filterGroups] = await Promise.all([searchExams(filters), buildExamFilterGroups()]);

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
                </div>
            </PageHeader>

            <div className="shell py-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-navy-100 bg-navy-50 p-3">
                    <p className="min-w-0 text-sm leading-relaxed text-ink-soft">Use the source-linked calendar for upcoming dates. Directory dates may be historical or unverified.</p>
                    <Link href="/admission-calendar" className="inline-flex min-h-11 items-center rounded-xl bg-white px-3 text-sm font-bold text-navy-700">Official date calendar →</Link>
                </div>
                <div className="grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
                    <Suspense><FilterPanel groups={filterGroups.map((group) => ({ ...group, type: group.key === 'level' ? 'radio' : group.type }))} basePath="/exams" contextFilters={[{ key: 'year', label: 'Exam year' }]} className="sticky top-24 self-start" /></Suspense>

                    <div>
                        <div className="mb-4 flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-panel border border-line bg-white p-3 sm:p-4">
                            <p className="text-sm text-ink-soft">
                                <span className="font-bold text-ink">{result.total}</span> exams tracked
                            </p>
                            <Suspense><SortSelect options={EXAM_SORTS} basePath="/exams" defaultValue="default" /></Suspense>
                        </div>

                        {result.items.length === 0 ? (
                            <EmptyState icon="FileText" title="No exams match these filters" description="Try a different keyword or remove a filter. An empty result does not mean that an exam is unavailable." action={<Link href="/exams" className="inline-flex min-h-11 items-center rounded-xl bg-navy px-4 text-sm font-bold text-white">Reset filters</Link>} />
                        ) : (
                            <ul className="grid gap-3 sm:grid-cols-2">
                                {result.items.map((exam) => <li key={String(exam._id)} className="min-w-0"><ExamDirectoryCard exam={exam} /></li>)}
                            </ul>
                        )}

                        <Pagination
                            className="mt-6"
                            basePath="/exams"
                            params={params as Record<string, string | undefined>}
                            page={result.page}
                            totalPages={result.totalPages}
                            total={result.total}
                            pageSize={result.pageSize}
                        />
                    </div>
                </div>
            </div>
        </>
    );
}

import type { Metadata } from 'next';
import { ManagementCollegeSource } from '@/components/exams/management-college-source';
import { managementCollegeExam } from '@/config/management-exam-colleges';
import { Suspense } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { FilterPanel } from '@/components/shared/filter-panel';
import { SortSelect } from '@/components/shared/sort-select';
import { Pagination } from '@/components/shared/pagination';
import { CollegeCard, toCollegeCard } from '@/components/colleges/college-card';
import { CardSkeleton, Chip, EmptyState } from '@/components/ui/primitives';
import { isLawCollegeExam, law2027CollegeExam } from '@/config/law-2027-colleges';
import { Law2027CollegeLinks } from '@/components/exams/law-2027-college-links';
import { getExamBySlug } from '@/db/repositories/exam.repository';
import { SearchBox } from '@/components/search/search-box';
import {
    COLLEGE_SORTS,
    buildCollegeFilterGroups,
    getCollegeFacets,
    resolveCollegeFilters,
    searchColleges,
    type CollegeSearchParams,
} from '@/services/college.service';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd, buildItemListJsonLd } from '@/lib/seo/json-ld';

export async function generateMetadata({
    searchParams,
}: {
    searchParams: Promise<CollegeSearchParams>;
}): Promise<Metadata> {
    const params = await searchParams;
    const page = Number(params.page) || 1;

    return buildMetadata({
        title:
            page > 1
                ? `Colleges in India — Page ${page}`
                : 'Colleges in India — Fees, Ranking, Placements & Admission',
        description:
            'Browse published college listings across India. Filter by course, state, city, ownership, fees, accreditation, ranking and placement record, then compare shortlists side by side.',
        path: '/colleges',
        noIndex: Boolean(params.q),
    });
}

export default async function CollegesPage({
    searchParams,
}: {
    searchParams: Promise<CollegeSearchParams>;
}) {
    const params = await searchParams;
    const managementExam = managementCollegeExam(params.exam);
    const facetsPromise = getCollegeFacets();
    const loadResults = async () => {
        const exam = isLawCollegeExam(params.exam) ? await getExamBySlug(params.exam, { populateRelatedCourses: false }) : null;
        const lawColleges = exam ? law2027CollegeExam(exam.slug, exam.examYear) : null;
        const references = params.state || params.city || params.category ? await facetsPromise : undefined;
        const filters = lawColleges && exam
            ? await resolveCollegeFilters({ ...params, exam: undefined }, { examId: String(exam._id), excludeLaw2027Demo: true }, references)
            : await resolveCollegeFilters(params, {}, references);
        return { result: await searchColleges(filters), lawColleges };
    };
    const [{ result, lawColleges }, filterGroups, facets] = await Promise.all([
        loadResults(),
        buildCollegeFilterGroups(),
        facetsPromise,
    ]);
    const directoryOnly = Boolean(lawColleges || managementExam);
    // Category is one slug in resolveCollegeFilters; a comma-separated selection never matches.
    const shownFilterGroups = filterGroups.map((group) => ({
        ...group,
        type: group.key === 'category' ? 'radio' as const : group.type,
        options: directoryOnly ? group.options?.map((option) => ({ ...option, count: undefined })) : group.options,
    }));
    const cards = result.items.map(toCollegeCard);

    return (
        <>
            <JsonLd
                data={[
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: 'Colleges', href: '/colleges' },
                    ]),
                    buildItemListJsonLd(
                        cards.map((c) => ({ name: c.name, url: `/colleges/${c.slug}` })),
                        'Colleges in India',
                    ),
                ]}
            />

            <PageHeader
                variant="directory"
                eyebrow="College discovery"
                title="Find the right college"
                description="Compare colleges across India on fees, ranking, accreditation, placements and student reviews. Explore the available course, cutoff and admission information for each published listing."
                breadcrumbs={[
                    { label: 'Home', href: '/' },
                    { label: 'Colleges' },
                ]}
            >
                <div className="max-w-2xl">
                    <SearchBox
                        key={params.q ?? ''}
                        initialQuery={params.q ?? ''}
                        searchPath="/colleges"
                        directoryParams={{ ...params }}
                        ariaLabel="Search colleges"
                        placeholder="Search colleges by name, city or state…"
                        types={['college', 'city', 'state']}
                        size="md"
                    />
                </div>
            </PageHeader>

            <div className="shell py-6">
                <p className="mb-4 rounded-xl border border-navy-100 bg-navy-50/70 px-4 py-3 text-sm leading-relaxed text-navy-800">Compare published information, but verify fees, cutoffs and recognition with the institution or official authority before applying. Unavailable information is not evidence of a lower quality college.</p>
                {lawColleges ? <div className="mb-4"><Law2027CollegeLinks exam={lawColleges} /></div> : null}
                {managementExam ? <div className="mb-4"><ManagementCollegeSource exam={managementExam} /></div> : null}
                <div className="mb-4 flex flex-wrap gap-1.5">
                    {facets.categories.slice(0, 8).map((category) => (
                        <Chip key={category.value} href={`/colleges?category=${encodeURIComponent(category.value)}`}>
                            {category.label}
                            {!directoryOnly ? <span className="text-ink-soft">{category.count}</span> : null}
                        </Chip>
                    ))}
                </div>

                <div className="grid gap-5 lg:grid-cols-[262px_minmax(0,1fr)]">
                    <Suspense><FilterPanel groups={shownFilterGroups} basePath="/colleges" contextFilters={[{ key: 'course', label: 'Course' }]} className="sticky top-24 self-start" /></Suspense>

                    <div>
                        <div className="mb-4 flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-panel border border-line bg-white p-3 sm:p-4">
                            {directoryOnly ? <p className="text-sm text-ink-soft">Directory links</p> : (
                                <p className="text-[13px] text-ink-soft">
                                    <span className="font-bold text-ink">{result.total}</span> colleges found
                                </p>
                            )}
                            <Suspense><SortSelect options={COLLEGE_SORTS} basePath="/colleges" defaultValue="relevance" /></Suspense>
                        </div>

                        <Suspense fallback={<CardSkeleton lines={5} />}>
                            {cards.length === 0 ? (
                                <EmptyState
                                    icon="Building2"
                                    title="No colleges match these filters"
                                    description="Try widening the fee range, removing a filter, or search by college name."
                                    action={
                                        <Link
                                            href="/colleges"
                                            className="inline-flex min-h-11 items-center rounded-xl bg-navy px-4 text-sm font-bold text-white"
                                        >
                                            Reset filters
                                        </Link>
                                    }
                                />
                            ) : (
                                <div className="space-y-3">
                                    {cards.map((college) => (
                                        <CollegeCard key={college.id} college={college} />
                                    ))}
                                </div>
                            )}
                        </Suspense>

                        <Pagination
                            className="mt-6"
                            basePath="/colleges"
                            params={params as Record<string, string | undefined>}
                            page={result.page}
                            totalPages={result.totalPages}
                            total={result.total}
                            pageSize={result.pageSize}
                            showTotal={!directoryOnly}
                        />
                    </div>
                </div>
            </div>
        </>
    );
}

import type { Metadata } from 'next';
import { ManagementCollegeSource } from '@/components/exams/management-college-source';
import { managementCollegeExam } from '@/config/management-exam-colleges';
import { Suspense } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { DirectoryMasthead, DirectoryResultsToolbar } from '@/components/shared/directory-masthead';
import { FilterPanel } from '@/components/shared/filter-panel';
import { DirectoryMobileJump } from '@/components/shared/directory-mobile-jump';
import { DirectoryQueryScope } from '@/components/shared/directory-query-scope';
import { DirectoryPaginationPending } from '@/components/shared/directory-pagination-pending';
import { SortSelect } from '@/components/shared/sort-select';
import { Pagination } from '@/components/shared/pagination';
import { CollegeCard, toCollegeCard } from '@/components/colleges/college-card';
import { CardSkeleton, EmptyState } from '@/components/ui/primitives';
import { isLawCollegeExam, law2027CollegeExam } from '@/config/law-2027-colleges';
import { Law2027CollegeLinks } from '@/components/exams/law-2027-college-links';
import { getExamBySlug } from '@/db/repositories/exam.repository';
import { CollegeFacetShortcuts } from '@/components/colleges/college-facet-shortcuts';
import { COLLEGE_FILTER_LABELS, normalizeCollegeSearchParams } from '@/lib/college-directory-query';
import { directoryHref } from '@/lib/directory-query';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';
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
    const params = normalizeCollegeSearchParams(await searchParams);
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
    const params = normalizeCollegeSearchParams(await searchParams);
    const managementExam = managementCollegeExam(params.exam);
    async function read<T>(load: () => Promise<T>): Promise<{ data: T; unavailable: boolean }> {
        try { return { data: await withHealthyReads(load), unavailable: false }; }
        catch (error) {
            if (!(error instanceof UncacheableRead)) throw error;
            return { data: error.getFallback() as T, unavailable: true };
        }
    }
    const facetsPromise = read(() => getCollegeFacets());
    const loadResults = async () => {
        const exam = isLawCollegeExam(params.exam) ? await getExamBySlug(params.exam, { populateRelatedCourses: false }) : null;
        const lawColleges = exam ? law2027CollegeExam(exam.slug, exam.examYear) : null;
        const facetRead = params.state || params.city || params.category ? await facetsPromise : undefined;
        const references = facetRead?.unavailable ? undefined : facetRead?.data;
        const filters = lawColleges && exam
            ? await resolveCollegeFilters({ ...params, exam: undefined }, { examId: String(exam._id), excludeLaw2027Demo: true }, references)
            : await resolveCollegeFilters(params, {}, references);
        return { result: await searchColleges(filters), lawColleges, unresolved: filters.unresolvedFilters ?? [] };
    };
    const [resultRead, facetsRead] = await Promise.all([read(loadResults), facetsPromise]);
    const { result, lawColleges, unresolved } = resultRead.data;
    const facets = facetsRead.data;
    const filterGroups = await buildCollegeFilterGroups(facets, params);
    const directoryOnly = Boolean(lawColleges || managementExam);
    const shownFilterGroups = filterGroups.map((group) => ({
        ...group,
        type: group.key === 'category' ? 'radio' as const : group.type,
        options: directoryOnly || Boolean(params.course) || facetsRead.unavailable ? group.options?.map((option) => ({ ...option, count: undefined })) : group.options,
    }));
    const unresolvedLabel = unresolved.map((key) => COLLEGE_FILTER_LABELS[key] ?? 'Filter').join(', ');
    const removeUnresolved = directoryHref('/colleges', { ...params }, Object.fromEntries(unresolved.map((key) => [key, undefined])));
    const clearFacets = directoryHref('/colleges', { ...params }, Object.fromEntries(Object.keys(COLLEGE_FILTER_LABELS).map((key) => [key, undefined])));
    const outOfRange = !resultRead.unavailable && result.total > 0 && result.page > result.totalPages;
    const hasFacet = Object.keys(COLLEGE_FILTER_LABELS).some((key) => Boolean(params[key as keyof CollegeSearchParams]));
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

            <DirectoryQueryScope basePath="/colleges">
            <DirectoryMasthead
                section="Colleges"
                eyebrow="College discovery"
                title="Find the right college"
                description="Compare fees, rankings, accreditation, placements and reviews. Explore each published college’s courses, cutoffs and admission information."
            >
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
                <DirectoryMobileJump targetId="colleges-directory-controls" />
            </DirectoryMasthead>

            <div className="shell py-4 sm:py-6">
                <details className="group mb-4 rounded-2xl border border-navy-100 bg-white shadow-xs">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-3 py-2.5 marker:hidden [&::-webkit-details-marker]:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600 sm:px-4">
                        <span className="min-w-0">
                            <span className="block text-sm font-extrabold text-navy-900">Official sources &amp; comparison guidance</span>
                            <span className="mt-0.5 block text-xs leading-relaxed text-ink-soft">Verify fees, cutoffs and recognition before applying.</span>
                        </span>
                        <span aria-hidden="true" className="shrink-0 text-lg text-navy-700 group-open:rotate-180">⌄</span>
                    </summary>
                    <div className="border-t border-line px-3 pb-3 pt-2 text-sm leading-relaxed text-ink-soft sm:px-4">
                        <p>Compare published information, but verify fees, cutoffs and recognition with the institution or official authority before applying. Unavailable information is not evidence of a lower quality college.</p>
                        <Link href="/official-institution-catalogue" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">Browse official UGC institution records</Link> (separate source catalogue).
                    </div>
                </details>
                {params.course ? <p className="mb-4 rounded-xl border border-line bg-white p-3 text-sm text-ink-soft">Course-filter results use matching active programme records and reviewed degree-family source evidence where available. General catalogue facet counts are hidden because they are not specific to this course.</p> : null}
                {lawColleges ? <div className="mb-4"><Law2027CollegeLinks exam={lawColleges} /></div> : null}
                {managementExam ? <div className="mb-4"><ManagementCollegeSource exam={managementExam} /></div> : null}
                {facetsRead.unavailable && <p role="status" className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Filter options are temporarily unavailable. Your existing selections can still be changed or removed.</p>}
                <Suspense><CollegeFacetShortcuts categories={facets.categories.slice(0, 8)} initialParams={params} showCounts={!directoryOnly && !params.course && !facetsRead.unavailable} /></Suspense>
                <div id="colleges-directory-controls" tabIndex={-1} role="group" aria-label="College filters and results" className="grid min-w-0 gap-3 lg:gap-5 lg:grid-cols-[262px_minmax(0,1fr)]">
                    <Suspense><FilterPanel groups={shownFilterGroups} basePath="/colleges" contextFilters={[{ key: 'course', label: 'Course' }, ...Object.entries(COLLEGE_FILTER_LABELS).filter(([key]) => key !== 'course' && !!params[key as keyof CollegeSearchParams] && !shownFilterGroups.some((group) => group.key === key)).map(([key,label]) => ({key,label}))]} className="sticky top-24 self-start" /></Suspense>

                    <section aria-labelledby="college-results-heading" className="min-w-0">
                        <DirectoryResultsToolbar heading="College directory results" headingId="college-results-heading" status={
                            resultRead.unavailable ? <p role="status" className="text-sm font-semibold text-ink-soft">Directory results unavailable{cards.length ? ' or incomplete' : ''}</p> : directoryOnly ? <p role="status" className="text-sm text-ink-soft">Directory links</p> : unresolved.length ? <p role="status" className="text-sm font-semibold text-ink-soft">Resolve unavailable selections</p> : (
                                <p role="status" className="text-sm text-ink-soft"><span className="font-extrabold tabular-nums text-ink">{result.total}</span> published colleges match</p>
                            )
                        }>
                            <Suspense><SortSelect options={COLLEGE_SORTS} basePath="/colleges" defaultValue="relevance" descriptionId={['ranking','fee-low','rating'].includes(params.sort ?? '') ? 'college-sort-note' : undefined} /></Suspense>
                        </DirectoryResultsToolbar>

                        {['ranking','fee-low','rating'].includes(params.sort ?? '') && <p id="college-sort-note" className="mb-3 rounded-xl bg-muted/50 p-3 text-xs leading-relaxed text-ink-soft">{params.sort === 'rating' ? 'This sort uses stored catalogue ratings, which may lag changes in approved student reviews. Cards show the available public approved-review summary.' : 'This sort uses recorded values and missing ranks or fees can appear before recorded ones. Apply the corresponding recorded-rank or fee filter to exclude missing values.'}</p>}
                        {params.rating && params.sort !== 'rating' && <p className="mb-3 rounded-xl bg-muted/50 p-3 text-xs leading-relaxed text-ink-soft">The rating filter uses stored catalogue ratings, which may lag approval or removal of student reviews. Cards show the available public approved-review summary.</p>}
                        {resultRead.unavailable && <div role="alert" className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                            <p className="font-bold">College catalogue could not be fully searched.</p>
                            <p className="mt-1">This is not evidence that no colleges match. Try again shortly.</p>
                            <a href={directoryHref('/colleges', {...params}, { page: params.page })} className="mt-2 inline-flex min-h-11 items-center rounded-lg font-bold underline">Retry this search</a>
                        </div>}
                        <Suspense fallback={<CardSkeleton lines={5} />}>
                            {!resultRead.unavailable && unresolved.length > 0 ? (
                                <EmptyState icon="Building2" title="Some filter selections are unavailable"
                                    description={`We could not resolve: ${unresolvedLabel}. These selections were not silently ignored; remove them to continue with the other filters.`}
                                    action={<Link href={removeUnresolved} className="inline-flex min-h-11 items-center rounded-xl bg-navy px-4 text-sm font-bold text-white">Remove unavailable filters</Link>} />
                            ) : outOfRange ? (
                                <EmptyState icon="Building2" title="This results page is no longer available"
                                    description="There are matching colleges on earlier pages. Your filters are unchanged."
                                    action={<div className="flex flex-wrap justify-center gap-2">
                                        <Link href={directoryHref('/colleges', {...params}, {page:undefined})} className="inline-flex min-h-11 items-center rounded-xl bg-navy px-4 text-sm font-bold text-white">First page</Link>
                                        {result.totalPages > 1 && <Link href={directoryHref('/colleges', {...params}, {page:String(result.totalPages)})} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Last available page</Link>}
                                    </div>} />
                            ) : cards.length === 0 && !resultRead.unavailable ? (
                                <EmptyState
                                    icon="Building2"
                                    title="No colleges match these filters"
                                    description="Try widening your criteria. Filters requiring a recorded fee, rank or placement exclude unknown values; a missing record is not a quality judgement."
                                    action={<div className="flex flex-wrap justify-center gap-2">
                                        {hasFacet && <Link href={clearFacets} className="inline-flex min-h-11 items-center rounded-xl bg-navy px-4 text-sm font-bold text-white">Clear filters, keep keyword</Link>}
                                        {params.q && <Link href={directoryHref('/colleges', {...params}, {q:undefined})} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Remove keyword</Link>}
                                        <Link href="/colleges" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Reset all</Link>
                                        <Link href="/college-match" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Find college matches</Link>
                                    </div>}
                                />
                            ) : (
                                <div className="space-y-4">
                                    {cards.map((college) => (
                                        <CollegeCard key={college.id} college={college} />
                                    ))}
                                </div>
                            )}
                        </Suspense>

                        {!resultRead.unavailable && !outOfRange && !unresolved.length && <DirectoryPaginationPending basePath="/colleges"><Pagination
                            className="mt-6"
                            basePath="/colleges"
                            params={params as Record<string, string | undefined>}
                            page={result.page}
                            totalPages={result.totalPages}
                            total={result.total}
                            pageSize={result.pageSize}
                            showTotal={!directoryOnly}
                        /></DirectoryPaginationPending>}
                    </section>
                </div>
            </div>
            </DirectoryQueryScope>
        </>
    );
}

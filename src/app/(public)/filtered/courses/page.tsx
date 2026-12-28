import { Suspense } from 'react';
import { BookOpenCheck, ChevronDown } from 'lucide-react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import type { Metadata } from 'next';
import { PageHeader } from '@/components/shared/page-header';
import { FilterPanel } from '@/components/shared/filter-panel';
import { DirectoryMobileJump } from '@/components/shared/directory-mobile-jump';
import { DirectoryPaginationPending } from '@/components/shared/directory-pagination-pending';
import { DirectoryQueryScope } from '@/components/shared/directory-query-scope';
import { SortSelect } from '@/components/shared/sort-select';
import { Pagination } from '@/components/shared/pagination';
import { CourseCard, toCourseCard } from '@/components/courses/course-card';
import { SearchBox } from '@/components/search/search-box';
import { CourseStreamShortcuts } from '@/components/courses/course-stream-shortcuts';
import { CourseDirectoryRecovery, CourseSortNotice } from '@/components/courses/course-directory-recovery';
import { COURSE_FILTER_LABELS, normalizeCourseSearchParams } from '@/lib/course-directory-query';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';
import {
    COURSE_SORTS,
    buildCourseFilterGroups,
    getCourseCategoryOptions,
    resolveCourseFilters,
    searchCourses,
    type CourseSearchParams,
} from '@/services/course.service';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd, buildItemListJsonLd } from '@/lib/seo/json-ld';

export async function generateMetadata({
    searchParams,
}: {
    searchParams: Promise<CourseSearchParams>;
}): Promise<Metadata> {
    const params = normalizeCourseSearchParams(await searchParams);
    return buildMetadata({
        title: 'Courses in India — Eligibility, Fees, Duration & Colleges',
        description:
            'Explore undergraduate, postgraduate, diploma and doctoral courses across engineering, medical, management, IT, pharmacy, law, nursing and paramedical streams.',
        path: '/courses',
        noIndex: Boolean(params.q),
    });
}

export default async function CoursesPage({
    searchParams,
}: {
    searchParams: Promise<CourseSearchParams>;
}) {
    const params = normalizeCourseSearchParams(await searchParams);
    async function read<T>(load:()=>Promise<T>):Promise<{data:T;unavailable:boolean}> {
        try{return {data:await withHealthyReads(load),unavailable:false};}
        catch(error){if(!(error instanceof UncacheableRead))throw error;return {data:error.getFallback() as T,unavailable:true};}
    }
    const [resultRead, filtersRead, categoriesRead] = await Promise.all([
        read(async()=>{const filters=await resolveCourseFilters(params);return {result:await searchCourses(filters),unresolved:filters.unresolvedFilters??[]};}),
        read(buildCourseFilterGroups),
        read(getCourseCategoryOptions),
    ]);
    const {result,unresolved}=resultRead.data;
    const filterGroups=filtersRead.data;
    const categories=categoriesRead.data;
    const outOfRange=!resultRead.unavailable&&result.total>0&&result.page>result.totalPages;
    const cards = result.items.map(toCourseCard);

    return (
        <>
            <JsonLd
                data={[
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: 'Courses', href: '/courses' },
                    ]),
                    buildItemListJsonLd(
                        cards.map((c) => ({ name: c.name, url: `/courses/${c.slug}` })),
                        'Courses in India',
                    ),
                ]}
            />

            <DirectoryQueryScope basePath="/courses">
            <PageHeader
                variant="directory"
                eyebrow="Course discovery"
                title="Find the right course"
                description="Compare courses on eligibility, duration, fees, entrance exams, specialisations and career outcomes — then explore colleges that offer them. Confirm current eligibility and fees before applying."
                breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Courses' }]}
            >
                <div className="max-w-2xl">
                    <SearchBox key={params.q ?? ''} initialQuery={params.q ?? ''} searchPath="/courses" directoryParams={{ ...params }} ariaLabel="Search courses" placeholder="Search courses, e.g. B.Tech, MBBS, MBA…" types={['course']} size="md" />
                    <DirectoryMobileJump targetId="courses-directory-controls" />
                </div>
            </PageHeader>

            <div className="shell py-6">
                <p className="mb-4 rounded-xl border border-navy-100 bg-navy-50/70 p-3 text-sm leading-relaxed text-navy-800">Compare recorded course details; institution-specific fees, curriculum and eligibility may differ. Fee filters use recorded INR fee floors, not total course costs.</p>
                <details id="course-source-catalogues" className="group mb-4 min-w-0 rounded-2xl border border-navy-100 bg-card shadow-card">
                    <summary className="flex min-h-11 cursor-pointer list-none items-start gap-3 rounded-2xl p-3 text-left marker:hidden [&::-webkit-details-marker]:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600 sm:p-4">
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-700"><BookOpenCheck aria-hidden="true" className="h-5 w-5"/></span>
                        <span className="min-w-0 flex-1">
                            <span className="block break-words text-sm font-extrabold text-navy-900">Official course source catalogues</span>
                            <span className="mt-1 block text-xs leading-relaxed text-ink-soft">Separate degree and programme references, not published course profiles or verified current offerings.</span>
                        </span>
                        <ChevronDown aria-hidden="true" className="mt-1 h-5 w-5 shrink-0 text-navy-700 group-open:rotate-180"/>
                    </summary>
                    <div className="min-w-0 border-t border-line p-3 sm:p-4">
                        <nav aria-label="Official course source catalogues" className="flex min-w-0 flex-wrap gap-2">
                            <Link href="/official-medical-pg-programmes" className="inline-flex min-h-11 max-w-full items-center rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-navy-700 [overflow-wrap:anywhere] hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">NMC medical PG programme matrix</Link>
                            <Link href="/official-technical-course-nomenclature" className="inline-flex min-h-11 max-w-full items-center rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-navy-700 [overflow-wrap:anywhere] hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">AICTE technical course names</Link>
                            <Link href="/official-allied-health-degree-nomenclature" className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-3 text-xs font-bold text-navy-700">UGC allied & healthcare degree names</Link>
                            <Link href="/official-historical-degree-nomenclature" className="inline-flex min-h-11 max-w-full items-center rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-navy-700 [overflow-wrap:anywhere] hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">Historical UGC degree names</Link>
                            <Link href="/official-online-distance-programmes" className="inline-flex min-h-11 max-w-full items-center rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-navy-700 [overflow-wrap:anywhere] hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">UGC-DEB programme listings</Link>
                            <Link href="/official-uoh-pg-programmes" className="inline-flex min-h-11 max-w-full items-center rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-navy-700 [overflow-wrap:anywhere] hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">UoH historical PG programme catalogue</Link>
                            <Link href="/official-uoh-integrated-programmes" className="inline-flex min-h-11 max-w-full items-center rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-navy-700 [overflow-wrap:anywhere] hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">UoH historical integrated and other routes</Link>
                            <Link href="/official-curaj-pg-programmes" className="inline-flex min-h-11 max-w-full items-center rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-navy-700 [overflow-wrap:anywhere] hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">CURAJ historical PG programme catalogue</Link>
                            <Link href="/official-sikkim-pg-programmes" className="inline-flex min-h-11 max-w-full items-center rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-navy-700 [overflow-wrap:anywhere] hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">Sikkim University historical PG programme catalogue</Link>
                            <Link href="/official-jammu-pg-programmes" className="inline-flex min-h-11 max-w-full items-center rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-navy-700 [overflow-wrap:anywhere] hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">University of Jammu historical PG programme catalogue</Link>
                            <Link href="/official-cup-pg-programmes" className="inline-flex min-h-11 max-w-full items-center rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-navy-700 [overflow-wrap:anywhere] hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">Central University of Punjab historical PG programme catalogue</Link>
                            <Link href="/official-cuk-one-year-pg-programmes" className="inline-flex min-h-11 max-w-full items-center rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-navy-700 [overflow-wrap:anywhere] hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">CUK historical one-year PG programmes</Link>
                            <Link href="/official-jmi-pg-programmes" className="inline-flex min-h-11 max-w-full items-center rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-navy-700 [overflow-wrap:anywhere] hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">JMI historical PG programme catalogue</Link>
                            <Link href="/official-du-pg-programmes" className="inline-flex min-h-11 max-w-full items-center rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-navy-700 [overflow-wrap:anywhere] hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">DU historical PG programme catalogue</Link>
                            <Link href="/official-jnu-pg-programmes" className="inline-flex min-h-11 max-w-full items-center rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-navy-700 [overflow-wrap:anywhere] hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">JNU historical PG programme catalogue</Link>
                            <Link href="/official-bhu-pg-programmes" className="inline-flex min-h-11 max-w-full items-center rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-navy-700 [overflow-wrap:anywhere] hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">BHU historical PG programme catalogue</Link>
                            <Link href="/official-distance-programme-prospectus" className="inline-flex min-h-11 max-w-full items-center rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-navy-700 [overflow-wrap:anywhere] hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">Official prospectus evidence</Link>
                            <Link href="/iit-jam-historical-ranks" className="inline-flex min-h-11 max-w-full items-center rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-navy-700 [overflow-wrap:anywhere] hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">IIT JAM 2026 programme and rank evidence</Link>
                        </nav>
                        <p className="mt-3 text-xs leading-relaxed text-ink-soft">For postgraduate science, the IIT JAM 2026 source guide covers 101 distinct course IDs and 116 exact institute/course/paper combinations. These are historical issuer records, not published course profiles or verified current offerings; they do not increase the directory result count.</p>
                    </div>
                </details>
                <Suspense><CourseStreamShortcuts categories={categories.map(category=>({label:category.name,value:category.slug}))} initialParams={params}/></Suspense>
                {(filtersRead.unavailable||categoriesRead.unavailable)&&<p role="status" className="mb-3 rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm text-ink">Some filter options could not be loaded. Existing selections can still be removed.</p>}
                <div id="courses-directory-controls" tabIndex={-1} role="group" aria-label="Course filters and results" className="grid gap-5 lg:grid-cols-[250px_minmax(0,1fr)]">
                    <Suspense><FilterPanel groups={filterGroups} basePath="/courses" contextFilters={Object.entries(COURSE_FILTER_LABELS).filter(([key])=>!!params[key as keyof CourseSearchParams]&&!filterGroups.some(group=>group.key===key)).map(([key,label])=>({key,label}))} className="sticky top-24 self-start" /></Suspense>

                    <section aria-label="Course directory results" className="min-w-0">
                        <div className="mb-4 flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-panel border border-line bg-white p-3 sm:p-4">
                            <p role="status" className="text-sm text-ink-soft">{resultRead.unavailable?'Course directory results unavailable or incomplete':unresolved.length?'Resolve unavailable selections':<><span className="font-bold text-ink">{result.total}</span> published courses match</>}</p>
                            <Suspense><SortSelect options={COURSE_SORTS} basePath="/courses" defaultValue="default" descriptionId={params.sort && ['fee-low','fee-high','colleges'].includes(params.sort)?'course-sort-note':undefined}/></Suspense>
                        </div>

                        <CourseSortNotice sort={params.sort}/>
                        <CourseDirectoryRecovery basePath="/courses" params={params} result={result} unavailable={resultRead.unavailable} unresolved={unresolved}/>
                        {cards.length>0&&!outOfRange&&(!unresolved.length||resultRead.unavailable)&&<div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                            {cards.map(course=><CourseCard key={course.id} course={course}/>)}
                        </div>}

                        {!resultRead.unavailable&&!outOfRange&&!unresolved.length&&<DirectoryPaginationPending basePath="/courses"><Pagination
                            className="mt-6"
                            basePath="/courses"
                            params={params as Record<string, string | undefined>}
                            page={result.page}
                            totalPages={result.totalPages}
                            total={result.total}
                            pageSize={result.pageSize}
                        /></DirectoryPaginationPending>}
                    </section>
                </div>
            </div>
            </DirectoryQueryScope>
        </>
    );
}

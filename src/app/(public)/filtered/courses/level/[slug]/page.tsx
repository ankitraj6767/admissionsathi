import { Suspense } from 'react';
import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { SortSelect } from '@/components/shared/sort-select';
import { CourseCard, toCourseCard } from '@/components/courses/course-card';
import { CtaBanner, SectionCard } from '@/components/shared/content-blocks';
import { CourseDirectoryRecovery, CourseSortNotice } from '@/components/courses/course-directory-recovery';
import { normalizeCourseSearchParams } from '@/lib/course-directory-query';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';
import { directoryHref } from '@/lib/directory-query';
import { listCourseCategories } from '@/db/repositories/course.repository';
import { COURSE_LEVEL_LANDINGS, findCourseLevelLanding } from '@/config/taxonomy';
import {
    COURSE_SORTS,
    resolveCourseFilters,
    searchCourses,
    type CourseSearchParams,
} from '@/services/course.service';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd, buildItemListJsonLd } from '@/lib/seo/json-ld';

/** Levels come from a fixed enum, so every landing page can be pre-rendered. */
export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    const level = findCourseLevelLanding(slug);
    if (!level) {
        return buildMetadata({ title: 'Level not found', path: `/courses/level/${slug}`, noIndex: true });
    }
    return buildMetadata({
        title: `${level.label} Courses in India — Eligibility, Fees & Colleges`,
        description: level.description,
        path: `/courses/level/${level.slug}`,
    });
}

export default async function CoursesByLevelPage({
    params,
    searchParams,
}: {
    params: Promise<{ slug: string }>;
    searchParams: Promise<CourseSearchParams>;
}) {
    const [{ slug }, rawQuery] = await Promise.all([params, searchParams]);
    const query=normalizeCourseSearchParams(rawQuery);
    delete query.level;
    const level = findCourseLevelLanding(slug);
    if (!level) notFound();

    async function read<T>(load:()=>Promise<T>):Promise<{data:T;unavailable:boolean}> {
        try{return {data:await withHealthyReads(load),unavailable:false};}
        catch(error){if(!(error instanceof UncacheableRead))throw error;return {data:error.getFallback() as T,unavailable:true};}
    }
    const [resultRead, categoryRead] = await Promise.all([
        read(async()=>{const filters=await resolveCourseFilters(query,{level:level.value});return {result:await searchCourses(filters),unresolved:filters.unresolvedFilters??[]};}),
        read(()=>listCourseCategories({limit:12})),
    ]);
    const {result,unresolved}=resultRead.data;
    const categories=categoryRead.data;
    const outOfRange=!resultRead.unavailable&&result.total>0&&result.page>result.totalPages;

    const basePath = `/courses/level/${level.slug}`;

    return (
        <>
            <JsonLd
                data={[
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: 'Courses', href: '/courses' },
                        { label: `${level.label} courses`, href: basePath },
                    ]),
                    buildItemListJsonLd(
                        result.items.map((c) => ({ name: c.name, url: `/courses/${c.slug}` })),
                        `${level.label} courses`,
                    ),
                ]}
            />

            <PageHeader
                eyebrow="By level"
                title={`${level.label} courses`}
                description={level.description}
                breadcrumbs={[
                    { label: 'Home', href: '/' },
                    { label: 'Courses', href: '/courses' },
                    { label: level.label },
                ]}
                actions={
                    <Link
                        href={directoryHref('/courses',{...query},{level:level.value})}
                        className="inline-flex h-10 items-center rounded-[10px] bg-white px-4 text-[13px] font-bold text-navy-800"
                    >
                        Open in course finder
                    </Link>
                }
            />

            <div className="shell space-y-4 py-6">
                <SectionCard title="Browse by stream" icon="LayoutGrid">
                    {categoryRead.unavailable&&<p className="mb-2 text-sm text-ink-soft">Stream options could not be loaded.</p>}
                    <div className="flex flex-wrap gap-1.5">
                        {categories.map((category) => (
                            <Link
                                key={String(category._id)}
                                href={directoryHref(basePath,{...query},{category:category.slug===query.category?undefined:category.slug})}
                                className="chip"
                            >
                                {category.name}
                                {category.slug===query.category&&<span aria-hidden>×</span>}
                            </Link>
                        ))}
                    </div>
                </SectionCard>

                <SectionCard
                    title={resultRead.unavailable?'Course results unavailable or incomplete':unresolved.length?'Resolve unavailable selections':`${result.total} published ${level.label.toLowerCase()} courses`}
                    icon="GraduationCap"
                    actions={<Suspense><SortSelect options={COURSE_SORTS} basePath={basePath} defaultValue="default" descriptionId={query.sort && ['fee-low','fee-high','colleges'].includes(query.sort)?'course-sort-note':undefined}/></Suspense>}
                >
                    <CourseSortNotice sort={query.sort}/>
                    <CourseDirectoryRecovery basePath={basePath} params={query} result={result} unavailable={resultRead.unavailable} unresolved={unresolved}/>
                    {result.items.length>0&&!outOfRange&&(!unresolved.length||resultRead.unavailable)&&<ul className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {result.items.map(course=><li key={String(course._id)}><CourseCard course={toCourseCard(course)}/></li>)}
                    </ul>}

                    {!resultRead.unavailable&&!outOfRange&&!unresolved.length&&<Pagination
                        className="mt-5"
                        basePath={basePath}
                        params={query as Record<string, string | undefined>}
                        page={result.page}
                        totalPages={result.totalPages}
                        total={result.total}
                        pageSize={result.pageSize}
                    />}
                </SectionCard>

                <SectionCard title="Other levels" icon="ListChecks">
                    <div className="flex flex-wrap gap-1.5">
                        {COURSE_LEVEL_LANDINGS.filter((entry) => entry.slug !== level.slug).map((entry) => (
                            <Link key={entry.slug} href={`/courses/level/${entry.slug}`} className="chip">
                                {entry.label}
                            </Link>
                        ))}
                    </div>
                </SectionCard>

                <CtaBanner
                    title={`Unsure which ${level.label.toLowerCase()} course suits you?`}
                    description="A counsellor can map your marks, budget and target city to a realistic shortlist."
                    ctaLabel="Book free counselling"
                    ctaUrl="/book-counselling?type=course"
                />
            </div>
        </>
    );
}

import { Suspense } from 'react';
import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { notFound } from 'next/navigation';
import { ExamDirectoryCard } from '@/components/exams/exam-directory-card';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { SortSelect } from '@/components/shared/sort-select';
import { CtaBanner, LinkTileGrid, SectionCard } from '@/components/shared/content-blocks';
import { ExamDirectoryRecovery, ExamSortNotice } from '@/components/exams/exam-directory-recovery';
import { normalizeExamSearchParams } from '@/lib/exam-directory-query';
import { directoryHref } from '@/lib/directory-query';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';
import { EXAM_CATEGORY_LANDINGS, findExamCategoryLanding } from '@/config/taxonomy';
import { EXAM_SORTS, resolveExamFilters, searchExams, type ExamSearchParams } from '@/services/exam.service';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd, buildItemListJsonLd } from '@/lib/seo/json-ld';

/** Categories come from a fixed enum, so every landing page can be pre-rendered. */
export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    const category = findExamCategoryLanding(slug);
    if (!category) {
        return buildMetadata({ title: 'Category not found', path: `/exams/category/${slug}`, noIndex: true });
    }
    return buildMetadata({
        title: `${category.label} Entrance Exams — Dates, Eligibility & Results`,
        description: category.description,
        path: `/exams/category/${category.slug}`,
    });
}

export default async function ExamsByCategoryPage({
    params,
    searchParams,
}: {
    params: Promise<{ slug: string }>;
    searchParams: Promise<ExamSearchParams>;
}) {
    const [{ slug }, rawQuery] = await Promise.all([params, searchParams]);
    const query=normalizeExamSearchParams(rawQuery);
    delete query.category;
    const category = findExamCategoryLanding(slug);
    if (!category) notFound();

    const filters=resolveExamFilters({...query,category:category.value});
    const {result,unavailable}=await withHealthyReads(()=>searchExams(filters))
        .then(result=>({result,unavailable:false}))
        .catch(error=>{
            if(!(error instanceof UncacheableRead))throw error;
            return {result:error.getFallback() as Awaited<ReturnType<typeof searchExams>>,unavailable:true};
        });
    const unresolved=filters.unresolvedFilters??[];
    const outOfRange=!unavailable&&result.total>0&&result.page>result.totalPages;
    const basePath = `/exams/category/${category.slug}`;

    return (
        <>
            <JsonLd
                data={[
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: 'Exams', href: '/exams' },
                        { label: `${category.label} exams`, href: basePath },
                    ]),
                    buildItemListJsonLd(
                        result.items.map((e) => ({ name: e.shortName, url: `/exams/${e.slug}` })),
                        `${category.label} entrance exams`,
                    ),
                ]}
            />

            <PageHeader
                eyebrow="By category"
                title={`${category.label} entrance exams`}
                description={category.description}
                breadcrumbs={[
                    { label: 'Home', href: '/' },
                    { label: 'Exams', href: '/exams' },
                    { label: category.label },
                ]}
                actions={
                    <Link
                        href={directoryHref('/exams',{...query},{category:category.value})}
                        className="inline-flex h-10 items-center rounded-[10px] bg-white px-4 text-[13px] font-bold text-navy-800"
                    >
                        Open in exam tracker
                    </Link>
                }
            />

            <div className="shell space-y-4 py-6">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-navy-100 bg-navy-50 p-3">
                    <p className="min-w-0 text-sm leading-relaxed text-ink-soft">Directory dates may be historical or unverified. Check the source-linked upcoming calendar.</p>
                    <Link href="/admission-calendar" className="inline-flex min-h-11 items-center rounded-xl bg-white px-3 text-sm font-bold text-navy-700">Official date calendar →</Link>
                </div>
                <SectionCard
                    title={unavailable?'Exam directory results unavailable or incomplete':unresolved.length?'Resolve unavailable selections':`${result.total} published ${category.label.toLowerCase()} exams`}
                    icon="FileText"
                    actions={<Suspense><SortSelect options={EXAM_SORTS} basePath={basePath} defaultValue="default" descriptionId={query.sort==='upcoming'?'exam-sort-note':undefined}/></Suspense>}
                >
                    <ExamSortNotice sort={query.sort}/>
                    <ExamDirectoryRecovery basePath={basePath} params={query} result={result} unavailable={unavailable} unresolved={unresolved}/>
                    {result.items.length>0&&!outOfRange&&(!unresolved.length||unavailable)&&<ul className="grid min-w-0 gap-3 sm:grid-cols-2">
                        {result.items.map(exam=><li key={String(exam._id)} className="min-w-0"><ExamDirectoryCard exam={exam}/></li>)}
                    </ul>}

                    {!unavailable&&!outOfRange&&!unresolved.length&&<Pagination
                        className="mt-5"
                        basePath={basePath}
                        params={query as Record<string, string | undefined>}
                        page={result.page}
                        totalPages={result.totalPages}
                        total={result.total}
                        pageSize={result.pageSize}
                    />}
                </SectionCard>

                <SectionCard title="Other exam categories" icon="LayoutGrid">
                    <LinkTileGrid
                        columns={4}
                        items={EXAM_CATEGORY_LANDINGS.filter((entry) => entry.slug !== category.slug).map((entry) => ({
                            label: entry.label,
                            href: directoryHref(`/exams/category/${entry.slug}`,{...query}),
                        }))}
                    />
                </SectionCard>

                <CtaBanner
                    title={`Preparing for a ${category.label.toLowerCase()} exam?`}
                    description="Get a counsellor to sanity-check your target colleges against last year's cut-offs."
                    ctaLabel="Book free counselling"
                    ctaUrl="/book-counselling?type=college"
                    tone="teal"
                />
            </div>
        </>
    );
}

import { Suspense } from 'react';
import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { notFound } from 'next/navigation';
import { ExamDirectoryCard } from '@/components/exams/exam-directory-card';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { SortSelect } from '@/components/shared/sort-select';
import { CtaBanner, LinkTileGrid, SectionCard } from '@/components/shared/content-blocks';
import { EmptyState } from '@/components/ui/primitives';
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
    const [{ slug }, query] = await Promise.all([params, searchParams]);
    const category = findExamCategoryLanding(slug);
    if (!category) notFound();

    const result = await searchExams({ ...resolveExamFilters(query), category: category.value });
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
                        href={`/exams?category=${encodeURIComponent(category.value)}`}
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
                    title={`${result.total} ${category.label.toLowerCase()} exams tracked`}
                    icon="FileText"
                    actions={<Suspense><SortSelect options={EXAM_SORTS} basePath={basePath} defaultValue="default" /></Suspense>}
                >
                    {result.items.length === 0 ? (
                        <EmptyState icon="FileText" title={`No ${category.label.toLowerCase()} exams published yet`} />
                    ) : (
                        <ul className="grid gap-3 sm:grid-cols-2">
                            {result.items.map((exam) => <li key={String(exam._id)} className="min-w-0"><ExamDirectoryCard exam={exam} /></li>)}
                        </ul>
                    )}

                    <Pagination
                        className="mt-5"
                        basePath={basePath}
                        params={query as Record<string, string | undefined>}
                        page={result.page}
                        totalPages={result.totalPages}
                        total={result.total}
                        pageSize={result.pageSize}
                    />
                </SectionCard>

                <SectionCard title="Other exam categories" icon="LayoutGrid">
                    <LinkTileGrid
                        columns={4}
                        items={EXAM_CATEGORY_LANDINGS.filter((entry) => entry.slug !== category.slug).map((entry) => ({
                            label: entry.label,
                            href: `/exams/category/${entry.slug}`,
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

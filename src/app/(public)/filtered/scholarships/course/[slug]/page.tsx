import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ScholarshipDirectory } from '@/components/scholarships/scholarship-directory';
import { SearchBox } from '@/components/search/search-box';
import { normalizeScholarshipQuery } from '@/lib/scholarship-directory-query';
import { withHealthyReads, UncacheableRead } from '@/lib/db-read-context';
import { listStates } from '@/db/repositories/geo.repository';
import { PageHeader } from '@/components/shared/page-header';
import { CtaBanner } from '@/components/shared/content-blocks';
import { readCourseBySlug } from '@/services/course.service';
import { searchScholarships, type ScholarshipSearchParams } from '@/services/finance.service';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd, buildItemListJsonLd } from '@/lib/seo/json-ld';

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    const course = await readCourseBySlug(slug);
    if (!course) {
        return buildMetadata({ title: 'Course not found', path: `/scholarships/course/${slug}`, noIndex: true });
    }
    return buildMetadata({
        title: `${course.name} Scholarships — Eligibility, Amount & Deadlines`,
        description: `Published catalogue scholarships explicitly listing ${course.name}; verify eligibility, benefit and deadlines with the provider.`,
        path: `/scholarships/course/${course.slug}`,
    });
}

export default async function ScholarshipsByCoursePage({
    params,
    searchParams,
}: {
    params: Promise<{ slug: string }>;
    searchParams: Promise<ScholarshipSearchParams>;
}) {
    const [{ slug }, query] = await Promise.all([params, searchParams]);
    const course = await readCourseBySlug(slug);
    if (!course) notFound();

    const input = {...query,course:course.slug};
    const {params:normalized} = normalizeScholarshipQuery(query);
    const canonical = {...normalized,course:undefined};
    const [result,states] = await Promise.all([
        withHealthyReads(()=>searchScholarships(input,String(course._id))).catch(error=>{if(error instanceof UncacheableRead)return null;throw error;}),
        withHealthyReads(()=>listStates({limit:40})).catch(error=>{if(error instanceof UncacheableRead)return null;throw error;}),
    ]);
    const basePath = `/scholarships/course/${course.slug}`;

    return (
        <>
            <JsonLd
                data={[
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: 'Scholarships', href: '/scholarships' },
                        { label: `${course.shortName ?? course.name} scholarships`, href: basePath },
                    ]),
                    buildItemListJsonLd(
                        (result?.items ?? []).map((s) => ({ name: s.name, url: `/scholarships/${s.slug}` })),
                        `${course.name} scholarships`,
                    ),
                ]}
            />

            <PageHeader
                variant="directory"
                eyebrow={course.categoryName}
                title={`${course.shortName ?? course.name} scholarships`}
                description="Catalogue entries explicitly linking this course. Other programmes may offer funding too; verify eligibility and the current application cycle with the provider."
                breadcrumbs={[
                    { label: 'Home', href: '/' },
                    { label: 'Scholarships', href: '/scholarships' },
                    { label: `${course.shortName ?? course.name}` },
                ]}
                actions={
                    <>
                        <Link
                            href={`/courses/${course.slug}/fees`}
                            className="inline-flex h-10 items-center rounded-[10px] bg-white px-4 text-[13px] font-bold text-navy-800"
                        >
                            {course.shortName ?? course.name} fees
                        </Link>
                        <Link
                            href="/scholarship-finder"
                            className="inline-flex h-10 items-center rounded-[10px] bg-orange px-4 text-[13px] font-bold text-white hover:bg-orange-600"
                        >
                            Official source finder
                        </Link>
                    </>
                }
            >
                <Suspense><SearchBox key={canonical.q??''} initialQuery={canonical.q??''} searchPath={basePath} directoryParams={canonical} ariaLabel="Search course scholarships" placeholder="Search by scholarship name or provider…" types={['scholarship']} size="md" /></Suspense>
            </PageHeader>

            <div className="shell space-y-4 py-6">
                <ScholarshipDirectory result={result} params={canonical} basePath={basePath} states={states ? states.map(({name,slug})=>({name,slug})) : null} courseScoped />
                <CtaBanner
                    title={`Funding a ${course.shortName ?? course.name} seat?`}
                    description="Review possible funding options and their requirements; awards and loan approvals are not guaranteed."
                    ctaLabel="Talk to a counsellor"
                    ctaUrl="/book-counselling?type=loan"
                />
            </div>
        </>
    );
}

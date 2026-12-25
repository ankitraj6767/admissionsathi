import { Suspense } from 'react';
import { AICTE_2026_NSP, verifiedAicteDemoScholarship } from '@/config/aicte-scholarships-2026';
import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { FilterPanel } from '@/components/shared/filter-panel';
import { SortSelect } from '@/components/shared/sort-select';
import { Pagination } from '@/components/shared/pagination';
import { SearchBox } from '@/components/search/search-box';
import { Badge, EmptyState } from '@/components/ui/primitives';
import { searchScholarships, type ScholarshipSearchParams } from '@/services/finance.service';
import { COURSE_LEVELS, RESERVATION_CATEGORIES } from '@/config/constants';
import { formatCompactINR, formatDate } from '@/lib/utils';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd, buildItemListJsonLd } from '@/lib/seo/json-ld';

export async function generateMetadata({
    searchParams,
}: {
    searchParams: Promise<ScholarshipSearchParams>;
}): Promise<Metadata> {
    const params = await searchParams;
    return buildMetadata({
        title: 'Scholarships in India — Eligibility, Amount & Deadlines',
        description:
            'Browse government, private, institute and NGO scholarships by level, category and course. Check eligibility, benefit amount and application deadlines.',
        path: '/scholarships',
        noIndex: Boolean(params.q),
    });
}

const FILTERS = [
    {
        key: 'provider',
        label: 'Provider type',
        type: 'radio' as const,
        options: ['Government', 'Private', 'Institute', 'NGO', 'International'].map((v) => ({
            label: v,
            value: v,
        })),
    },
    {
        key: 'level',
        label: 'Level',
        type: 'radio' as const,
        options: COURSE_LEVELS.map((l) => ({ label: l, value: l })),
    },
    {
        key: 'category',
        label: 'Category',
        type: 'radio' as const,
        options: RESERVATION_CATEGORIES.map((c) => ({ label: c, value: c })),
    },
    {
        key: 'benefit',
        label: 'Benefit type',
        type: 'checkbox' as const,
        options: ['Full Tuition', 'Partial Tuition', 'Fixed Amount', 'Monthly Stipend', 'Other'].map((v) => ({
            label: v,
            value: v,
        })),
    },
];

function OfficialScholarshipOpportunities() {
    return (
        <section
            aria-labelledby="official-nsp-opportunities"
            className="mb-5 rounded-panel border border-line bg-white p-4 shadow-card"
        >
            <h2 id="official-nsp-opportunities" className="text-base font-extrabold text-ink">
                Official National Scholarship Portal opportunities
            </h2>
            <p className="mt-1 text-[13px] text-ink-soft">
                Published student deadlines for academic year 2026–27. Check the portal for current availability.
            </p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                <li className="rounded-[10px] border border-line p-3">
                    <h3 className="text-[13px] font-bold text-ink">
                        PM-USP Central Sector Scheme of Scholarship for College and University Students (CSSS)
                    </h3>
                    <p className="mt-1 text-[13px] text-ink-soft">
                        Fresh student application deadline: <time dateTime="2026-11-30">30 November 2026</time>
                    </p>
                    <a href="https://scholarships.gov.in/public/schemeGuidelines/CSSS_GUIDLINES_07022024_updated.pdf" className="link-more mt-1 inline-flex">
                        CSSS guidelines (PDF)
                    </a>
                </li>
                <li className="rounded-[10px] border border-line p-3">
                    <h3 className="text-[13px] font-bold text-ink">
                        PM YASASVI Top Class Education in College for OBC, EBC and DNT students
                    </h3>
                    <p className="mt-1 text-[13px] text-ink-soft">
                        Student application deadline: <time dateTime="2026-11-30">30 November 2026</time>
                    </p>
                    <a href="https://scholarships.gov.in/public/schemeGuidelines/ApprovedmodifieddraftofTopClassCollege.pdf" className="link-more mt-1 inline-flex">
                        College YASASVI guidelines (PDF)
                    </a>
                </li>
            </ul>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
                <a href="https://scholarships.gov.in/All-Scholarships" className="link-more">Official NSP scheme calendar</a>
                <a href="https://scholarships.gov.in/Students" className="link-more">Official NSP student portal</a>
            </div>
        </section>
    );
}

export default async function ScholarshipsPage({
    searchParams,
}: {
    searchParams: Promise<ScholarshipSearchParams>;
}) {
    const params = await searchParams;
    const result = await searchScholarships(params);

    return (
        <>
            <JsonLd
                data={[
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: 'Scholarships', href: '/scholarships' },
                    ]),
                    buildItemListJsonLd(
                        result.items.map((s) => ({ name: s.name, url: `/scholarships/${s.slug}` })),
                        'Scholarships',
                    ),
                ]}
            />

            <PageHeader
                variant="directory"
                eyebrow="Finance"
                title="Scholarships"
                description="Explore published scholarships, eligibility, benefits and deadlines. Confirm application status and terms with the official provider."
                breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Scholarships' }]}
            >
                <div className="max-w-2xl">
                    <SearchBox key={params.q ?? ''} initialQuery={params.q ?? ''} searchPath="/scholarships" directoryParams={{ ...params }} ariaLabel="Search scholarships" placeholder="Search scholarships by name or provider…" types={['scholarship']} size="md" />
                </div>
            </PageHeader>

            <div className="shell py-6">
                <OfficialScholarshipOpportunities />
                <div className="grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
                    <Suspense><FilterPanel groups={FILTERS} basePath="/scholarships" contextFilters={[{ key: 'course', label: 'Course' }]} className="sticky top-24 self-start" /></Suspense>

                    <div>
                        <div className="mb-4 flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-panel border border-line bg-white p-3 sm:p-4">
                            <p className="text-sm text-ink-soft">
                                <span className="font-bold text-ink">{result.total}</span> scholarships
                            </p>
                            <Suspense><SortSelect
                                options={[
                                    { label: 'Recommended', value: 'default' },
                                    { label: 'Closing soonest', value: 'deadline' },
                                    { label: 'Highest amount', value: 'amount' },
                                ]}
                                basePath="/scholarships"
                                defaultValue="default"
                            /></Suspense>
                        </div>

                        {result.items.length === 0 ? (
                            <EmptyState icon="Award" title="No scholarships match these filters" description="Try another provider or level, or broaden your keyword search. Check the official scholarship portals for current opportunities." action={<Link href="/scholarships" className="inline-flex min-h-11 items-center rounded-xl bg-navy px-4 text-sm font-bold text-white">Reset filters</Link>} />
                        ) : (
                            <ul className="grid gap-3 sm:grid-cols-2">
                                {result.items.map((scholarship) => {
                                    const verified = verifiedAicteDemoScholarship(scholarship);
                                    return (
                                        <li key={String(scholarship._id)}>
                                            <article className="flex h-full flex-col rounded-panel border border-line bg-white p-4 shadow-card transition-all hover:-translate-y-0.5 hover:border-navy-200 hover:shadow-raised">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <h2 className="text-[13.5px] font-extrabold leading-snug text-ink">
                                                            <Link href={`/scholarships/${scholarship.slug}`} className="hover:text-navy-700">
                                                                {verified?.title ?? scholarship.name}
                                                            </Link>
                                                        </h2>
                                                        <p className="mt-0.5 text-[11.5px] text-ink-soft">{verified ? 'AICTE' : scholarship.provider}</p>
                                                    </div>
                                                    <Badge tone={scholarship.providerType === 'Government' ? 'navy' : 'purple'}>
                                                        {scholarship.providerType}
                                                    </Badge>
                                                </div>

                                                <p className="mt-2 line-clamp-2 text-[12px] text-ink-soft">{verified?.description ?? scholarship.description}</p>

                                                <dl className="mt-3 grid grid-cols-2 gap-2 text-[11.5px]">
                                                    <div>
                                                        <dt className="text-ink-soft">Benefit</dt>
                                                        <dd className="font-bold text-ink">{verified ? 'See NSP guidelines' : scholarship.benefitType}</dd>
                                                    </div>
                                                    <div>
                                                        <dt className="text-ink-soft">Amount</dt>
                                                        <dd className="font-bold text-green">
                                                            {verified ? 'See NSP guidelines' : (scholarship.amountNote ?? (scholarship.amountMax ? `Up to ${formatCompactINR(scholarship.amountMax)}` : 'See guidelines'))}
                                                        </dd>
                                                    </div>
                                                    <div>
                                                        <dt className="text-ink-soft">Deadline</dt>
                                                        <dd className="font-bold text-ink">{verified ? AICTE_2026_NSP.studentDeadline : formatDate(scholarship.applicationDeadline)}</dd>
                                                    </div>
                                                    <div>
                                                        <dt className="text-ink-soft">Levels</dt>
                                                        <dd className="truncate font-bold text-ink">
                                                            {verified ? 'Technical Degree / Diploma' : scholarship.targetLevels.join(', ') || 'All'}
                                                        </dd>
                                                    </div>
                                                </dl>

                                                <Link
                                                    href={`/scholarships/${scholarship.slug}`}
                                                    className="mt-auto inline-flex h-9 items-center justify-center rounded-[9px] bg-navy px-3 pt-0 text-[12px] font-bold text-white hover:bg-navy-800"
                                                >
                                                    Eligibility & apply
                                                </Link>
                                            </article>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}

                        <Pagination
                            className="mt-6"
                            basePath="/scholarships"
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

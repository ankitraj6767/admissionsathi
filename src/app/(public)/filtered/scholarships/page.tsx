import { Suspense } from 'react';
import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { ScholarshipDirectory } from '@/components/scholarships/scholarship-directory';
import { normalizeScholarshipQuery } from '@/lib/scholarship-directory-query';
import { withHealthyReads, UncacheableRead } from '@/lib/db-read-context';
import { listStates } from '@/db/repositories/geo.repository';
import { SearchBox } from '@/components/search/search-box';
import { searchScholarships, type ScholarshipSearchParams } from '@/services/finance.service';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd, buildItemListJsonLd } from '@/lib/seo/json-ld';

export async function generateMetadata({
    searchParams,
}: {
    searchParams: Promise<ScholarshipSearchParams>;
}): Promise<Metadata> {
    const {params} = normalizeScholarshipQuery(await searchParams);
    return buildMetadata({
        title: 'Scholarships in India — Eligibility, Amount & Deadlines',
        description:
            'Browse government, private, institute and NGO scholarships by level, category and course. Check eligibility, benefit amount and application deadlines.',
        path: '/scholarships',
        noIndex: Object.values(params).some(Boolean),
    });
}

function OfficialScholarshipOpportunities() {
    return (
        <section
            aria-labelledby="official-nsp-opportunities"
            className="mb-5 rounded-panel border border-line bg-white p-4 shadow-card"
        >
            <h2 id="official-nsp-opportunities" className="text-base font-extrabold text-ink">
                Official National Scholarship Portal source references
            </h2>
            <p className="mt-1 text-[13px] text-ink-soft">
                Published student deadlines for academic year 2026–27, not confirmation of current availability. Source-only references are separate from the filtered catalogue.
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
    const input = await searchParams;
    const {params} = normalizeScholarshipQuery(input);
    const [result, states] = await Promise.all([
        withHealthyReads(()=>searchScholarships(input)).catch(error=>{if(error instanceof UncacheableRead)return null;throw error;}),
        withHealthyReads(()=>listStates({limit:40})).catch(error=>{if(error instanceof UncacheableRead)return null;throw error;}),
    ]);

    return (
        <>
            <JsonLd
                data={[
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: 'Scholarships', href: '/scholarships' },
                    ]),
                    buildItemListJsonLd(
                        (result?.items ?? []).map((s) => ({ name: s.name, url: `/scholarships/${s.slug}` })),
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
                actions={<div className="flex flex-wrap gap-2"><Link href="/scholarship-finder" className="inline-flex min-h-11 items-center rounded-xl bg-navy px-4 text-sm font-bold text-white">Official source finder</Link><Link href="/admission-calendar" className="inline-flex min-h-11 items-center rounded-xl border border-navy-200 bg-white px-4 text-sm font-bold text-navy-800">Source calendar</Link></div>}
            >
                <div className="max-w-2xl">
                    <Suspense><SearchBox key={params.q ?? ''} initialQuery={params.q ?? ''} searchPath="/scholarships" directoryParams={{ ...params }} ariaLabel="Search scholarships" placeholder="Search scholarships by name or provider…" types={['scholarship']} size="md" /></Suspense>
                </div>
            </PageHeader>

            <div className="shell space-y-5 py-6">
                <ScholarshipDirectory result={result} params={params} basePath="/scholarships" states={states ? states.map(({name,slug})=>({name,slug})) : null} />
                <OfficialScholarshipOpportunities />
            </div>
        </>
    );
}

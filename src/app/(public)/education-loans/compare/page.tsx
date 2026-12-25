import { LoanProfileComparison } from '@/components/finance/loan-profile-comparison';
import { publicLoanProfile } from '@/lib/finance/loan-public-profile';
import { readLoanCatalogue } from '@/lib/finance/loan-catalogue-read';
import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { CtaBanner, SectionCard } from '@/components/shared/content-blocks';
import { EmptyState } from '@/components/ui/primitives';
import { listLoanProviders } from '@/services/finance.service';
import { LOAN_CATALOGUE_NOTICE } from '@/lib/finance/catalogue-trust';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';

export const metadata: Metadata = buildMetadata({
    title: 'Compare Education Loans — Rates, Limits & Processing Fees',
    description:
        'Side-by-side comparison of education loan providers: interest rate range, maximum sanction, collateral-free limit, moratorium, processing fee and turnaround time.',
    path: '/education-loans/compare',
});

export default async function CompareLoansPage() {
    const {providers,available} = await readLoanCatalogue(listLoanProviders);

    return (
        <>
            <JsonLd
                data={buildBreadcrumbJsonLd([
                    { label: 'Home', href: '/' },
                    { label: 'Education loans', href: '/education-loans' },
                    { label: 'Compare', href: '/education-loans/compare' },
                ])}
            />

            <PageHeader
                variant="directory"
                eyebrow="Loan tools"
                title="Compare education loans"
                description="Compare recorded editorial fields by selecting profiles. Lender names are alphabetical, not ranked. Missing terms and identity-only records are separate; confirm actual written terms."
                breadcrumbs={[
                    { label: 'Home', href: '/' },
                    { label: 'Education loans', href: '/education-loans' },
                    { label: 'Compare' },
                ]}
            />

            <div className="shell space-y-4 py-6">
                <SectionCard title={available ? `${providers.length} loaded catalogue lender profiles` : "Catalogue lender profiles temporarily unavailable"} icon="GitCompare">
                    {providers.length === 0 ? (
                        <EmptyState icon="Landmark" title={available ? "No non-demonstration lender profiles published" : "We could not confirm current catalogue availability"} description="Official funding resources are separate from recorded lender comparisons." action={<Link href="/education-funding" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-800">Official funding resources</Link>} />
                    ) : (
                        <><p className={available?"sr-only":"mb-3 rounded-xl border border-line p-3 text-sm text-ink-soft"}>{available?"Loaded profiles are shown below.":"Some catalogue data is unavailable. Only the records that loaded are shown."}</p><LoanProfileComparison profiles={providers.map(publicLoanProfile)} /></>
                    )}
                    <p className="mt-3 rounded-[10px] border border-orange-100 bg-orange-50 px-3 py-2 text-[11.5px] text-orange-700">
                        {LOAN_CATALOGUE_NOTICE}
                    </p>
                </SectionCard>

                <Link href="/education-funding" className="inline-block font-semibold text-navy-700 underline">Review official funding resources</Link>

                <CtaBanner
                    title="Need help reviewing written terms?"
                    description="Explore the official application portals and ask lenders for current written terms."
                    ctaLabel="Ask about funding options"
                    ctaUrl="/book-counselling?type=loan"
                />
            </div>
        </>
    );
}

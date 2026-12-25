import { LoanProviderIdentitySource } from '@/components/finance/loan-provider-identity-source';
import { loanProviderIdentityEvidence } from '@/lib/finance/loan-provider-evidence';
import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { CtaBanner, SectionCard } from '@/components/shared/content-blocks';
import { Badge, EmptyState } from '@/components/ui/primitives';
import { listLoanProviders } from '@/services/finance.service';
import { isDemoLoanProvider, recordedLoanRange, recordedLoanMoney, recordedLoanDuration, recordedLoanRate, recordedLoanPositiveFlag, LOAN_CATALOGUE_NOTICE } from '@/lib/finance/catalogue-trust';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';

export const metadata: Metadata = buildMetadata({
    title: 'Compare Education Loans — Rates, Limits & Processing Fees',
    description:
        'Side-by-side comparison of education loan providers: interest rate range, maximum sanction, collateral-free limit, moratorium, processing fee and turnaround time.',
    path: '/education-loans/compare',
});

export default async function CompareLoansPage() {
    const providers = (await listLoanProviders()).filter(provider => !isDemoLoanProvider(provider));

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
                eyebrow="Loan tools"
                title="Compare education loans"
                description="Side-by-side editorial fields, sorted by lender name. These are not current verified offers or rankings."
                breadcrumbs={[
                    { label: 'Home', href: '/' },
                    { label: 'Education loans', href: '/education-loans' },
                    { label: 'Compare' },
                ]}
            />

            <div className="shell space-y-4 py-6">
                <SectionCard title={`${providers.length} catalogue lender profiles`} icon="GitCompare">
                    {providers.length === 0 ? (
                        <EmptyState icon="Landmark" title="No non-demonstration lender profiles published" />
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[900px] text-left text-[12px]">
                                <thead>
                                    <tr className="border-b border-line text-[10px] uppercase tracking-wide text-ink-soft">
                                        <th className="py-2.5 pr-3">Lender</th>
                                        <th className="py-2.5 pr-3">Type</th>
                                        <th className="py-2.5 pr-3">Interest rate</th>
                                        <th className="py-2.5 pr-3">Max amount</th>
                                        <th className="py-2.5 pr-3">Collateral-free up to</th>
                                        <th className="py-2.5 pr-3">Moratorium</th>
                                        <th className="py-2.5 pr-3">Tenure</th>
                                        <th className="py-2.5 pr-3">Processing fee</th>
                                        <th className="py-2.5 pr-3">Turnaround</th>
                                        <th className="py-2.5">Abroad</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {[...providers]
                                        .sort((a, b) => a.name.localeCompare(b.name))
                                        .map((provider) => {
                                            const identityEvidence = loanProviderIdentityEvidence(provider);
                                            return (
                                            <tr key={String(provider._id)} className="border-b border-line/70 last:border-0">
                                                <td className="py-2.5 pr-3">
                                                    <Link
                                                        href={`/education-loans/${provider.slug}`}
                                                        className="font-bold text-ink hover:text-navy-700"
                                                    >
                                                        {provider.name}
                                                    </Link>
                                                    {provider.isFeatured ? (
                                                        <Badge tone="orange" className="ml-1.5">
                                                            Featured listing
                                                        </Badge>
                                                    ) : null}
                                                    {identityEvidence ? <LoanProviderIdentitySource evidence={identityEvidence} compact /> : null}
                                                </td>
                                                <td className="py-2.5 pr-3 text-ink-soft">{provider.providerType}</td>
                                                <td className="py-2.5 pr-3 font-bold text-ink">
                                                    {recordedLoanRange(provider.interestRateMin, provider.interestRateMax)}
                                                </td>
                                                <td className="py-2.5 pr-3 text-ink-soft">{recordedLoanMoney(provider.maxLoanAmount)}</td>
                                                <td className="py-2.5 pr-3 text-ink-soft">
                                                    {recordedLoanMoney(provider.maxLoanAmountWithoutCollateral)}
                                                </td>
                                                <td className="py-2.5 pr-3 text-ink-soft">{recordedLoanDuration(provider.moratoriumMonths, 'months')}</td>
                                                <td className="py-2.5 pr-3 text-ink-soft">{recordedLoanDuration(provider.maxTenureYears, 'years')}</td>
                                                <td className="py-2.5 pr-3 text-ink-soft">
                                                    {recordedLoanRate(provider.processingFeePercent)}
                                                </td>
                                                <td className="py-2.5 pr-3 text-ink-soft">{provider.processingTimeDays?.trim() || 'Not recorded'}</td>
                                                <td className="py-2.5">
                                                    {recordedLoanPositiveFlag(provider.coversAbroad)}
                                                </td>
                                            </tr>
                                        );})}
                                </tbody>
                            </table>
                        </div>
                    )}
                    <p className="mt-3 rounded-[10px] border border-orange-100 bg-orange-50 px-3 py-2 text-[11.5px] text-orange-700">
                        {LOAN_CATALOGUE_NOTICE}
                    </p>
                </SectionCard>

                <Link href="/education-funding" className="inline-block font-semibold text-navy-700 underline">Review official funding resources</Link>

                <CtaBanner
                    title="Not sure which lender fits your profile?"
                    description="Explore the official application portals and ask lenders for current written terms."
                    ctaLabel="Ask about funding options"
                    ctaUrl="/book-counselling?type=loan"
                />
            </div>
        </>
    );
}

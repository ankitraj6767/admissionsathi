import { OfficialLoanReferences } from '@/components/finance/official-loan-references';
import { readLoanCatalogue } from '@/lib/finance/loan-catalogue-read';
import { LoanProviderIdentitySource } from '@/components/finance/loan-provider-identity-source';
import { loanProviderIdentityEvidence, hasRecordedLoanTerms } from '@/lib/finance/loan-provider-evidence';
import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { CtaBanner, SectionCard } from '@/components/shared/content-blocks';
import { Badge, EmptyState, IconTile } from '@/components/ui/primitives';
import { listLoanProviders } from '@/services/finance.service';
import { LOAN_DOCUMENT_CHECKLIST } from '@/config/finance';
import { recordedLoanRange, recordedLoanMoney, recordedLoanDuration, LOAN_CATALOGUE_NOTICE } from '@/lib/finance/catalogue-trust';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd, buildItemListJsonLd } from '@/lib/seo/json-ld';

export const metadata: Metadata = buildMetadata({
    title: 'Education loans — Funding resources and repayment scenarios',
    description:
        'Explore recorded lender details, official funding sources and hypothetical loan repayment tools. Confirm actual terms directly with the lender.',
    path: '/education-loans',
});

const TOOLS = [
    { title: 'Repayment budget', detail: 'Model a chosen monthly payment', icon: 'ShieldCheck', url: '/education-loans/eligibility' },
    { title: 'EMI calculator', detail: 'Monthly EMI and full schedule', icon: 'Calculator', url: '/education-loans/calculator' },
    { title: 'Recorded lender details', detail: 'Compare catalogue fields with caveats', icon: 'GitCompare', url: '/education-loans/compare' },
    { title: 'Official funding resources', detail: 'Public schemes and loan portals', icon: 'Award', url: '/education-funding' },
];

export default async function EducationLoansPage() {
    const { providers, available } = await readLoanCatalogue(listLoanProviders);

    return (
        <>
            <JsonLd
                data={[
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: 'Education loans', href: '/education-loans' },
                    ]),
                    ...(providers.length > 0 ? [buildItemListJsonLd(
                        providers.map((p) => ({ name: p.name, url: `/education-loans/${p.slug}` })),
                        'Education loan providers',
                    )] : []),
                ]}
            />

            <PageHeader
                eyebrow="Loan & finance"
                title="Education loans"
                description="Explore public funding routes, view recorded lender details and model hypothetical repayments. Actual loan approval and terms are decided by financing institutions."
                breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Education loans' }]}
                actions={
                    <Link
                        href="/education-loans/calculator"
                        className="inline-flex h-10 items-center rounded-[10px] bg-orange px-4 text-[13px] font-bold text-white hover:bg-orange-600"
                    >
                        Calculate EMI
                    </Link>
                }
            />

            <div className="shell space-y-4 py-6">
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {TOOLS.map((tool) => (
                        <li key={tool.url}>
                            <Link
                                href={tool.url}
                                className="flex h-full items-start gap-3 rounded-panel border border-line bg-white p-4 shadow-card transition-all hover:-translate-y-0.5 hover:border-navy-200 hover:shadow-raised"
                            >
                                <IconTile icon={tool.icon} tone="green" />
                                <span>
                                    <span className="block text-[13px] font-extrabold text-ink">{tool.title}</span>
                                    <span className="mt-0.5 block text-[11.5px] text-ink-soft">{tool.detail}</span>
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>

                <div className="rounded-xl border border-line bg-white p-4 text-sm leading-relaxed text-ink-soft">
                    <p>{LOAN_CATALOGUE_NOTICE}</p>
                    <Link href="/education-funding" className="mt-2 inline-block font-semibold text-navy-700 underline">See independently reviewed official funding resources</Link>
                </div>

                <SectionCard
                    title={available ? `${providers.length} catalogue lender profiles` : 'Catalogue lender profiles temporarily unavailable'}
                    icon="Landmark"
                    actions={providers.length > 0 ? (
                        <Link href="/education-loans/compare" className="link-more">
                            Compare all →
                        </Link>
                    ) : undefined}
                >
                    {providers.length === 0 ? (
                        <EmptyState icon="Landmark" title={available ? "No non-demonstration lender profiles published" : "We could not confirm current catalogue availability"} />
                    ) : (
                        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {providers.map((provider) => {
                                const identityEvidence = loanProviderIdentityEvidence(provider);
                                return (
                                <li key={String(provider._id)}>
                                    <article className="flex h-full flex-col rounded-panel border border-line p-4">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <h3 className="text-[13.5px] font-extrabold text-ink">
                                                    <Link href={`/education-loans/${provider.slug}`} className="hover:text-navy-700">
                                                        {provider.name}
                                                    </Link>
                                                </h3>
                                                <p className="text-[11px] text-ink-soft">{provider.providerType}</p>
                                            </div>
                                            {provider.isFeatured ? <Badge tone="neutral">Featured listing</Badge> : null}
                                        </div>

                                        <p className="mt-2 line-clamp-2 text-[11.5px] text-ink-soft">{provider.summary}</p>

                                        {identityEvidence ? <LoanProviderIdentitySource evidence={identityEvidence} compact /> : null}
                                        {hasRecordedLoanTerms(provider) ? <dl className="mt-3 grid grid-cols-2 gap-2 text-[11.5px]">
                                            <div>
                                                <dt className="text-ink-soft">Interest</dt>
                                                <dd className="font-bold text-ink">
                                                    {recordedLoanRange(provider.interestRateMin, provider.interestRateMax)}
                                                </dd>
                                            </div>
                                            <div>
                                                <dt className="text-ink-soft">Max amount</dt>
                                                <dd className="font-bold text-ink">{recordedLoanMoney(provider.maxLoanAmount)}</dd>
                                            </div>
                                            <div>
                                                <dt className="text-ink-soft">Collateral-free up to</dt>
                                                <dd className="font-bold text-ink">
                                                    {recordedLoanMoney(provider.maxLoanAmountWithoutCollateral)}
                                                </dd>
                                            </div>
                                            <div>
                                                <dt className="text-ink-soft">Moratorium</dt>
                                                <dd className="font-bold text-ink">{recordedLoanDuration(provider.moratoriumMonths, 'months')}</dd>
                                            </div>
                                        </dl> : <p className="my-3 rounded-xl border border-line bg-muted/30 p-3 text-xs leading-relaxed text-ink-soft">Financial terms are not recorded. Check the lender&rsquo;s current written information.</p>}

                                        <div className="mt-auto flex gap-2 pt-3">
                                            <Link
                                                href={`/education-loans/${provider.slug}`}
                                                className="inline-flex h-9 flex-1 items-center justify-center rounded-[9px] border border-line text-[12px] font-bold text-ink hover:border-navy-200"
                                            >
                                                Details
                                            </Link>
                                            <Link
                                                href="/education-loans/calculator"
                                                className="inline-flex h-9 flex-1 items-center justify-center rounded-[9px] bg-navy text-[12px] font-bold text-white hover:bg-navy-800"
                                            >
                                                Calculate EMI
                                            </Link>
                                        </div>
                                    </article>
                                </li>
                            );})}
                        </ul>
                    )}
                </SectionCard>

                {providers.length === 0 ? <OfficialLoanReferences /> : null}

                <SectionCard id="documents" title="Documents to ask your lender about" icon="FileCheck">
                    <ul className="grid gap-2 sm:grid-cols-2">
                        {LOAN_DOCUMENT_CHECKLIST.map((document) => (
                            <li
                                key={document}
                                className="rounded-[10px] border border-line bg-muted/40 px-3 py-2 text-[12px] text-ink"
                            >
                                {document}
                            </li>
                        ))}
                    </ul>
                </SectionCard>

                <CtaBanner
                    title="Need help choosing a lender?"
                    description="Discuss your education funding questions and independently verify the lender’s written terms."
                    ctaLabel="Talk to a finance counsellor"
                    ctaUrl="/book-counselling?type=loan"
                    tone="teal"
                />
            </div>
        </>
    );
}

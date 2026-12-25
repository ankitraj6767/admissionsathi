import { LoanProviderIdentitySource } from '@/components/finance/loan-provider-identity-source';
import { loanProviderIdentityEvidence, hasRecordedLoanTerms } from '@/lib/finance/loan-provider-evidence';
import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/shared/page-header';
import {
    CtaBanner,
    DataNotice,
    FaqAccordion,
    KeyValueGrid,
    RichText,
    SectionCard,
} from '@/components/shared/content-blocks';
import { SafeLink } from '@/components/shared/safe-link';
import { ExternalLink } from 'lucide-react';
import { getLoanProvider } from '@/services/finance.service';
import { displayHost, safeWebUrl } from '@/lib/url';
import { isDemoLoanProvider, isDemoLoanProduct, recordedLoanRange, recordedLoanMoney, recordedLoanDuration, recordedLoanRate, recordedLoanPositiveFlag, LOAN_CATALOGUE_NOTICE } from '@/lib/finance/catalogue-trust';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';

export async function generateMetadata({
    params,
}: {
    params: Promise<{ providerSlug: string }>;
}): Promise<Metadata> {
    const { providerSlug } = await params;
    const detail = await getLoanProvider(providerSlug);
    if (!detail || isDemoLoanProvider(detail.provider)) {
        return buildMetadata({ title: 'Lender not found', path: `/education-loans/${providerSlug}`, noIndex: true });
    }
    const { provider } = detail;
    return buildMetadata({
        title: provider.seo?.title ?? `${provider.name} Education loan — Recorded lender profile`,
        description: provider.seo?.description ?? provider.summary,
        path: `/education-loans/${provider.slug}`,
    });
}

export default async function LoanProviderPage({
    params,
}: {
    params: Promise<{ providerSlug: string }>;
}) {
    const { providerSlug } = await params;
    const detail = await getLoanProvider(providerSlug);
    if (!detail || isDemoLoanProvider(detail.provider)) notFound();

    const { provider } = detail;
    const products = detail.products.filter(product => !isDemoLoanProduct(product));
    const applyHref = safeWebUrl(provider.applyUrl);
    const identityEvidence = loanProviderIdentityEvidence(provider);

    return (
        <>
            <JsonLd
                data={[
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: 'Education loans', href: '/education-loans' },
                        { label: provider.name, href: `/education-loans/${provider.slug}` },
                    ]),
                ]}
            />

            <PageHeader
                eyebrow={provider.providerType}
                title={provider.name}
                description={provider.summary}
                breadcrumbs={[
                    { label: 'Home', href: '/' },
                    { label: 'Education loans', href: '/education-loans' },
                    { label: provider.name },
                ]}
                actions={
                    <>
                        <Link
                            href="/education-loans/calculator"
                            className="inline-flex h-10 items-center rounded-[10px] bg-white px-4 text-[13px] font-bold text-navy-800"
                        >
                            Calculate EMI
                        </Link>
                        <Link
                            href="/book-counselling?type=loan"
                            className="inline-flex h-10 items-center rounded-[10px] bg-orange px-4 text-[13px] font-bold text-white hover:bg-orange-600"
                        >
                            Ask about funding
                        </Link>
                    </>
                }
            />

            <div className="shell py-6">
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
                    <div className="space-y-4">
                        {identityEvidence ? (
                            <SectionCard title="Source and lender identity" icon="ShieldCheck">
                                <LoanProviderIdentitySource evidence={identityEvidence} />
                            </SectionCard>
                        ) : null}
                        <SectionCard title="Recorded loan terms (unverified)" icon="Landmark">
                            {hasRecordedLoanTerms(provider) ? <KeyValueGrid
                                columns={4}
                                items={[
                                    {
                                        label: 'Interest rate',
                                        value: recordedLoanRange(provider.interestRateMin, provider.interestRateMax),
                                    },
                                    { label: 'Maximum sanction', value: recordedLoanMoney(provider.maxLoanAmount) },
                                    {
                                        label: 'Collateral-free up to',
                                        value: recordedLoanMoney(provider.maxLoanAmountWithoutCollateral),
                                    },
                                    { label: 'Moratorium', value: recordedLoanDuration(provider.moratoriumMonths, 'months') },
                                    { label: 'Maximum tenure', value: recordedLoanDuration(provider.maxTenureYears, 'years') },
                                    {
                                        label: 'Processing fee',
                                        value: recordedLoanRate(provider.processingFeePercent),
                                    },
                                    { label: 'Processing time', value: provider.processingTimeDays?.trim() || 'Not recorded' },
                                    { label: 'Study abroad', value: recordedLoanPositiveFlag(provider.coversAbroad) },
                                ]}
                            /> : <p className="rounded-xl border border-line bg-muted/30 p-4 text-sm leading-relaxed text-ink-soft">No loan rates, amounts, fees, repayment tenure or security conditions are recorded for this lender. Consult its official information and ask for the current written terms for your specific product.</p>}
                            <DataNotice
                                className="mt-3"
                                note={LOAN_CATALOGUE_NOTICE}
                            />
                        </SectionCard>

                        <SectionCard title="About this lender" icon="Info">
                            {provider.detailsHtml ? <RichText html={provider.detailsHtml} /> : <p className="text-sm text-ink-soft">For current product information, consult the lender’s official source.</p>}
                        </SectionCard>

                        <SectionCard title="Recorded eligibility guidance (confirm with lender)" icon="ShieldCheck">
                            {provider.eligibilityHtml ? <RichText html={provider.eligibilityHtml} /> : <p className="text-sm text-ink-soft">Eligibility is not recorded. The financing institution decides its own requirements.</p>}
                        </SectionCard>

                        {products.length > 0 ? (
                            <SectionCard title="Recorded loan products (unverified)" icon="Wallet">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-[12.5px]">
                                        <thead>
                                            <tr className="border-b border-line text-[10.5px] uppercase tracking-wide text-ink-soft">
                                                <th className="py-2 pr-3">Product</th>
                                                <th className="py-2 pr-3">Purpose</th>
                                                <th className="py-2 pr-3">Rate</th>
                                                <th className="py-2 pr-3">Amount</th>
                                                <th className="py-2">Collateral-free</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {products.map((product) => (
                                                <tr key={String(product._id)} className="border-b border-line/70 last:border-0">
                                                    <td className="py-2.5 pr-3 font-semibold text-ink">{product.name}</td>
                                                    <td className="py-2.5 pr-3 text-ink-soft">{product.purpose}</td>
                                                    <td className="py-2.5 pr-3 text-ink">
                                                        {recordedLoanRange(product.interestRateMin, product.interestRateMax)}
                                                    </td>
                                                    <td className="py-2.5 pr-3 text-ink-soft">
                                                        {recordedLoanRange(product.minAmount, product.maxAmount, 'money')}
                                                    </td>
                                                    <td className="py-2.5">
                                                        {recordedLoanPositiveFlag(product.collateralFree)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </SectionCard>
                        ) : null}

                        {provider.faqs?.length ? (
                            <SectionCard title="Recorded profile FAQs (verify terms)" icon="CircleHelp">
                                <FaqAccordion faqs={provider.faqs.map((f) => ({ question: f.question, answer: f.answer }))} />
                            </SectionCard>
                        ) : null}

                        {/*
                          `applyUrl` is editable in the admin but was never
                          rendered, so the lender's own application link had
                          nowhere to appear. Shown alongside the counselling CTA
                          rather than replacing it.
                        */}
                        {applyHref ? (
                            <SectionCard title={`Recorded application link for ${provider.name}`} icon="ExternalLink">
                                <p className="text-[12.5px] text-ink-soft">
                                    You will continue on {displayHost(applyHref)}. Admission Sathi does
                                    not process loan applications. Independently confirm this is the lender’s official site before sharing documents.
                                </p>
                                <SafeLink
                                    href={applyHref}
                                    showIcon={false}
                                    className="mt-2.5 h-10 rounded-[10px] bg-navy px-4 text-[13px] font-bold text-white hover:bg-navy-800"
                                    data-analytics="loan_apply_click"
                                >
                                    Open recorded lender link
                                    <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                                    <span className="sr-only">(opens in a new tab)</span>
                                </SafeLink>
                            </SectionCard>
                        ) : null}

                        <CtaBanner
                            title={`Applying to ${provider.name}?`}
                            description="Review the lender’s official criteria and required documents before submitting."
                            ctaLabel="Get free help"
                            ctaUrl="/book-counselling?type=loan"
                        />
                    </div>

                    <aside className="space-y-4">
                        <SectionCard title="Recorded document checklist" icon="FileCheck">
                            <ul className="list-disc space-y-1.5 pl-5 text-[12px] text-ink-soft">
                                {(provider.documentsRequired ?? []).map((document) => (
                                    <li key={document}>{document}</li>
                                ))}
                            </ul>
                            {!provider.documentsRequired?.length ? <p className="text-sm text-ink-soft">No lender-specific checklist recorded.</p> : null}
                        </SectionCard>

                        <SectionCard title="Next steps" icon="Route">
                            <ul className="space-y-2 text-[12.5px]">
                                <li>
                                    <Link href="/education-loans/eligibility" className="font-semibold text-navy-600 hover:text-orange">
                                        Model a repayment budget →
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/education-loans/calculator" className="font-semibold text-navy-600 hover:text-orange">
                                        Calculate your EMI →
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/education-loans/compare" className="font-semibold text-navy-600 hover:text-orange">
                                        Compare with other lenders →
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/scholarships" className="font-semibold text-navy-600 hover:text-orange">
                                        Reduce the loan with a scholarship →
                                    </Link>
                                </li>
                            </ul>
                        </SectionCard>
                    </aside>
                </div>
            </div>
        </>
    );
}

export const dynamicParams = false;
export async function generateStaticParams() {
    const { publishedParams } = await import('@/services/static-catalog');
    return (await publishedParams('provider')).map(({ slug }) => ({ providerSlug: slug }));
}

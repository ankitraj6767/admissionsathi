import { LoanProviderIdentitySource } from '@/components/finance/loan-provider-identity-source';
import { loanProviderIdentityEvidence, hasRecordedLoanTerms, recordedLoanInformationUrl } from '@/lib/finance/loan-provider-evidence';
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
import { readLoanDetail } from '@/lib/finance/loan-catalogue-read';
import { displayHost } from '@/lib/url';
import { isDemoLoanProvider, isDemoLoanProduct, recordedLoanRange, recordedLoanMoney, recordedLoanDuration, recordedLoanRate, recordedLoanPositiveFlag, LOAN_CATALOGUE_NOTICE } from '@/lib/finance/catalogue-trust';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';

export async function generateMetadata({
    params,
}: {
    params: Promise<{ providerSlug: string }>;
}): Promise<Metadata> {
    const { providerSlug } = await params;
    const {detail,available} = await readLoanDetail(()=>getLoanProvider(providerSlug));
    if (!detail || isDemoLoanProvider(detail.provider)) {
        return buildMetadata({ title: available ? 'Lender not found' : 'Lender temporarily unavailable', path: `/education-loans/${providerSlug}`, noIndex: true });
    }
    const { provider } = detail;
    return buildMetadata({
        title: provider.seo?.title ?? `${provider.name} Education loan — Recorded lender profile`,
        description: provider.seo?.description ?? provider.summary,
        path: `/education-loans/${provider.slug}`,
        noIndex: provider.seo?.noIndex,
        noFollow: provider.seo?.noFollow,
    });
}

export default async function LoanProviderPage({
    params,
}: {
    params: Promise<{ providerSlug: string }>;
}) {
    const { providerSlug } = await params;
    const {detail,available} = await readLoanDetail(()=>getLoanProvider(providerSlug));
    if (!detail && !available) return <><PageHeader title="Lender profile temporarily unavailable" description="We could not load the recorded profile. That does not indicate lender availability." /><div className="shell py-6"><Link href="/education-loans" className="font-bold underline">Back to lender catalogue</Link><p className="mt-3"><Link href="/education-funding" className="font-bold underline">Official funding resources</Link></p></div></>;
    if (!detail || isDemoLoanProvider(detail.provider)) notFound();

    const { provider } = detail;
    const products = detail.products.filter(product => !isDemoLoanProduct(product));
    const applyHref = recordedLoanInformationUrl(provider.applyUrl);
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
                <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
                    <div className="min-w-0 space-y-4">
                        {!available ? <DataNotice note="Some recorded profile information is temporarily unavailable. The available fields do not establish current terms or approval."/> : null}
                        {identityEvidence ? (
                            <SectionCard title="Source and lender identity" icon="ShieldCheck">
                                <LoanProviderIdentitySource evidence={identityEvidence} />
                            </SectionCard>
                        ) : null}
                        <SectionCard title="Recorded loan terms (unverified)" icon="Landmark">
                            {hasRecordedLoanTerms(provider) ? <KeyValueGrid
                                columns={2}
                                items={[
                                    {
                                        label: 'Recorded interest (%) · period not recorded',
                                        value: recordedLoanRange(provider.interestRateMin, provider.interestRateMax),
                                    },
                                    { label: 'Recorded maximum amount (INR)', value: recordedLoanMoney(provider.maxLoanAmount) },
                                    {
                                        label: 'Recorded collateral-free limit (INR)',
                                        value: recordedLoanMoney(provider.maxLoanAmountWithoutCollateral),
                                    },
                                    { label: 'Recorded security threshold (INR)', value: recordedLoanMoney(provider.collateralRequiredAbove) },
                                    { label: 'Moratorium', value: recordedLoanDuration(provider.moratoriumMonths, 'months') },
                                    { label: 'Maximum tenure', value: recordedLoanDuration(provider.maxTenureYears, 'years') },
                                    {
                                        label: 'Processing fee',
                                        value: recordedLoanRate(provider.processingFeePercent),
                                    },
                                    { label: 'Recorded fee note', value: provider.processingFeeNote?.trim() || 'Not recorded' },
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

                        {products.length > 0 ? <SectionCard title="Recorded loan products (unverified)" icon="Wallet">
                            <p className="mb-3 text-sm text-ink-soft">These are recorded product fields, not offers or approvals. Rate periods are not recorded.</p>
                            <ul className="space-y-3">{products.map(product=><li key={String(product._id)} className="min-w-0 break-words rounded-xl border border-line p-3">
                                <h3 className="text-base font-bold text-ink">{product.name}</h3>
                                <p className="mt-1 text-sm text-ink-soft">{product.purpose}</p>
                                <KeyValueGrid className="mt-3" columns={2} items={[
                                    {label:'Recorded interest (%) · period not recorded',value:recordedLoanRange(product.interestRateMin,product.interestRateMax)},
                                    {label:'Recorded loan amount (INR)',value:recordedLoanRange(product.minAmount,product.maxAmount,'money')},
                                    {label:'Recorded maximum tenure',value:recordedLoanDuration(product.tenureYearsMax,'years')},
                                    {label:'Recorded moratorium',value:recordedLoanDuration(product.moratoriumMonths,'months')},
                                    {label:'Recorded processing fee',value:recordedLoanRate(product.processingFeePercent)},
                                    {label:'Collateral-free',value:recordedLoanPositiveFlag(product.collateralFree)},
                                ]}/>
                                {product.featuresHtml ? <div className="mt-3"><RichText html={product.featuresHtml}/></div> : null}
                            </li>)}</ul>
                        </SectionCard> : <SectionCard title="Loan products" icon="Wallet"><p className="text-sm text-ink-soft">{available ? 'No active non-demonstration products recorded. Confirm the lender’s current written information.' : 'Product records currently unavailable.'}</p></SectionCard>}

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
                                    className="mt-2.5 min-h-11 rounded-[10px] bg-navy px-4 text-[13px] font-bold text-white hover:bg-navy-800"
                                    data-analytics="loan_apply_click"
                                >
                                    Open recorded lender link
                                    <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                                    <span className="sr-only">(opens in a new tab)</span>
                                </SafeLink>
                            </SectionCard>
                        ) : <SectionCard title="Recorded application link" icon="ExternalLink"><p className="text-sm text-ink-soft">No safe public application link recorded. Confirm information using the lender’s official source.</p></SectionCard>}

                        <CtaBanner
                            title={`Applying to ${provider.name}?`}
                            description="Review the lender’s official criteria and required documents before submitting."
                            ctaLabel="Request funding guidance"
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
                                        Explore scholarship references →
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

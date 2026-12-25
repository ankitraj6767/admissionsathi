import { OfficialLoanReferences } from '@/components/finance/official-loan-references';
import { readLoanCatalogue } from '@/lib/finance/loan-catalogue-read';
import { LoanProviderCatalogue } from '@/components/finance/loan-provider-catalogue';
import { publicLoanProfile } from '@/lib/finance/loan-public-profile';
import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { CtaBanner, SectionCard } from '@/components/shared/content-blocks';
import { EmptyState, IconTile } from '@/components/ui/primitives';
import { listLoanProviders } from '@/services/finance.service';
import { LOAN_DOCUMENT_CHECKLIST } from '@/config/finance';
import { LOAN_CATALOGUE_NOTICE } from '@/lib/finance/catalogue-trust';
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
                variant="directory"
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
                    title={available ? `${providers.length} loaded catalogue lender profiles` : 'Catalogue lender profiles temporarily unavailable'}
                    icon="Landmark"
                    actions={providers.length > 0 ? (
                        <Link href="/education-loans/compare" className="link-more">
                            Compare profiles →
                        </Link>
                    ) : undefined}
                >
                    {providers.length === 0 ? (
                        <EmptyState icon="Landmark" title={available ? "No non-demonstration lender profiles published" : "We could not confirm current catalogue availability"} description="Browse independent official funding references below. This does not establish the availability of loans." />
                    ) : (
                        <LoanProviderCatalogue profiles={providers.map(publicLoanProfile)} available={available} />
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

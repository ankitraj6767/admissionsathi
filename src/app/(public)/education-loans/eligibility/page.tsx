import type { Metadata } from 'next';
import { PageHeader } from '@/components/shared/page-header';
import { CtaBanner, SectionCard } from '@/components/shared/content-blocks';
import { EligibilityChecker } from '@/components/finance/eligibility-checker';
import { LOAN_DOCUMENT_CHECKLIST } from '@/config/finance';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';

export const metadata: Metadata = buildMetadata({
    title: 'Education loan repayment budget — Hypothetical planning tool',
    description:
        'Model a hypothetical monthly education loan payment under your own interest and tenure assumptions. Not a loan eligibility or approval check.',
    path: '/education-loans/eligibility',
});

export default function LoanEligibilityPage() {
    return (
        <>
            <JsonLd
                data={buildBreadcrumbJsonLd([
                    { label: 'Home', href: '/' },
                    { label: 'Education loans', href: '/education-loans' },
                    { label: 'Eligibility', href: '/education-loans/eligibility' },
                ])}
            />

            <PageHeader
                eyebrow="Loan tools"
                title="Model an education loan repayment budget"
                description="Choose a hypothetical principal, interest rate, term and monthly payment budget. Actual approval and terms are determined by the lender, not this tool."
                breadcrumbs={[
                    { label: 'Home', href: '/' },
                    { label: 'Education loans', href: '/education-loans' },
                    { label: 'Eligibility' },
                ]}
            />

            <div className="shell space-y-4 py-6">
                <EligibilityChecker />

                <SectionCard title="Questions to ask the lender" icon="ShieldCheck">
                    <ul className="list-disc space-y-1.5 pl-5 text-[12.5px] text-ink-soft">
                        <li>What documents and applicant criteria does the lender require?</li>
                        <li>Is the particular institute and course covered by the product?</li>
                        <li>What interest rate, annual percentage rate and charges appear in the written Key Facts Statement?</li>
                        <li>What security, if any, is required for that specific product?</li>
                        <li>How and when is moratorium interest paid?</li>
                    </ul>
                </SectionCard>

                <SectionCard title="Documents to ask your lender about" icon="FileCheck">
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
                    title="Understand your funding options"
                    description="Use official funding resources and ask lenders directly about their written requirements."
                    ctaLabel="Talk to a finance counsellor"
                    ctaUrl="/book-counselling?type=loan"
                    tone="teal"
                />
            </div>
        </>
    );
}

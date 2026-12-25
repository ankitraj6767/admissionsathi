import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { CtaBanner, FaqAccordion, SectionCard } from '@/components/shared/content-blocks';
import { LoanCalculator } from '@/components/finance/loan-calculator';
import { LOAN_FAQS } from '@/config/finance';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd, buildFaqJsonLd } from '@/lib/seo/json-ld';

export const metadata: Metadata = buildMetadata({
    title: 'Education Loan EMI Calculator — Monthly EMI & Full Schedule',
    description:
        'Calculate your education loan EMI with moratorium interest, processing fee, total interest and a downloadable month-by-month amortisation schedule.',
    path: '/education-loans/calculator',
});

export default async function LoanCalculatorPage() {
    const faqJson = buildFaqJsonLd(LOAN_FAQS);

    return (
        <>
            <JsonLd
                data={[
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: 'Education loans', href: '/education-loans' },
                        { label: 'EMI calculator', href: '/education-loans/calculator' },
                    ]),
                    ...(faqJson ? [faqJson] : []),
                ]}
            />

            <PageHeader
                eyebrow="Loan tools"
                title="Education loan EMI calculator"
                description="Model hypothetical repayments under editable fixed-interest assumptions, including moratorium interest and the selected fee. Not a lender offer or sanction."
                breadcrumbs={[
                    { label: 'Home', href: '/' },
                    { label: 'Education loans', href: '/education-loans' },
                    { label: 'EMI calculator' },
                ]}
            />

            <div className="shell space-y-4 py-6">
                <LoanCalculator />

                <SectionCard title="How to read these numbers" icon="Info">
                    <ul className="list-disc space-y-1.5 pl-5 text-[12.5px] text-ink-soft">
                        <li>
                            <strong className="text-ink">Moratorium interest</strong> in this model is simple interest on the full starting amount, capitalised before monthly repayments begin.
                        </li>
                        <li>
                            <strong className="text-ink">Total principal and interest paid</strong> includes both original principal and interest over the assumed loan period. The selected fee is added to the total modelled outflow.
                        </li>
                        <li>
                            For the same positive fixed rate, a longer repayment period generally reduces the monthly instalment while increasing interest. Actual prepayment charges and terms vary.
                        </li>
                    </ul>
                </SectionCard>

                <SectionCard title="Official borrowing resources" icon="Landmark">
                    <p className="text-sm leading-relaxed text-ink-soft">Review the lender&rsquo;s written terms and applicable Key Facts Statement, including APR and charges. See <a href="https://rbi.org.in/scripts/NotificationUser.aspx?Id=12663" className="font-bold text-navy-700 underline">RBI&rsquo;s KFS guidance</a> and <Link href="/education-funding" className="font-bold text-navy-700 underline">official education funding resources</Link>.</p>
                </SectionCard>

                <SectionCard title="Education loan FAQs" icon="CircleHelp">
                    <FaqAccordion faqs={LOAN_FAQS} />
                </SectionCard>

                <CtaBanner
                    title="Explore your funding options"
                    description="Check the lender’s current terms and official funding resources before deciding."
                    ctaLabel="Talk to a finance counsellor"
                    ctaUrl="/book-counselling?type=loan"
                />
            </div>
        </>
    );
}

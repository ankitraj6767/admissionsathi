import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';
import {
    FUNDING_CATEGORIES,
    FUNDING_SOURCE_CHECKED_ON,
    INTEREST_SUBVENTION_CLAIM_NOTICE,
    fundingResourcesByCategory,
} from '@/config/education-funding';

export const metadata: Metadata = buildMetadata({
    title: 'Education funding in India | Official scholarships, loan portals and financial education',
    description: 'Find official government scholarships, education loan and interest subsidy portals, responsible borrowing guidance and student financial literacy resources.',
    path: '/education-funding',
});

const breadcrumb = [{ label: 'Home', href: '/' }, { label: 'Education funding', href: '/education-funding' }];
const externalLinkClass = 'break-words font-semibold text-navy-700 underline decoration-1 underline-offset-4 hover:text-navy-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4';

export default function EducationFundingPage() {
    return (
        <>
            <JsonLd data={buildBreadcrumbJsonLd(breadcrumb)} />
            <PageHeader
                eyebrow="Student finance"
                title="Fund your education with confidence"
                description="Start with public scholarships. Understand official loan and interest-support routes, then compare real borrowing costs before choosing."
                breadcrumbs={breadcrumb}
            />
            <div className="shell space-y-8 py-7">
                <div className="rounded-2xl border border-line bg-white p-5 shadow-card md:p-7">
                    <p className="text-sm font-semibold text-ink">Official resources, independently organised by AdmissionSathi</p>
                    <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                        Source links reviewed <time dateTime={FUNDING_SOURCE_CHECKED_ON}>26 December 2026</time>. These are information and application channels, not offers of guaranteed funding, current rate quotes or individual eligibility recommendations. Recheck official scheme conditions and application dates.
                    </p>
                    <nav className="mt-4 flex flex-wrap gap-2" aria-label="Funding resource categories">
                        {FUNDING_CATEGORIES.map((category) => (
                            <a key={category.id} href={'#' + category.id} className="rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink hover:border-navy-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">{category.label}</a>
                        ))}
                    </nav>
                </div>

                <aside aria-labelledby="interest-notice-heading" className="rounded-2xl border border-orange-200 bg-orange-50 p-5">
                    <h2 id="interest-notice-heading" className="text-base font-bold text-ink">Reported bank claim deadline: {INTEREST_SUBVENTION_CLAIM_NOTICE.referenceYear}</h2>
                    <p className="mt-2 text-sm leading-relaxed text-ink">{INTEREST_SUBVENTION_CLAIM_NOTICE.text}</p>
                    <a href={INTEREST_SUBVENTION_CLAIM_NOTICE.sourceUrl} className={externalLinkClass + ' mt-3 inline-block'}>Read official PM-Vidyalaxmi notice and FAQs</a>
                </aside>

                {FUNDING_CATEGORIES.map((category) => (
                    <section key={category.id} id={category.id} aria-labelledby={category.id + '-heading'} className="scroll-mt-28">
                        <h2 id={category.id + '-heading'} className="text-xl font-extrabold text-ink md:text-2xl">{category.label}</h2>
                        <p className="mt-1 text-sm text-ink-soft">{category.description}</p>
                        <ul className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                            {fundingResourcesByCategory(category.id).map((item) => (
                                <li key={item.id} className="flex min-w-0 flex-col rounded-2xl border border-line bg-white p-5 shadow-card">
                                    <h3 className="text-base font-extrabold leading-snug text-ink">{item.title}</h3>
                                    <p className="mt-1 text-xs font-medium text-ink-soft">{item.publisher}</p>
                                    <p className="mt-4 text-sm leading-relaxed text-ink">{item.description}</p>
                                    <p className="my-4 rounded-xl border border-line bg-muted/30 p-3 text-sm leading-relaxed text-ink-soft"><strong className="text-ink">Next step: </strong>{item.nextStep}</p>
                                    <div className="mt-auto space-y-2 text-sm">
                                        <a href={item.sourceUrl} className={externalLinkClass + ' block'}>Official source: {item.title}</a>
                                        {item.portalUrl && item.portalUrl !== item.sourceUrl ? <a href={item.portalUrl} className={externalLinkClass + ' block'}>Visit {item.title} portal</a> : null}
                                        <p className="pt-1 text-xs text-ink-soft">Reviewed <time dateTime={item.checkedOn}>{item.checkedOn}</time></p>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </section>
                ))}

                <section aria-labelledby="funding-checklist-heading" className="rounded-2xl border border-line bg-white p-5 shadow-card md:p-7">
                    <h2 id="funding-checklist-heading" className="text-xl font-extrabold text-ink">Build a realistic education budget</h2>
                    <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-ink-soft">
                        <li>Write down the institution’s official tuition, hostel or rent, travel and other study expenses.</li>
                        <li>Subtract only confirmed grants, scholarships and available savings; do not count unapproved aid.</li>
                        <li>Identify the remaining funding gap. If borrowing, ask the lender for its written cost and repayment schedule.</li>
                        <li>Compare repayment under conservative income assumptions; never treat historical college placement statistics as a salary guarantee.</li>
                        <li>Keep personal and banking documents on the verified official portal or with your lender, not in public discussion threads.</li>
                    </ol>
                    <div className="mt-5 flex flex-wrap gap-3">
                        <Link href="/education-cost-planner" className="inline-flex min-h-11 items-center rounded-xl bg-navy px-4 py-2 text-sm font-bold text-white hover:bg-navy-800">Build a private education cost plan</Link>
                        <Link href="/scholarships" className="rounded-xl border border-line px-4 py-2 text-sm font-bold text-navy-700 hover:border-navy-700">Browse AdmissionSathi scholarships</Link>
                        <Link href="/education-loans/calculator" className="rounded-xl border border-line px-4 py-2 text-sm font-bold text-navy-700 hover:border-navy-700">Model loan repayments</Link>
                    </div>
                    <p className="mt-3 text-xs text-ink-soft">Calculator outputs are estimates based on the inputs you select, not lender quotes or approval decisions.</p>
                </section>
            </div>
        </>
    );
}

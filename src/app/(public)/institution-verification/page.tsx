import { ArrowUpRight, BadgeCheck, History, ShieldCheck } from 'lucide-react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { Breadcrumbs } from '@/components/shared/page-header';
import { InstitutionVerificationDirectory } from '@/components/verification/institution-verification-directory';
import { NIRF_EDITION_REVIEW, VERIFICATION_AUTHORITIES, VERIFICATION_REVIEWED_LABEL, VERIFICATION_REVIEWED_ON } from '@/config/institution-verification';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';

export const metadata = buildMetadata({
    title: 'Verify Indian colleges, qualifications and institutional recognition | Official regulator directory',
    description: 'Find official UGC, AICTE, NMC, PCI, Council of Architecture, NBA, dental, nursing and other regulator resources to check admission-year recognition, approvals and accreditation.',
    path: '/institution-verification',
});

const breadcrumb = [{ label: 'Home', href: '/' }, { label: 'Colleges', href: '/colleges' }, { label: 'Institution verification', href: '/institution-verification' }];

export default function InstitutionVerificationPage() {
    return (
        <>
            <JsonLd data={buildBreadcrumbJsonLd(breadcrumb)} />
            <section className="bg-linear-to-br from-navy-900 via-navy-800 to-navy-600 text-white">
                <div className="shell py-8 md:py-12">
                    <Breadcrumbs tone="dark" items={breadcrumb} />
                    <div className="mt-5 max-w-4xl">
                        <p className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold text-white"><ShieldCheck className="h-4 w-4" aria-hidden="true" /> Check official evidence before you enrol</p>
                        <h1 className="mt-4 text-[clamp(2rem,5vw,3.5rem)] font-extrabold leading-tight tracking-tight text-white">Verify your college and qualification</h1>
                        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-white/90 sm:text-base">Find official Indian regulatory, recognition and accreditation resources. Know what to check for the exact campus, programme, academic year and study mode, before relying on a college claim.</p>
                        <p className="mt-5 text-sm font-semibold">{VERIFICATION_AUTHORITIES.length} authority references · Independent guidance · No personal information required</p>
                    </div>
                </div>
            </section>

            <div className="shell space-y-6 py-6 md:py-8">
                <aside className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-6" aria-labelledby="verification-scope-heading">
                    <h2 id="verification-scope-heading" className="text-base font-extrabold text-ink">A navigation guide, not a verified-institution list</h2>
                    <p className="mt-2 text-sm leading-relaxed text-ink-soft">AdmissionSathi independently organised official sources reviewed <time dateTime={VERIFICATION_REVIEWED_ON}>{VERIFICATION_REVIEWED_LABEL}</time>. This page does not query regulator databases for a chosen college, certify recognition, determine legal applicability, or replace current official decisions.</p>
                </aside>
                <section aria-labelledby="ranking-recognition-heading" className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
                        <div className="flex gap-2"><History className="mt-0.5 h-5 w-5 shrink-0 text-navy-700" aria-hidden="true" /><h2 id="ranking-recognition-heading" className="text-base font-extrabold text-ink">Rank is not recognition or accreditation</h2></div>
                        <p className="mt-2 text-sm leading-relaxed text-ink-soft">NIRF ranks are edition- and category-specific historical comparisons. Recognition concerns degree-awarding authority; regulatory approval may apply to an institution or programme; accreditation assesses quality with its own scope and validity. None is an admission or employment guarantee.</p>
                    </div>
                    <div className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
                        <div className="flex gap-2"><BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-navy-700" aria-hidden="true" /><h2 className="text-base font-extrabold text-ink">NIRF edition review: {NIRF_EDITION_REVIEW.latestPublishedEditionObserved}</h2></div>
                        <p className="mt-2 text-sm leading-relaxed text-ink-soft">{NIRF_EDITION_REVIEW.reviewSummary} The review is dated and does not mean a later edition cannot be released.</p>
                        <div className="mt-2 flex flex-wrap gap-x-4">
                            <a className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2" href={NIRF_EDITION_REVIEW.publishedEditionUrl} target="_blank" rel="noopener noreferrer">Official 2025 edition <ArrowUpRight className="h-4 w-4" aria-hidden="true" /><span className="sr-only"> (opens in new tab)</span></a>
                            <a className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2" href={NIRF_EDITION_REVIEW.issuerUrl} target="_blank" rel="noopener noreferrer">Check the latest NIRF archive <ArrowUpRight className="h-4 w-4" aria-hidden="true" /><span className="sr-only"> (opens in new tab)</span></a>
                        </div>
                    </div>
                </section>

                <section className="rounded-2xl border border-line bg-white p-5 shadow-card sm:p-6" aria-labelledby="ugc-source-catalogue-heading">
                    <h2 id="ugc-source-catalogue-heading" className="text-xl font-extrabold text-navy-900">Search the UGC institution listing snapshot</h2>
                    <p className="mt-2 text-sm leading-relaxed text-ink-soft">Explore source-linked college and university identities and printed institution details. These are registry references, not a guarantee of current admission or programme approval.</p>
                    <Link href="/official-institution-catalogue" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-navy px-4 py-2 text-sm font-bold text-white hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2">Explore official institution listings →</Link>
                </section>
                <InstitutionVerificationDirectory />
                <section className="rounded-2xl border border-line bg-white p-5 shadow-card sm:p-7">
                    <h2 className="text-xl font-extrabold text-ink">Continue researching your options</h2>
                    <p className="mt-2 text-sm leading-relaxed text-ink-soft">Compare institution-specific information, identify source gaps and use verified official counselling resources before finalising your choice.</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                        <Link href="/colleges" className="inline-flex min-h-11 items-center rounded-xl bg-navy-700 px-4 py-2 text-sm font-bold text-white hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2">Browse colleges</Link>
                        <Link href="/college-decision" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 py-2 text-sm font-bold text-navy-700 hover:border-navy-700 focus-visible:outline-2 focus-visible:outline-offset-2">Compare your options</Link>
                        <Link href="/counselling-authorities" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 py-2 text-sm font-bold text-navy-700 hover:border-navy-700 focus-visible:outline-2 focus-visible:outline-offset-2">Official counselling authorities</Link>
                    </div>
                </section>
            </div>
        </>
    );
}

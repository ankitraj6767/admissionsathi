import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';
import { loadScholarshipFinderData } from '@/lib/scholarship-finder-data';
import { ScholarshipFinderBoard } from '@/components/scholarship-finder/scholarship-finder-board';
import { RegionalScholarshipReferences } from '@/components/scholarship-finder/regional-scholarship-references';
import { formatAdmissionDate } from '@/lib/admission-calendar';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = buildMetadata({
    title: 'Scholarship Finder | Reviewed AY 2026–27 Official Schemes',
    description: 'Browse source-linked scholarship schemes by documented study stage, focus, region and application window. No personal financial data, eligibility prediction or guarantee.',
    path: '/scholarship-finder',
});

export default function ScholarshipFinderPage() {
    const data = loadScholarshipFinderData();
    // Request-time timestamp for the listed Indian date window, not a live portal check.
    // eslint-disable-next-line react-hooks/purity
    const initialNow = Date.now();
    return <>
        <JsonLd data={buildBreadcrumbJsonLd([{ label: 'Home', href: '/' }, { label: 'Scholarship finder', href: '/scholarship-finder' }])} />
        <section className="bg-linear-to-br from-navy-900 via-navy-800 to-navy-600 text-white">
            <div className="shell py-7 md:py-12">
                <nav aria-label="Breadcrumb" className="flex flex-wrap gap-2 text-xs text-navy-50"><Link href="/" className="hover:underline">Home</Link><span aria-hidden="true">›</span><span aria-current="page">Scholarship finder</span></nav>
                <div className="mt-5 max-w-3xl">
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-200">Student funding · AY 2026–27</p>
                    <h1 className="mt-2 font-display text-[clamp(1.9rem,4vw,3.05rem)] font-extrabold leading-tight tracking-tight text-white">Find scholarships to investigate</h1>
                    <p className="mt-3 text-sm leading-relaxed text-navy-50 md:text-base">Browse reviewed official schemes, understand the published rules, and confirm the full conditions with the issuer before applying. No individual eligibility or award is predicted.</p>
                    <ul className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">{['Official-source snapshot', 'No personal information required', 'No award guarantees'].map(label => <li key={label} className="rounded-full border border-white/25 bg-white/10 px-3 py-1.5">✓ {label}</li>)}</ul>
                </div>
            </div>
        </section>
        <div className="shell min-w-0 space-y-5 py-6 md:py-8">
            <aside className="rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
                <h2 className="font-extrabold text-navy-900">Reviewed snapshot, not live eligibility</h2>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">Source manifest reviewed {data.reviewedOn ? <time dateTime={data.reviewedOn}>{formatAdmissionDate(data.reviewedOn)}</time> : 'date unavailable'}. These are selected AY 2026–27 schemes, not every scholarship in India. Published dates may change; read the latest official notices and confirm fresh versus renewal windows. A date-status badge does not confirm portal availability or personal eligibility.</p>
            </aside>
            <ScholarshipFinderBoard data={data} initialNow={initialNow} />
            <RegionalScholarshipReferences />
            <section className="rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
                <h2 className="text-lg font-extrabold text-navy-900">Before you apply</h2>
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-ink-soft">
                    <li>Read the current full issuer rules and confirm the exact programme, entry year, institution list and application cycle.</li>
                    <li>Check every required criterion privately, including any applicable income, domicile, category, merit, concurrent funding and renewal provisions.</li>
                    <li>Confirm the official deadline and whether applications are open. Keep identity, certificate, bank and income documents on the verified official portal only.</li>
                    <li>Do not count a scholarship in your education budget until the issuer confirms the award.</li>
                </ol>
                <nav aria-label="Continue funding research" className="mt-4 flex flex-wrap gap-3 text-sm font-bold text-navy-700 underline"><Link href="/scholarships">Browse scholarships</Link><Link href="/education-funding">Explore education funding</Link><Link href="/admission-calendar">Check listed dates</Link><Link href="/admission-planner">Plan applications</Link></nav>
            </section>
        </div>
    </>;
}

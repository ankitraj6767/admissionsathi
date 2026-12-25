import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';
import { buildMetadata } from '@/lib/seo/metadata';
import { COUNSELLING_CHECKLIST, COUNSELLING_SOURCES_REVIEWED_ON, EXAM_REGISTRATION_PORTALS } from '@/config/counselling-authorities';
import { reviewedCounsellingRoutes } from '@/lib/counselling-authorities';
import { AuthorityDirectory } from '@/components/counselling-authorities/authority-directory';
import { OfficialAuthorityLink } from '@/components/counselling-authorities/official-route-card';
import { formatAdmissionDate } from '@/lib/admission-calendar';

export const metadata: Metadata = buildMetadata({
    title: 'Official Counselling Authorities in India | Seat Allocation Directory',
    description: 'Find source-linked JoSAA, CSAB, MCC, AACCC and selected state/UT counselling portals. Distinguish entrance exam registration from seat counselling.',
    path: '/counselling-authorities',
});

export default function CounsellingAuthoritiesPage() {
    const routes = reviewedCounsellingRoutes();
    return <>
        <JsonLd data={buildBreadcrumbJsonLd([{ label: 'Home', href: '/' }, { label: 'Counselling authorities', href: '/counselling-authorities' }])} />
        <section className="bg-linear-to-br from-navy-900 via-navy-800 to-navy-600 text-white">
            <div className="shell py-7 md:py-12">
                <nav aria-label="Breadcrumb" className="flex flex-wrap gap-2 text-xs text-navy-50"><Link href="/" className="hover:underline">Home</Link><span aria-hidden="true">›</span><span aria-current="page">Counselling authorities</span></nav>
                <div className="mt-5 max-w-3xl">
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-200">Official admissions navigation</p>
                    <h1 className="mt-2 font-display text-[clamp(1.9rem,4vw,3.05rem)] font-extrabold leading-tight tracking-tight text-white">Know who allocates your seat</h1>
                    <p className="mt-3 text-sm leading-relaxed text-navy-50 md:text-base">Entrance exams, counselling and university admissions can be separate processes. Find the official authority responsible for the route you are investigating, then confirm the latest rules directly.</p>
                    <ul className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">{[routes.length + ' reviewed routes', 'Official source links', 'No personal information required'].map(label => <li key={label} className="rounded-full border border-white/25 bg-white/10 px-3 py-1.5">✓ {label}</li>)}</ul>
                </div>
            </div>
        </section>
        <div className="shell min-w-0 space-y-5 py-6 md:py-8">
            <aside className="rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
                <h2 className="font-extrabold text-navy-900">Start with the official current cycle</h2>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">Portals and source scope reviewed <time dateTime={COUNSELLING_SOURCES_REVIEWED_ON}>{formatAdmissionDate(COUNSELLING_SOURCES_REVIEWED_ON)}</time>. Some linked examples describe the 2026–27 cycle. This directory is not a live availability check or a 2027 admission guarantee. Confirm the current official business rules, institute list and dates before applying. Admission Sathi is not a seat allocation authority.</p>
            </aside>
            <section aria-labelledby="exam-versus-counselling" className="rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
                <h2 id="exam-versus-counselling" className="text-lg font-extrabold text-navy-900">1. Register for the examination separately where required</h2>
                <p className="mt-1 text-sm text-ink-soft">Examples of official exam portals. An examination application or rank is not the same as registering for a counselling round.</p>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">{EXAM_REGISTRATION_PORTALS.map(exam => <div key={exam.name} className="rounded-xl border border-line p-3"><h3 className="font-extrabold text-navy-900">{exam.name}</h3><p className="mt-1 text-xs text-ink-soft">{exam.publisher}</p><p className="mt-2 text-sm text-ink-soft">{exam.context}</p><OfficialAuthorityLink href={exam.url}>Visit exam portal</OfficialAuthorityLink></div>)}</div>
            </section>
            <AuthorityDirectory routes={routes} />
            <section className="rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
                <h2 className="text-lg font-extrabold text-navy-900">2. Check each counselling requirement before acting</h2>
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-ink-soft">{COUNSELLING_CHECKLIST.map(step => <li key={step}>{step}</li>)}</ol>
                <nav aria-label="Related student tools" className="mt-4 flex flex-wrap gap-3 text-sm font-bold text-navy-700 underline"><Link href="/admission-calendar">Review source-linked exam dates</Link><Link href="/admission-planner">Plan your own application tasks</Link><Link href="/counselling/state">Explore state college directories</Link></nav>
            </section>
        </div>
    </>;
}

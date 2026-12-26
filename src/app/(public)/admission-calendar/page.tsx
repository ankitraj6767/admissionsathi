import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { Button } from '@/components/ui/button';
import { AdmissionCalendarBoard } from '@/components/admission-calendar/admission-calendar-board';
import { loadAdmissionCalendarData } from '@/lib/admission-calendar-data';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';

// Compute visibility relative to the current India-time day, rather than
// freezing "upcoming" at deployment time. The data itself is a reviewed snapshot.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildMetadata({
    title: 'Admission Calendar | Reviewed Entrance Exam & Scholarship Dates',
    description: 'Review source-linked 2027 entrance exam dates and AY 2026–27 scholarship application windows. Filter by category and export selected dates as a local calendar file.',
    path: '/admission-calendar',
});

export default function AdmissionCalendarPage() {
    const data = loadAdmissionCalendarData();
    // This dynamic server route seeds the client's clock at request time.
    // eslint-disable-next-line react-hooks/purity
    const initialNow = Date.now();

    return (
        <>
            <JsonLd data={buildBreadcrumbJsonLd([{ label: 'Home', href: '/' }, { label: 'Admission calendar', href: '/admission-calendar' }])} />
            <section className="bg-linear-to-br from-navy-900 via-navy-800 to-navy-600 text-white">
                <div className="shell py-7 md:py-10">
                    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs font-medium text-navy-50">
                        <Link href="/" className="hover:underline">Home</Link>
                        <span aria-hidden="true">›</span><span aria-current="page">Admission calendar</span>
                    </nav>
                    <div className="mt-5 max-w-3xl">
                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-200">Official-source timelines</p>
                        <h1 className="mt-2 font-display text-[clamp(1.9rem,4vw,3.05rem)] font-extrabold leading-tight tracking-tight text-white">
                            Admission calendar
                        </h1>
                        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-navy-50 md:text-base">
                            Explore reviewed 2027 exam events and AY 2026–27 scholarship dates. Find the dates relevant to you, see the issuer source, and export selected events to your own calendar.
                        </p>
                        <ul className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-white">
                            {['India time (IST)', 'Issuer-linked snapshot', 'Tentative dates identified'].map((tag) => (
                                <li key={tag} className="rounded-full border border-white/25 bg-white/10 px-3 py-1.5"><span aria-hidden="true">✓ </span>{tag}</li>
                            ))}
                        </ul>
                    </div>
                </div>
            </section>

            <div className="shell min-w-0 space-y-5 py-6 md:py-8">
                <section className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
                    <div className="min-w-0 flex-1">
                        <h2 className="text-lg font-extrabold text-navy-800">Explore more official entrance exam dates</h2>
                        <p className="mt-1 text-sm text-ink-soft">Search the separate source-only exam register by edition, exam, subject and exact date range. Its reviewed milestones are not the canonical calendar count.</p>
                    </div>
                    <Button asChild variant="outline" size="md"><Link href="/official-exam-calendar">Official exam source calendar →</Link></Button>
                </section>
                <AdmissionCalendarBoard data={data} initialNow={initialNow} />

                <section className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
                    <div className="min-w-0 flex-1">
                        <h2 className="text-lg font-extrabold text-navy-800">Your own application goals stay separate.</h2>
                        <p className="mt-1 text-sm text-ink-soft">This calendar contains issuer-reviewed public dates, not your personal deadlines. Create personal target dates and checklists separately in the admission planner.</p>
                    </div>
                    <Button asChild variant="navy" size="md"><Link href="/admission-planner">Personal admission planner →</Link></Button>
                </section>
            </div>
        </>
    );
}

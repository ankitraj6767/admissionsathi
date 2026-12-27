import { ArrowUpRight, Compass } from 'lucide-react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { Breadcrumbs } from '@/components/shared/page-header';
import { CareerExplorer } from '@/components/careers/career-explorer';
import { CAREER_ACTION_LINKS, CAREER_PATHWAYS, CAREER_REVIEWED_ON, CAREER_SECTORS } from '@/config/career-explorer';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';

export const metadata = buildMetadata({
    title: 'Career Explorer India | Source-linked education and skill pathways',
    description: 'Explore selected careers across technology, healthcare, business, design, agriculture, hospitality, law and architecture. Compare education routes, learning activities and official Indian resources.',
    path: '/career-explorer',
});

const breadcrumb = [{ label: 'Home', href: '/' }, { label: 'Career counselling', href: '/career-counselling' }, { label: 'Career explorer', href: '/career-explorer' }];

export default function CareerExplorerPage() {
    return (
        <>
            <JsonLd data={buildBreadcrumbJsonLd(breadcrumb)} />
            <section className="bg-linear-to-br from-navy-900 via-navy-800 to-navy-600 text-white">
                <div className="shell py-8 md:py-12">
                    <Breadcrumbs tone="dark" items={breadcrumb.slice(0, 2).concat([{ label: 'Career explorer', href: '/career-explorer' }])} />
                    <div className="mt-5 max-w-4xl">
                        <p className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold text-white"><Compass className="h-4 w-4" aria-hidden="true" /> Explore before you decide</p>
                        <h1 className="mt-4 text-[clamp(2rem,5vw,3.5rem)] font-extrabold leading-tight tracking-tight text-white">What could your future work look like?</h1>
                        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/90 sm:text-base">Compare practical career directions, discover education and skills to investigate, and try small learning activities before committing to a course.</p>
                        <p className="mt-5 text-sm font-semibold text-white">{CAREER_PATHWAYS.length} curated pathways · {CAREER_SECTORS.length} career areas · No sign-in required</p>
                    </div>
                </div>
            </section>
            <div className="shell space-y-6 py-6 md:py-8">
                <aside aria-labelledby="career-scope-heading" className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-6">
                    <h2 id="career-scope-heading" className="text-base font-extrabold text-ink">Source-linked guidance, not a career prediction</h2>
                    <p className="mt-2 text-sm leading-relaxed text-ink-soft">AdmissionSathi independently curated these examples using official Indian occupation and qualifications references and relevant professional councils. Sources reviewed <time dateTime={CAREER_REVIEWED_ON}>26 December 2026</time>. The selection is not exhaustive. No salary estimates, job guarantees, current training seats or personal eligibility assessments are provided.</p>
                </aside>
                <CareerExplorer />
                <section aria-labelledby="career-official-portal-heading" className="space-y-3">
                    <h2 id="career-official-portal-heading" className="text-xl font-extrabold text-ink">Continue on official learning and career portals</h2>
                    <p className="text-sm leading-relaxed text-ink-soft">Use the provider’s official channel to confirm a programme, current qualification or job opportunity before applying.</p>
                    <ul className="grid gap-3 sm:grid-cols-2">
                        {CAREER_ACTION_LINKS.map((item) => (
                            <li key={item.title} className="rounded-xl border border-line bg-white p-4 shadow-card">
                                <h3 className="font-extrabold text-ink">{item.title}</h3>
                                <p className="mt-1 text-xs font-medium text-ink-soft">{item.publisher}</p>
                                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{item.detail}</p>
                                <a href={item.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2">Visit official portal <ArrowUpRight className="h-4 w-4" aria-hidden="true" /><span className="sr-only"> (opens in new tab)</span></a>
                            </li>
                        ))}
                    </ul>
                </section>
                <section className="rounded-2xl border border-line bg-white p-5 shadow-card sm:p-7">
                    <h2 className="text-xl font-extrabold text-ink">Turn your shortlist into a college decision</h2>
                    <p className="mt-2 text-sm leading-relaxed text-ink-soft">Once you have narrowed down your interests, compare actual courses, confirm admission information and plan the applications you choose.</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                        <Link href="/courses" className="inline-flex min-h-11 items-center rounded-xl bg-navy-700 px-4 py-2 text-sm font-bold text-white hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2">Explore courses</Link>
                        <Link href="/admission-planner" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 py-2 text-sm font-bold text-navy-700 hover:border-navy-700 focus-visible:outline-2 focus-visible:outline-offset-2">Plan applications</Link>
                        <Link href="/career-counselling" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 py-2 text-sm font-bold text-navy-700 hover:border-navy-700 focus-visible:outline-2 focus-visible:outline-offset-2">Explore counselling</Link>
                    </div>
                </section>
            </div>
        </>
    );
}

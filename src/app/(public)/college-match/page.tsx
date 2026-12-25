import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { Button } from '@/components/ui/button';
import { CollegeMatchWizard } from '@/components/match/college-match-wizard';
import { CollegeMatchResults } from '@/components/match/college-match-results';
import { getCollegeMatchPageData } from '@/services/college-match.service';
import { parseCollegeMatchQuery, type MatchQueryParams } from '@/lib/college-match';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ searchParams }: { searchParams: Promise<MatchQueryParams> }): Promise<Metadata> {
    const query = parseCollegeMatchQuery(await searchParams);
    return buildMetadata({
        title: 'College Match | Discover Colleges by Your Preferences',
        description: 'Discover published colleges by discipline, preferred location and ownership. Optional budget matching uses only explicitly verified tuition ranges.',
        path: '/college-match',
        noIndex: query.submitted,
    });
}

export default async function CollegeMatchPage({ searchParams }: { searchParams: Promise<MatchQueryParams> }) {
    const data = await getCollegeMatchPageData(await searchParams);
    const { query, options, issues, result, unavailable } = data;
    const preferences = query.preferences;

    return (
        <>
            <JsonLd data={buildBreadcrumbJsonLd([{ label: 'Home', href: '/' }, { label: 'College match', href: '/college-match' }])} />
            <section className="bg-linear-to-br from-navy-900 via-navy-800 to-navy-600 text-white">
                <div className="shell py-7 md:py-10">
                    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs font-medium text-navy-50">
                        <Link href="/" className="hover:underline">Home</Link><span aria-hidden="true">›</span><span aria-current="page">College match</span>
                    </nav>
                    <div className="mt-5 max-w-3xl">
                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-200">Personalised college discovery</p>
                        <h1 className="mt-2 max-w-2xl text-white font-display text-[clamp(1.9rem,4vw,3.05rem)] font-extrabold leading-tight tracking-tight">
                            Start with what matters to you.
                        </h1>
                        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-navy-50 md:text-base">
                            Find published institutions based on your interests and preferred location. See why each result appears, which fees are verified and what still needs checking.
                        </p>
                        <ul className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-white">
                            {['Published catalogue only', 'Transparent preferences', 'No admission probability scores'].map((label) => (
                                <li key={label} className="rounded-full border border-white/25 bg-white/10 px-3 py-1.5"><span aria-hidden="true">✓ </span>{label}</li>
                            ))}
                        </ul>
                    </div>
                </div>
            </section>

            <div className="shell min-w-0 space-y-5 py-6 md:py-8">
                {unavailable && (
                    <p role="status" className="rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm font-semibold text-orange-700">
                        The published catalogue is temporarily unavailable. We cannot determine your matches right now. Try again rather than assuming there are no colleges.
                    </p>
                )}
                {issues.length > 0 && (
                    <div role="alert" className="rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm text-orange-700">
                        <p className="font-extrabold">Review your preferences</p>
                        <ul className="mt-1 list-disc space-y-1 pl-5">{issues.map((issue, index) => <li key={`${issue}-${index}`}>{issue}</li>)}</ul>
                    </div>
                )}
                <CollegeMatchWizard
                    key={JSON.stringify([preferences, query.submitted, options.disciplines.length, options.states.length, options.cities.length])}
                    options={options} initial={preferences} submitted={query.submitted && !issues.length}
                />
                {result && <CollegeMatchResults result={result} preferences={preferences} options={options} />}
                {!result && !unavailable && !query.submitted && (
                    <section className="grid gap-3 sm:grid-cols-3" aria-label="How college matching works">
                        {[
                            { step: '01', title: 'Choose preferences', description: 'Tell us which disciplines, location and ownership you would like to explore.' },
                            { step: '02', title: 'Understand the evidence', description: 'Review published attributes, source notes, and any explicitly verified annual tuition range.' },
                            { step: '03', title: 'Take the next step', description: 'Build a comparison tray, check official programme details and create your application plan.' },
                        ].map((item) => (
                            <article key={item.step} className="rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
                                <p className="text-xs font-bold uppercase tracking-wider text-navy-600">Step {item.step}</p>
                                <h2 className="mt-1 text-lg font-extrabold text-navy-800">{item.title}</h2>
                                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{item.description}</p>
                            </article>
                        ))}
                    </section>
                )}
                <section className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
                    <div className="min-w-0 flex-1">
                        <h2 className="text-lg font-extrabold text-navy-800">Ready to take action?</h2>
                        <p className="mt-1 text-sm text-ink-soft">Explore more college filters or turn your shortlist into personal application checklists.</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button asChild variant="outline" size="md"><Link href="/colleges">College directory</Link></Button>
                        <Button asChild variant="navy" size="md"><Link href="/admission-planner">Admission planner</Link></Button>
                    </div>
                </section>
            </div>
        </>
    );
}

import { createHash } from 'node:crypto';
import type { Metadata } from 'next';
import { ArrowRight, CalendarDays, Compass, GitCompare, ListChecks } from 'lucide-react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { CollegeMatchWizard } from '@/components/match/college-match-wizard';
import { CollegeMatchResults } from '@/components/match/college-match-results';
import { RetryMatchButton } from '@/components/match/retry-match-button';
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
        path: '/college-match', noIndex: query.submitted,
    });
}
const tools = [
    { title:'Browse college directory', detail:'Use additional published catalogue filters.', href:'/colleges', icon:Compass },
    { title:'Compare colleges', detail:'Review fees, rankings, placements and evidence side by side.', href:'/compare-colleges', icon:GitCompare },
    { title:'Admission planner', detail:'Organise application checklists and your personal dates.', href:'/admission-planner', icon:ListChecks },
    { title:'Admission calendar', detail:'Find source-linked exam and admission dates.', href:'/admission-calendar', icon:CalendarDays },
] as const;
const linkClass = 'inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl border border-line bg-white px-3 py-2 text-center text-sm font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-600';

export default async function CollegeMatchPage({ searchParams }: { searchParams: Promise<MatchQueryParams> }) {
    const data = await getCollegeMatchPageData(await searchParams);
    const { query, options, issues, result, unavailable } = data;
    const preferences = query.preferences;
    const referenceOptionsAvailable = options.disciplines.length + options.states.length + options.cities.length + options.ownership.length > 0;
    const unavailableReferences = unavailable && !referenceOptionsAvailable;
    const optionsKey = createHash('sha256').update(JSON.stringify(options)).digest('hex').slice(0, 16);

    return (
        <>
            <JsonLd data={buildBreadcrumbJsonLd([{label:'Home',href:'/'},{label:'College match',href:'/college-match'}])} />
            <section className="bg-linear-to-br from-navy-900 via-navy-800 to-navy-600 text-white">
                <div className="shell py-5 sm:py-7 lg:py-9">
                    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs font-medium text-navy-50">
                        <Link href="/" className="hover:underline">Home</Link><span aria-hidden="true">›</span><span aria-current="page">College match</span>
                    </nav>
                    <div className="mt-4 max-w-3xl">
                        <p className="text-xs font-bold uppercase tracking-widest text-orange-200">Student discovery tool</p>
                        <h1 className="mt-2 text-white font-display text-[clamp(1.85rem,4vw,2.75rem)] font-extrabold leading-tight tracking-tight">Find your college match</h1>
                        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-navy-50 sm:text-base">
                            Build a shortlist in three steps using your study interests, location and optional annual tuition target. Compare recorded evidence, not an admission probability.
                        </p>
                        <ul className="mt-3 flex min-w-0 flex-wrap gap-2 text-xs font-semibold">
                            {['Published catalogue only','Transparent preferences','No account required'].map((label) => <li key={label} className="rounded-full border border-white/25 bg-white/10 px-3 py-1.5">{label}</li>)}
                        </ul>
                    </div>
                </div>
            </section>

            <div className="shell min-w-0 space-y-5 py-5 sm:py-7">
                {unavailable && (
                    <section id={!result ? 'match-results' : undefined} tabIndex={-1} role="status" className="scroll-mt-28 rounded-panel border border-orange-200 bg-orange-50 p-4 outline-none">
                        <h2 className="text-lg font-extrabold text-orange-900">College catalogue temporarily unavailable</h2>
                        <p className="mt-2 text-sm leading-relaxed text-orange-900">We cannot determine matches right now; this is not evidence of an empty catalogue or unavailable institution. Retry this request when the data is available.</p>
                        {unavailableReferences && <p className="mt-2 text-sm text-orange-900">The preference options could not be loaded. Your current page search is unchanged until you choose to retry or reset.</p>}
                        <div className="mt-3 flex min-w-0 flex-wrap gap-2">
                            {/* A native reload keeps the exact current URL without copying arbitrary query fields. */}
                            <RetryMatchButton className={linkClass} />
                            <Link href="/colleges" className={linkClass}>Explore college directory</Link>
                            {query.submitted && <Link href="/college-match" className={linkClass}>Start over</Link>}
                        </div>
                    </section>
                )}
                {issues.length > 0 && !unavailable && (
                    <div id={!result ? 'match-results' : undefined} role="alert" tabIndex={-1} className="scroll-mt-28 rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm text-orange-800 outline-none">
                        <p className="font-extrabold">Review your preferences</p>
                        <ul className="mt-1.5 list-disc space-y-1 pl-5">{issues.map((issue,index) => <li key={`${issue}-${index}`}>{issue}</li>)}</ul>
                        <a href="#match-preferences" className="mt-2 inline-flex min-h-11 items-center font-bold underline">Return to the preferences form</a>
                    </div>
                )}
                {!unavailableReferences && <CollegeMatchWizard
                    key={JSON.stringify([preferences, Boolean(result), optionsKey])}
                    options={options} initial={preferences} submitted={Boolean(result)} />}
                {result && <CollegeMatchResults result={result} preferences={preferences} options={options} />}

                {!result && !unavailable && !query.submitted && (
                    <section className="grid gap-3 sm:grid-cols-3" aria-label="How college matching works">
                        {[
                            {step:'01',title:'Choose preferences',description:'Select a discipline, location or ownership. The tuition target is optional.'},
                            {step:'02',title:'Review the evidence',description:'See recorded catalogue attributes, fee evidence and what remains unverified.'},
                            {step:'03',title:'Build your shortlist',description:'Compare selected colleges and turn your choices into an application plan.'},
                        ].map((item)=><article key={item.step} className="min-w-0 rounded-panel border border-line bg-white p-4 shadow-card">
                            <p className="text-xs font-bold uppercase tracking-wide text-navy-600">Step {item.step}</p>
                            <h2 className="mt-1 text-lg font-extrabold text-navy-900">{item.title}</h2>
                            <p className="mt-2 text-sm leading-relaxed text-ink-soft">{item.description}</p>
                        </article>)}
                    </section>
                )}
                <section aria-labelledby="match-next-steps" className="rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
                    <h2 id="match-next-steps" className="text-lg font-extrabold text-navy-900">Take the next step</h2>
                    <p className="mt-1 text-sm text-ink-soft">Explore the directory, compare recorded information, and organise applications using these separate tools.</p>
                    <ul className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        {tools.map(({title,detail,href,icon:Icon}) => <li key={href} className="min-w-0">
                            <Link href={href} className="group flex h-full min-h-16 min-w-0 items-start gap-3 rounded-xl border border-line p-3 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-600">
                                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-navy-700"><Icon className="h-5 w-5" aria-hidden /></span>
                                <span className="min-w-0 flex-1"><span className="block break-words text-sm font-bold text-navy-900">{title}</span><span className="mt-1 block text-xs leading-relaxed text-ink-soft">{detail}</span></span>
                                <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-navy-500" aria-hidden />
                            </Link>
                        </li>)}
                    </ul>
                </section>
            </div>
        </>
    );
}

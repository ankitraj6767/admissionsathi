import { createHash } from 'node:crypto';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { CollegeMatchWizard } from '@/components/match/college-match-wizard';
import { CollegeMatchResults } from '@/components/match/college-match-results';
import { RetryMatchButton } from '@/components/match/retry-match-button';
import { getCollegeMatchPageData } from '@/services/college-match.service';
import type { MatchQueryParams } from '@/lib/college-match';

const linkClass = 'inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl border border-line bg-white px-3 py-2 text-center text-sm font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-600';

export async function CollegeMatchContent({ params }: { params: MatchQueryParams }) {
    const data = await getCollegeMatchPageData(params);
    const { query, options, issues, result, unavailable } = data;
    const preferences = query.preferences;
    const referenceOptionsAvailable = options.disciplines.length + options.states.length + options.cities.length + options.ownership.length > 0;
    const unavailableReferences = unavailable && !referenceOptionsAvailable;
    const optionsKey = createHash('sha256').update(JSON.stringify(options)).digest('hex').slice(0, 16);

    return (
        <>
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
        </>
    );
}

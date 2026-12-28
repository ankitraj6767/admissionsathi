import type {Metadata} from 'next';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {NeetPgHistoricalQualification} from '@/components/predictors/neet-pg-historical-qualification';
import {NEET_PG_2025_POLICIES,NEET_PG_2025_CATEGORIES,NEET_PG_2025_MARKING_SOURCE,NEET_PG_2026_INDEX,NEET_PG_2026_NOTICE,MCC_PG_2026_ADVISORY} from '@/lib/neet-pg-historical-qualification';

export const metadata:Metadata=buildMetadata({title:'NEET PG 2025 historical qualification scores | Initial and revised third round',description:'Compare the 2025 NBEMS original and revised 2025-26 third-round minimum score thresholds. No 2026 rank, eligibility or admission claim.',path:'/neet-pg-historical-qualification'});
export default function NeetPgHistoricalQualificationPage(){
    return <>
        <PageHeader eyebrow="Official NBEMS historical eligibility evidence" title="NEET PG historical qualifying scores" description="2025 examination · initial and revised 2025-26 third-round qualifying thresholds kept separate." breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'NEET PG qualification evidence'}]}/>
        <div className="shell min-w-0 space-y-5 py-6">
            <aside className="rounded-xl border border-navy-100 bg-navy-50 p-4 text-sm leading-relaxed text-navy-900">
                <strong>Important: the examination year matters.</strong> NBEMS published the 2025 result on 19 August 2025 after a single-shift examination; the result notice confirms no score normalization. The 13 January 2026 notice revised qualifying marks for the third round of the <strong>2025-26 admission session</strong> and expressly left the 2025 overall merit rank unchanged.
            </aside>
            <NeetPgHistoricalQualification/>
            <section aria-labelledby="neet-pg-threshold-evidence" className="rounded-2xl border border-line bg-card p-4 sm:p-6">
                <h2 id="neet-pg-threshold-evidence" className="text-xl font-extrabold text-ink">The two published qualifying-score policies</h2>
                <p className="mt-2 text-sm text-ink-soft">These are the original and then revised minimum marks for the same historical examination. The third-round revision does not describe earlier-round decisions or the 2026 examination; all other requirements still applied.</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {NEET_PG_2025_POLICIES.map(policy=><article key={policy.id} className="min-w-0 rounded-xl border border-line p-4">
                        <p className="text-xs font-bold uppercase tracking-wide text-navy-700">{policy.stage}</p>
                        <h3 className="mt-1 font-extrabold text-ink">{policy.label}</h3>
                        <dl className="mt-3 space-y-2">{NEET_PG_2025_CATEGORIES.map(category=><div key={category.id} className="rounded-lg bg-muted p-3"><dt className="text-xs font-semibold text-ink-soft">{category.label}</dt><dd className="mt-1 font-bold text-ink">{policy.thresholds[category.id].score}/800 · {policy.thresholds[category.id].percentile}th qualifying percentile</dd></div>)}</dl>
                        <a href={policy.source} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Official NBEMS policy notice ↗</a>
                    </article>)}
                </div>
                <p className="mt-3 text-sm text-ink-soft">The 2025 marking rules in clauses 5.5–5.6 specify 200 questions, +4 for correct, −1 for incorrect and zero for unattempted. This establishes the theoretical score limits, not an observed score distribution.</p>
                <a href={NEET_PG_2025_MARKING_SOURCE} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Official 2025 marking scheme, page 73 ↗</a>
            </section>
            <section aria-labelledby="neet-pg-current-source" className="rounded-2xl border border-line bg-card p-4 sm:p-6">
                <h2 id="neet-pg-current-source" className="text-xl font-extrabold text-ink">2026 examination: separate official sources</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">The NBEMS notice index lists a separate NEET PG 2026 result declaration dated 24 September 2026. Its numeric score criteria have not been independently verified here; we do not transfer the 2025 thresholds, claim a current cutoff or estimate a 2026 rank.</p>
                <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm leading-relaxed text-amber-900">MCC’s dated 3 December 2026 advisory denied a reported NEET PG 2026 percentile reduction at that time. This does not establish whether later notices change criteria. Consult MCC and NBEMS before making a current counselling decision.</p>
                <div className="mt-3 flex flex-wrap gap-x-4">
                    <a href={NEET_PG_2026_INDEX} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">NBEMS official notices index ↗</a>
                    <a href={NEET_PG_2026_NOTICE} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">NEET PG 2026 result notice link ↗</a>
                    <a href={MCC_PG_2026_ADVISORY} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">MCC 3 Dec 2026 advisory ↗</a>
                    <a href="https://mcc.nic.in/pg-medical-counselling/" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Current MCC PG counselling portal ↗</a>
                </div>
            </section>
            <aside className="rounded-2xl border border-line bg-card p-4 sm:p-6">
                <h2 className="font-extrabold text-ink">Qualifying percentile is not an overall rank or admission cutoff</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">A percentile expresses relative performance in an examination cohort; it is not the percentage of the maximum marks. Several candidates can have the same score and the issuer uses tie-breaking criteria. No complete compatible aggregate score-to-rank distribution is verified here, so this tool cannot translate a score or a qualifying percentile into an AIR. For historical rank comparisons, use a compatible overall rank from the official scorecard.</p>
                <div className="mt-3 flex flex-wrap gap-x-4">
                    <Link href="/neet-pg-qualification-policy-archive" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Selected separate NBEMS 2021–2024 historical qualification notices →</Link>
                    <Link href="/predictors/neet-pg-college-predictor" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Separate medical and dental counselling archive links →</Link>
                    <Link href="/neet-pg-mcc-historical-ranks" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">MCC PG historical rank evidence →</Link>
                    <Link href="/rank-evidence" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">All official rank evidence →</Link>
                </div>
            </aside>
        </div>
    </>;
}

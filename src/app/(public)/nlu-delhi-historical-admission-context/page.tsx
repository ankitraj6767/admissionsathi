import type {Metadata} from 'next';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {NLU_DELHI_CONTEXT_PATH,nluDelhiContextIndex,nluDelhiHistoricalContext} from '@/lib/nlu-delhi-historical-admission-context';
export const metadata:Metadata=buildMetadata({title:'NLU Delhi historical admission context | Official annual reports',description:'Official NLU Delhi historical programme application, appearance and capacity figures, with grouped scope distinctions and no rank predictions.',path:NLU_DELHI_CONTEXT_PATH});
export default function NluDelhiContextPage(){
    return <>
        <PageHeader eyebrow="Official annual reports · NLU Delhi" title="NLU Delhi historical admission context" description="AILET-related admissions destination · exact historical programme aggregates, not cutoff data" breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'NLU Delhi historical context'}]}/>
        <div className="shell min-w-0 space-y-5 py-6">
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="scope">
                <h2 id="scope" className="text-lg font-extrabold">What these sources actually show</h2>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">{[[4,'Reviewed annual reports'],[9,'Programme-scope references'],[10,'Printed capacity figures']].map(([n,label])=><div key={label} className="rounded-xl bg-muted p-3"><p className="text-xl font-extrabold">{n}</p><p className="text-xs text-ink-soft">{label}</p></div>)}</div>
                <p className="mt-3 text-sm leading-relaxed text-ink-soft">NLU Delhi publishes programme-level application, appearance and intake capacity figures in its annual reports. These are institution-reported historical admission totals, not necessarily an AILET-only test-taker population. Some intake includes foreign/direct or supernumerary routes. Historical capacity is not an admission count or current seat availability.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">The 2025 report groups application and appearance totals for two postgraduate programmes but gives separate capacity figures. We preserve that grouped scope and do not split the totals. The 2024 report lists these programmes separately. No admission rate, trend forecast, marks-to-rank conversion or guaranteed eligibility is calculated. No verified 2026 cutoff is represented here.</p>
                <a href={nluDelhiContextIndex} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Official annual reports index ↗</a>
            </section>
            {nluDelhiHistoricalContext.map(group=><section key={group.report} className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-label={group.cohort}>
                <h2 className="text-lg font-extrabold">{group.cohort}</h2>
                <p className="mt-1 text-xs text-ink-soft">Annual report {group.report} · {group.verification}</p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">{group.records.map(r=><article key={r.page} className="min-w-0 rounded-xl border border-line p-3">
                    <h3 className="break-words font-bold">{r.label}</h3>
                    <dl className="mt-3 grid grid-cols-2 gap-2">
                        <div className="rounded-lg bg-muted p-2"><dt className="text-xs text-ink-soft">Total Candidates Applied</dt><dd className="font-bold tabular-nums">{r.applied.toLocaleString('en-IN')}</dd></div>
                        <div className="rounded-lg bg-muted p-2"><dt className="text-xs text-ink-soft">Total Candidates Appeared</dt><dd className="font-bold tabular-nums">{r.appeared.toLocaleString('en-IN')}</dd></div>
                        {r.capacity.map(c=><div key={c.label} className="rounded-lg bg-muted p-2"><dt className="break-words text-xs text-ink-soft">{c.label==='Intake Capacity'?c.label:'Intake Capacity · '+c.label}</dt><dd className="font-bold tabular-nums">{c.value}</dd></div>)}
                    </dl>
                    <a href={r.sourceHref} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Official annual report PDF · page {r.page} ↗</a>
                </article>)}</div>
            </section>)}
            <Link href="/rank-evidence" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Separate official historical rank evidence →</Link>
        </div>
    </>;
}

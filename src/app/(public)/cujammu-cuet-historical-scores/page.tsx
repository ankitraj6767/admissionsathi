import type {Metadata} from 'next';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {CUJ_SOURCE,CUJ_COUNTS,CUJ_CATEGORIES,CUJ_NOTICES,queryCujNotice,cujNoticeHref,cujBasisLabel} from '@/lib/cujammu-cuet-historical-scores';
export const metadata:Metadata=buildMetadata({title:'Central University of Jammu CUET UG historical scores | 2026',description:'Eleven official CU Jammu UG and integrated provisional admission cutoff notices, exact categories and score bases.',path:'/cujammu-cuet-historical-scores'});
export default async function CujScoresPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const result=queryCujNotice(await searchParams);
    return <>
        <PageHeader eyebrow="Official university admission evidence" title="Central University of Jammu CUET UG historical scores" description="2026–27 · UG and integrated programme admission cut-offs · Distinct source notices and merit bases" breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'CU Jammu historical scores'}]}/>
        <div className="shell space-y-5 py-6">
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="scope">
                <h2 id="scope" className="text-lg font-extrabold text-ink">Verified historical source scope</h2>
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[[CUJ_COUNTS.sources,'Verified notices'],[CUJ_COUNTS.rows,'Programme × notice records'],[CUJ_COUNTS.numeric,'Numeric category cells'],[CUJ_COUNTS.star,'Historical asterisk cells']].map(([n,label])=><div key={label} className="rounded-xl bg-muted p-3"><p className="text-xl font-extrabold text-ink">{n}</p><p className="text-xs font-semibold text-ink-soft">{label}</p></div>)}
                </div>
                <p className="mt-4 text-sm leading-relaxed text-ink-soft">Central University of Jammu published distinct programme cohorts based either on respective-programme subject marks or average marks across the subjects in which candidates appeared. These are separate source scoring bases, not interchangeable national CUET ranks or percentiles. Select one source notice to view its exact scope. No cross-notice numerical comparison or personal score input.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">The source’s asterisk (*) denotes seats full or exhausted in that historical category; not a current availability statement. The seven literal dash cells (-) are retained without interpreting them as zero, unavailable seats or ineligibility. EwS is the issuer’s literal label. Provisional admission was subject to verification of eligibility, qualifications and documents.</p>
                <p className="mt-2 text-sm text-ink-soft">11 of 12 indexed regular UG notices were fully reconciled. The 7th cut-off source link returned HTML rather than the PDF on retrieval and is withheld, not guessed. Supernumerary and non-CUET notices are not included. No forecast or admission probability.</p>
                <a href={CUJ_SOURCE.index} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Official UG admissions source index ↗</a>
                <p className="text-xs text-ink-soft">Reviewed 28 December 2026 (IST); 413 independent digital-table cells and 90 substantive image-source OCR cells visually corroborated.</p>
            </section>
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="notices">
                <h2 id="notices" className="text-lg font-extrabold text-ink">Choose one source notice</h2>
                <nav aria-label="Exact source notices" className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{CUJ_NOTICES.map(n=><Link key={n.reference} href={cujNoticeHref(n.reference)+'#cuj-results'} aria-current={result?.reference===n.reference?'page':undefined} className="min-h-11 rounded-xl border border-line p-3 text-sm font-bold text-navy-700">Round {n.round} · {n.date} · {n.count} rows<span className="mt-1 block text-xs font-normal text-ink-soft">{cujBasisLabel(n.basis)}</span><span className="block text-xs font-normal text-ink-soft">{n.reference}</span></Link>)}</nav>
            </section>
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="cuj-results">
                <h2 id="cuj-results" tabIndex={-1} className="scroll-mt-3 text-lg font-extrabold text-ink focus-visible:outline-2 focus-visible:outline-navy-600">Selected notice cut-off scores</h2>
                {!result?<p role="alert" className="mt-3 text-sm font-semibold text-amber-900">Unrecognised or repeated notice. Choose one exact listed source.</p>:<>
                    <p className="mt-3 text-sm font-bold text-ink">{result.reference} · Round {result.round} · {result.date}</p><p className="text-sm text-ink-soft">Scoring basis: {cujBasisLabel(result.basis)}</p>
                    <a href={result.source} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Official selected notice PDF ↗</a>
                    <p role="status" className="mb-3 text-sm text-ink-soft">{result.rows.length} rows · source order only</p>
                    <div className="grid gap-2 sm:grid-cols-2">{result.rows.map(r=><article key={r.sourceRow} className="min-w-0 rounded-xl border border-line p-3"><p className="text-xs text-ink-soft">Source table row {r.sourceRow}</p><p className="mt-1 break-words text-sm font-bold text-ink">{r.programme}</p><dl className="mt-2 grid grid-cols-2 gap-2">{CUJ_CATEGORIES.map((cat,i)=><div key={cat} className="min-w-0 rounded-lg bg-muted p-2"><dt className="text-xs text-ink-soft">{cat}</dt><dd className="font-bold tabular-nums text-ink">{r.scores[i]}{r.scores[i]==='*'&&<span className="block text-xs font-normal text-ink-soft">Historical full/exhausted</span>}{r.scores[i]==='-'&&<span className="block text-xs font-normal text-ink-soft">Literal dash, not interpreted</span>}</dd></div>)}</dl></article>)}</div>
                </>}
            </section>
            <Link href="/rank-evidence" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Back to official rank and score evidence →</Link>
        </div>
    </>;
}

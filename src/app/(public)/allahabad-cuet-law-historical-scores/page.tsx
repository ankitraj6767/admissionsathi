import type {Metadata} from 'next';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {ALLAHABAD_SOURCE,ALLAHABAD_COUNTS,ALLAHABAD_CATEGORIES,ALLAHABAD_NOTICES,parseAllahabadFilters,queryAllahabadScores,allahabadHref} from '@/lib/allahabad-cuet-law-historical-scores';
export const metadata:Metadata=buildMetadata({title:'University of Allahabad CUET BA LL.B. historical cut-off marks | 2026',description:'Official 2026 BA LL.B. (Hons.) CUET-UG computed marks and fee windows, literal historical data only.',path:'/allahabad-cuet-law-historical-scores'});
export default async function AllahabadLawPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const filters=parseAllahabadFilters(await searchParams),result=queryAllahabadScores(filters);
    return <>
        <PageHeader eyebrow="Official university counselling evidence" title="University of Allahabad BA LL.B. historical marks" description="CUET-UG 2026 · B.A.LL.B. (Hons.) · Literal published aggregate cut-off notices"
            breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'Allahabad CUET law historical marks'}]}/>
        <div className="shell space-y-5 py-6">
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="scope">
                <h2 id="scope" className="text-lg font-extrabold text-ink">Verified historical source scope</h2>
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {[[ALLAHABAD_COUNTS.notices,'Issuer-indexed notices'],[ALLAHABAD_COUNTS.aggregate,'Aggregate marks rows'],[ALLAHABAD_COUNTS.nonAggregate,'Non-aggregate rows withheld']].map(([n,label])=><div key={label} className="rounded-xl bg-muted p-3"><p className="text-xl font-extrabold text-ink">{n}</p><p className="text-xs font-semibold text-ink-soft">{label}</p></div>)}
                </div>
                <p className="mt-4 text-sm leading-relaxed text-ink-soft">University of Allahabad, Department of Law, B.A.LL.B. (Hons.), academic session 2026–27. Published merit used CUET-UG 2026 language, General Aptitude and highest score in one domain subject. These are the issuer’s literal computed-mark statements, not national CUET ranks, CLAT marks, or guaranteed eligibility. Actual allotment depended on seat availability and document correctness.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">Twelve indexed notices were verified through 21 August 2026. Four non-aggregate rows contain individual form information rather than numeric cut-off scores; they are omitted completely. No individual identifiers are reproduced. Historical windows, descending range text and unusual clock wording remain exactly as printed; no endpoint sorting, numerical prediction, or time interpretation.</p>
                <p role="note" className="mt-3 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">The index labels 10 August as the 5th notice, but the PDF itself says 4th. Both literal labels are preserved separately. No ordinal correction is inferred.</p>
                <a className="mt-2 inline-flex min-h-11 items-center font-bold text-navy-700 underline" href={ALLAHABAD_SOURCE} target="_blank" rel="noopener noreferrer">Official law faculty notices ↗</a>
                <p className="text-xs text-ink-soft">First two image-only notices checked visually and by independent cell OCR; ten text PDFs independently checked by ruled-table and coordinate extraction. Reviewed 28 December 2026 (IST).</p>
            </section>
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="filters">
                <h2 id="filters" className="text-lg font-extrabold text-ink">Filter published source records</h2>
                <form action="/allahabad-cuet-law-historical-scores" method="get" className="mt-4 grid gap-3 sm:grid-cols-2">
                    <label className="min-w-0 text-sm font-bold text-ink">Index notice<select name="notice" defaultValue={filters.notice} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-card px-2 text-sm text-ink"><option value="">All indexed notices (source order)</option>{ALLAHABAD_NOTICES.map(n=><option key={n.indexOrdinal} value={n.indexOrdinal}>{n.indexOrdinal} · {n.date}{n.pdfHeading!==n.indexOrdinal?' (PDF heading differs)':''}</option>)}</select></label>
                    <label className="min-w-0 text-sm font-bold text-ink">Social Category<select name="category" defaultValue={filters.category} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-card px-2 text-sm text-ink"><option value="">All listed</option>{ALLAHABAD_CATEGORIES.map(c=><option key={c} value={c}>{c}</option>)}</select></label>
                    <div className="flex flex-wrap gap-2 sm:col-span-2"><button type="submit" className="min-h-11 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">Apply filters</button><Link href="/allahabad-cuet-law-historical-scores" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Reset filters</Link></div>
                </form>
            </section>
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="allahabad-results">
                <h2 id="allahabad-results" tabIndex={-1} className="scroll-mt-3 text-lg font-extrabold text-ink focus-visible:outline-2 focus-visible:outline-navy-600">Published CUET-UG 2026 marks</h2>
                {!result?<p role="alert" className="mt-3 text-sm font-semibold text-amber-900">Unrecognised or repeated filter. Choose an exact listed value.</p>:result.total===0?<p role="status" className="mt-3 text-sm text-ink-soft">No aggregate source rows match these exact filters. No eligibility inference.</p>:<>
                    <p role="status" className="my-3 text-sm text-ink-soft">{result.total} matching rows · page {result.page} of {result.pageCount} · source order</p>
                    <div className="grid gap-2 sm:grid-cols-2">{result.rows.map(r=><article key={r.indexOrdinal+'-'+r.sourceRow} className="min-w-0 rounded-xl border border-line p-3"><p className="text-xs font-bold text-ink-soft">{r.date} · index {r.indexOrdinal} · PDF heading {r.pdfHeading} · table row {r.sourceRow}</p><p className="mt-1 text-sm font-bold text-ink">{r.category}</p><p className="mt-1 text-lg font-extrabold tabular-nums text-ink">{r.score}</p><p className="mt-1 text-xs text-ink-soft">Fee window printed start: {r.start}<br/>End: {r.end}</p><a href={r.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Official notice PDF ↗</a></article>)}</div>
                    {result.pageCount>1&&<nav aria-label="Source records pages" className="mt-4 flex items-center justify-between gap-2">{result.page>1?<Link href={allahabadHref(filters,result.page-1)+'#allahabad-results'} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">← Previous</Link>:<span/>}<span className="text-xs text-ink-soft">Page {result.page} of {result.pageCount}</span>{result.page<result.pageCount?<Link href={allahabadHref(filters,result.page+1)+'#allahabad-results'} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">Next →</Link>:<span/>}</nav>}
                </>}
            </section>
            <Link href="/rank-evidence" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Back to official rank and score evidence →</Link>
        </div>
    </>;
}

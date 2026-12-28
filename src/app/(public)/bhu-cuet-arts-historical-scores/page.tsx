import type {Metadata} from 'next';
import {PageHeader} from '@/components/shared/page-header';
import {BhuSourceArchiveLink} from '@/components/predictors/bhu-source-archive-link';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {BHU_ARTS_COUNTS,BHU_PORTAL,BHU_ARTS_SOURCES,parseBhuArtsFilters,queryBhuArtsScores,bhuArtsHref} from '@/lib/bhu-cuet-arts-historical-scores';

export const metadata:Metadata=buildMetadata({title:'BHU CUET UG Arts historical scores | 2026 source archive',description:'Browse three separately labelled official 2026 BHU arts allocation rounds, literal minimum score evidence only.',path:'/bhu-cuet-arts-historical-scores'});
const format=(n:number)=>n.toLocaleString('en-IN');
export default async function BhuArtsPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const filters=parseBhuArtsFilters(await searchParams);
    const source=BHU_ARTS_SOURCES.find(s=>s.round===filters.round);
    const result=queryBhuArtsScores(filters);
    return <>
        <PageHeader eyebrow="Official university allocation evidence" title="BHU CUET UG arts historical scores" description="2026 · Three separately labelled BFA/BPA rounds · Literal programme, unit and seat category"
            breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'BHU arts historical scores'}]}/>
        <div className="shell space-y-5 py-6">
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="scope">
                <h2 id="scope" className="text-lg font-extrabold text-ink">Verified arts source archive</h2>
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {[[BHU_ARTS_COUNTS.rows,'Portal-confirmed arts rows'],[BHU_ARTS_COUNTS.rounds,'Separate literal round labels'],[BHU_ARTS_COUNTS.withheldWard,'CSV-only ward rows withheld']].map(([n,label])=><div key={label} className="rounded-xl bg-muted p-3"><p className="text-xl font-extrabold text-ink">{format(Number(n))}</p><p className="text-xs font-semibold text-ink-soft">{label}</p></div>)}
                </div>
                <p className="mt-4 text-sm leading-relaxed text-ink-soft">All 410 arts rows match the official linked CSV records in source order and all four cells character-for-character. Six lowercase ward rows appear only in the underlying CSV files and are withheld, with no reason inferred. Together with the eight other separately verified BHU source rounds, the source archive covers all {format(BHU_ARTS_COUNTS.portalTotal)} portal aggregate rows across 11 exact round labels. This is source evidence, not a canonical database import.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">The minimum scores are the university’s literal published values. Select one source at a time: no cross-round or category equivalence is inferred, no national CUET rank or percentile conversion, no admission probability or 2027 forecast, and no personal score input. Arts scoring bases may differ from other programmes.</p>
                <a className="mt-2 inline-flex min-h-11 items-center font-bold text-navy-700 underline" href={BHU_PORTAL} target="_blank" rel="noopener noreferrer">Official BHU cutoff portal ↗</a>
                <div><BhuSourceArchiveLink/></div>
            </section>
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="bhu-art-rounds">
                <h2 id="bhu-art-rounds" className="text-lg font-extrabold text-ink">Choose one exact issuer source</h2>
                <nav aria-label="Arts round sources" className="mt-3 grid gap-2 sm:grid-cols-3">
                    {BHU_ARTS_SOURCES.map(s=><Link key={s.round} href={bhuArtsHref({round:s.round,unit:'',programme:'',category:''},1)} aria-current={source?.round===s.round?'page':undefined} className="min-h-11 rounded-xl border border-line p-3 text-sm font-bold text-navy-700"><span className="whitespace-pre-wrap">{s.round}</span>{s.round.endsWith(' ')&&<span className="block text-xs font-normal text-ink-soft">Issuer label has a trailing space</span>}<span className="block text-xs text-ink-soft">{s.count} portal rows</span></Link>)}
                </nav>
                {source&&<><p className="mt-4 text-sm text-ink"><span className="font-bold whitespace-pre-wrap">{source.round}</span>: {source.count} supported of {source.csvRows} CSV rows, {source.withheldWardRows.length} ward rows withheld.</p><p className="mt-1 text-xs text-ink-soft">{source.note} (historical issuer note). Reviewed 28 December 2026 (IST).</p><a className="mt-2 inline-flex min-h-11 items-center font-bold text-navy-700 underline" href={source.csv} target="_blank" rel="noopener noreferrer">Official selected aggregate CSV ↗</a></>}
            </section>
            {source&&<section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="bhu-filters">
                <h2 id="bhu-filters" className="text-lg font-extrabold text-ink">Find exact records in the selected source</h2>
                <form action="/bhu-cuet-arts-historical-scores" method="get" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <input type="hidden" name="round" value={source.round}/>
                    {([['unit','Department / faculty',source.units],['programme','Exact programme',source.programmes],['category','Seat category',source.categories]] as const).map(([name,label,opts])=><label className="min-w-0 text-sm font-bold text-ink" key={name}>{label}<select name={name} defaultValue={filters[name]} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-card px-2 text-sm text-ink"><option value="">All listed</option>{opts.map(v=><option key={v} value={v}>{v}</option>)}</select></label>)}
                    <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-3"><button type="submit" className="min-h-11 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">Apply filters</button><Link href={bhuArtsHref({round:source.round,unit:'',programme:'',category:''},1)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Reset filters</Link></div>
                </form>
            </section>}
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="bhu-arts-results">
                <h2 id="bhu-arts-results" tabIndex={-1} className="scroll-mt-3 text-lg font-extrabold text-ink focus-visible:outline-2 focus-visible:outline-navy-600">Selected source minimum scores</h2>
                {!result?<p role="alert" className="mt-3 text-sm font-semibold text-amber-900">Unrecognised or repeated source or filter. Choose one exact source.</p>:result.total===0?<p role="status" className="mt-3 text-sm text-ink-soft">No source rows match these exact filters; no inference about eligibility or seats.</p>:<>
                    <p role="status" className="my-3 text-sm text-ink-soft">{format(result.total)} matching rows · page {result.page} of {result.pageCount} · source order</p>
                    <div className="grid gap-2 sm:grid-cols-2">{result.rows.map(row=><article key={row.sourceRow} className="min-w-0 rounded-xl border border-line p-3"><p className="break-words text-sm font-bold text-ink">{row.programme}</p><p className="mt-1 break-words text-xs text-ink-soft">{row.unit}</p><p className="mt-2 text-xs text-ink-soft">{row.category} · source CSV row {row.sourceRow}</p><p className="mt-1 text-lg font-extrabold tabular-nums text-ink">{row.score} <span className="text-xs font-medium text-ink-soft">Min Score</span></p></article>)}</div>
                    {result.pageCount>1&&<nav aria-label="Source records pages" className="mt-4 flex items-center justify-between gap-2">{result.page>1?<Link href={bhuArtsHref(filters,result.page-1)+'#bhu-arts-results'} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">← Previous</Link>:<span/>}<span className="text-xs text-ink-soft">Page {result.page} of {result.pageCount}</span>{result.page<result.pageCount?<Link href={bhuArtsHref(filters,result.page+1)+'#bhu-arts-results'} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">Next →</Link>:<span/>}</nav>}
                </>}
            </section>
            <Link href="/bhu-cuet-spot1-historical-scores" className="mr-4 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Open separate official BHU Spot Round 1 scope →</Link>
            <Link href="/rank-evidence" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Back to official rank and score evidence →</Link>
        </div>
    </>;
}

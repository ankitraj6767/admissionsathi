import type {Metadata} from 'next';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {BIHAR_PGDAC_PATH,biharPgdacData,queryBiharPgdac} from '@/lib/bihar-pgdac-ranks';
export const metadata:Metadata=buildMetadata({title:'Bihar PGDAC 2026 historical postgraduate dental NEET ranks',description:'Official BCECEB PGDAC historical opening and closing NEET rank fields for four separate counselling rounds. Exact scope and source labels.',path:BIHAR_PGDAC_PATH});
const fmt=(n:number)=>n.toLocaleString('en-IN');
const select='mt-1 min-h-11 w-full rounded-xl border border-line bg-card px-3 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500';
export default async function BiharPgdacPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const result=queryBiharPgdac(await searchParams);
 const d=biharPgdacData;
 return <>
  <PageHeader eyebrow="Official BCECEB postgraduate dental counselling evidence" title="Bihar PGDAC 2026 historical dental ranks" description="Explore each separately published round of the official PGDAC aggregate rank report. No personal rank prediction or future admission guarantee." breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'Bihar PGDAC historical ranks'}]}/>
  <div className="shell min-w-0 space-y-5 py-6">
   <section aria-label="Historical source coverage" className="rounded-2xl border border-line bg-card p-4 shadow-card sm:p-6">
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[[40,'Published aggregate records'],[4,'Separate reports'],[3,'Literal institution labels'],[383,'Reconciled source cells']].map(([count,label])=><div key={label} className="rounded-xl bg-muted p-3"><p className="text-xl font-extrabold text-ink">{fmt(Number(count))}</p><p className="mt-1 text-xs text-ink-soft">{label}</p></div>)}</div>
    <p className="mt-4 text-sm leading-relaxed text-ink-soft">All four official BCECEB PDFs are individually reconciled. Round 1 and Round 2 publish seat type (OPEN or FEMALE). Round 3 and the stray vacancy round omit that column, so their seat type is not published and must not be inferred. The Round 2 PDF title spells PGDAC as PGAC; the official BCECEB notice identifies it as PGDAC. Branch spellings are preserved literally.</p>
    <div className="mt-3 rounded-xl border border-amber-100 bg-amber-50 p-3 text-sm leading-relaxed text-amber-900"><h2 className="font-extrabold">Published NEET rank terminology only</h2><p className="mt-1">The tables label the columns NEET OPENING RANK and NEET CLOSING RANK, without independently establishing their precise AIR equivalence or an MDS rank-list equivalence. We do not infer these, convert UR/CAT rank columns, compare rounds arithmetically, or predict personal eligibility, vacancies, enrolment or admission chances.</p></div>
    <a href={d.portal} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Official BCECEB notices ↗</a><p className="text-xs text-ink-soft">Reviewed {d.reviewedOn} (India) · aggregate reports only, no applicant data.</p>
   </section>
   <section aria-labelledby="pgdac-round" className="rounded-2xl border border-line bg-card p-4 sm:p-6">
    <h2 id="pgdac-round" className="text-lg font-extrabold text-ink">Choose a separate published round</h2>
    <nav aria-label="PGDAC reports" className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{d.rounds.map(r=><Link key={r.key} href={BIHAR_PGDAC_PATH+'?round='+r.key} aria-current={result?.report.key===r.key?'page':undefined} className={'flex min-h-11 flex-col justify-center rounded-xl border p-3 text-sm font-bold '+(result?.report.key===r.key?'border-navy-700 bg-navy-700 text-white':'border-line text-ink')}><span>{r.label}</span><span className="text-xs font-medium">{r.sourceRows} records</span></Link>)}</nav>
   </section>
   {!result?<p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">An unrecognised or repeated scope was supplied. Select a published round and its exact labels.</p>:<>
   <section aria-labelledby="pgdac-scope" className="rounded-2xl border border-line bg-card p-4 sm:p-6">
    <h2 id="pgdac-scope" className="text-lg font-extrabold text-ink">{result.report.label}: exact published filters</h2>
    <a href={result.report.source} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Official report PDF ↗</a>
    <form action={BIHAR_PGDAC_PATH} method="get" className="grid gap-3 sm:grid-cols-2">
     <input type="hidden" name="round" value={result.report.key}/>
     <label className="text-sm font-bold text-ink">Published branch<select name="branch" className={select} defaultValue={result.filters.branch}><option value="">All published branches</option>{result.options.branches.map(v=><option key={v}>{v}</option>)}</select></label>
     <label className="text-sm font-bold text-ink">Published category<select name="category" className={select} defaultValue={result.filters.category}><option value="">All published categories</option>{result.options.categories.map(v=><option key={v}>{v}</option>)}</select></label>
     {result.report.seatTypePublished?<label className="text-sm font-bold text-ink">Published seat type<select name="seatType" className={select} defaultValue={result.filters.seatType}><option value="">All published seat types</option>{result.options.seatTypes.map(v=><option key={v}>{v}</option>)}</select></label>:<p className="text-sm text-ink-soft">Seat type not published in this round.</p>}
     <div className="flex flex-wrap items-end gap-2"><button type="submit" className="min-h-11 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">Apply exact filters</button><Link href={BIHAR_PGDAC_PATH+'?round='+result.report.key} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Reset filters</Link></div>
    </form>
   </section>
   <section aria-labelledby="pgdac-records" className="rounded-2xl border border-line bg-card p-4 sm:p-6">
    <h2 id="pgdac-records" className="text-lg font-extrabold text-ink">{result.report.label}: published historical records</h2>
    <p role="status" className="my-3 text-sm text-ink-soft">{result.records.length} of {result.report.sourceRows} records in this separate report. {result.records.length===0?'No published row in this exact scope; absence does not establish eligibility or vacancies.':'All matching records shown.'}</p>
    <ul aria-label="Published PGDAC historical records" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{result.records.map(r=><li key={r.row} className="min-w-0 rounded-xl border border-line bg-card p-4 shadow-card"><h3 className="break-words font-extrabold text-ink">{r.institute}</h3><p className="mt-1 text-xs font-semibold text-ink-soft">{r.branch} · {r.category} · {r.seatType??'Seat type not published'}</p><dl className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-muted p-3"><div><dt className="text-xs text-ink-soft">NEET opening rank</dt><dd className="font-extrabold tabular-nums">{fmt(r.openingNeetRank)}</dd></div><div><dt className="text-xs text-ink-soft">NEET closing rank</dt><dd className="font-extrabold tabular-nums">{fmt(r.closingNeetRank)}</dd></div></dl><a href={result.report.source+'#page=1'} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">Official PDF · p. 1, row {r.row}<span className="sr-only"> · {r.institute} {r.branch}</span></a></li>)}</ul>
   </section></>}
   <aside className="rounded-2xl border border-line bg-card p-4 sm:p-6"><h2 className="font-extrabold text-ink">Separate evidence sources</h2><p className="mt-2 text-sm text-ink-soft">PGDAC dental reports are not interchangeable with PGMAC medical reports.</p><div className="mt-3 flex flex-wrap gap-x-4"><Link href="/bihar-pgmac-historical-ranks" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Separate Bihar PGMAC medical evidence →</Link><Link href="/rank-evidence" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">All official rank evidence →</Link></div></aside>
  </div>
 </>;
}

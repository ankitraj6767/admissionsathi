import type {Metadata} from 'next';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {BIHAR_PG_AYUSH_PATH,biharPgAyushData,queryBiharPgAyush} from '@/lib/bihar-pgmac-ayush-ranks';
export const metadata:Metadata=buildMetadata({title:'Bihar PGMAC AYUSH 2026 historical postgraduate AYUSH AIAPGET ranks',description:'Official BCECEB PGMAC AYUSH historical opening and closing AIAPGET rank fields for three separate counselling rounds. Exact scope and source labels.',path:BIHAR_PG_AYUSH_PATH});
const fmt=(n:number)=>n.toLocaleString('en-IN');
const select='mt-1 min-h-11 w-full rounded-xl border border-line bg-card px-3 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500';
export default async function BiharPgAyushPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const result=queryBiharPgAyush(await searchParams);
 const d=biharPgAyushData;
 return <>
  <PageHeader eyebrow="Official BCECEB postgraduate AYUSH counselling evidence" title="Bihar PGMAC AYUSH 2026 historical AYUSH ranks" description="Explore each separately published round of the official PGMAC AYUSH aggregate rank report. No personal rank prediction or future admission guarantee." breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'Bihar PGMAC AYUSH historical ranks'}]}/>
  <div className="shell min-w-0 space-y-5 py-6">
   <section aria-label="Historical source coverage" className="rounded-2xl border border-line bg-card p-4 shadow-card sm:p-6">
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[[135,'Published aggregate records'],[3,'Separate reports'],[4,'Reconciled source pages'],[1616,'Reconciled source cells']].map(([count,label])=><div key={label} className="rounded-xl bg-muted p-3"><p className="text-xl font-extrabold text-ink">{fmt(Number(count))}</p><p className="mt-1 text-xs text-ink-soft">{label}</p></div>)}</div>
    <p className="mt-4 text-sm leading-relaxed text-ink-soft">The three official BCECEB reports reviewed here cover Round 2, Round 3 and stray vacancy round I, including all four pages. No verified Round 1 aggregate report is included. Round 2 and Round 3 provide a COURSE column and OPEN SEAT/FEMALE SEAT labels; the stray report omits COURSE and uses OPEN. Five literal institution labels and 28 branch labels are included; no mapping is inferred. The stray report prints the AIAPGET rank value 5234.5; it is kept exactly as published, not rounded or interpreted as an ordinary integer rank.</p>
    <div className="mt-3 rounded-xl border border-amber-100 bg-amber-50 p-3 text-sm leading-relaxed text-amber-900"><h2 className="font-extrabold">Published AIAPGET rank terminology only</h2><p className="mt-1">The tables label the columns AIAPGET OPENING RANK and AIAPGET CLOSING RANK, without independently establishing their precise AIR or discipline-specific rank-list equivalence. We do not infer AIR, convert UR/CAT rank columns, compare rounds arithmetically, or predict personal eligibility, vacancies, enrolment or admission chances.</p></div>
    <a href={d.portal} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Official BCECEB notices ↗</a><p className="text-xs text-ink-soft">Reviewed {d.reviewedOn} (India) · aggregate reports only, no applicant data.</p>
   </section>
   <section aria-labelledby="ayush-round" className="rounded-2xl border border-line bg-card p-4 sm:p-6">
    <h2 id="ayush-round" className="text-lg font-extrabold text-ink">Choose a separate published round</h2>
    <nav aria-label="PGMAC AYUSH reports" className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">{d.rounds.map(r=><Link key={r.key} href={BIHAR_PG_AYUSH_PATH+'?round='+r.key} aria-current={result?.report.key===r.key?'page':undefined} className={'flex min-h-11 flex-col justify-center rounded-xl border p-3 text-sm font-bold '+(result?.report.key===r.key?'border-navy-700 bg-navy-700 text-white':'border-line text-ink')}><span>{r.label}</span><span className="text-xs font-medium">{r.sourceRows} records</span></Link>)}</nav>
   </section>
   {!result?<p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">An unrecognised or repeated scope was supplied. Select a published round and its exact labels.</p>:<>
   <section aria-labelledby="ayush-scope" className="rounded-2xl border border-line bg-card p-4 sm:p-6">
    <h2 id="ayush-scope" className="text-lg font-extrabold text-ink">{result.report.label}: exact published filters</h2>
    <a href={result.report.source} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Official report PDF ↗</a>
    <form action={BIHAR_PG_AYUSH_PATH} method="get" className="grid gap-3 sm:grid-cols-2">
     <input type="hidden" name="round" value={result.report.key}/>
     {result.report.coursePublished?<label className="text-sm font-bold text-ink">Published course<select name="course" className={select} defaultValue={result.filters.course}><option value="">All published courses</option>{result.options.courses.map(v=><option key={v}>{v}</option>)}</select></label>:<p className="text-sm text-ink-soft">Course not published in this round.</p>}
     <label className="text-sm font-bold text-ink">Published branch<select name="branch" className={select} defaultValue={result.filters.branch}><option value="">All published branches</option>{result.options.branches.map(v=><option key={v}>{v}</option>)}</select></label>
     <label className="text-sm font-bold text-ink">Published course type<select name="courseType" className={select} defaultValue={result.filters.courseType}><option value="">All published course types</option>{result.options.courseTypes.map(v=><option key={v}>{v}</option>)}</select></label>
     <label className="text-sm font-bold text-ink">Published category<select name="category" className={select} defaultValue={result.filters.category}><option value="">All published categories</option>{result.options.categories.map(v=><option key={v}>{v}</option>)}</select></label>
     <label className="text-sm font-bold text-ink">Published seat type<select name="seatType" className={select} defaultValue={result.filters.seatType}><option value="">All published seat types</option>{result.options.seatTypes.map(v=><option key={v}>{v}</option>)}</select></label>
     <div className="flex flex-wrap items-end gap-2"><button type="submit" className="min-h-11 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">Apply exact filters</button><Link href={BIHAR_PG_AYUSH_PATH+'?round='+result.report.key} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Reset filters</Link></div>
    </form>
   </section>
   <section aria-labelledby="ayush-records" className="rounded-2xl border border-line bg-card p-4 sm:p-6">
    <h2 id="ayush-records" className="text-lg font-extrabold text-ink">{result.report.label}: published historical records</h2>
    <p role="status" className="my-3 text-sm text-ink-soft">{result.records.length} of {result.report.sourceRows} records in this separate report. {result.records.length===0?'No published row in this exact scope; absence does not establish eligibility or vacancies.':'All matching records shown.'}</p>
    <ul aria-label="Published PGMAC AYUSH historical records" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{result.records.map(r=><li key={r.page+':'+r.row} className="min-w-0 rounded-xl border border-line bg-card p-4 shadow-card"><h3 className="break-words font-extrabold text-ink">{r.institute}</h3><p className="mt-1 text-xs font-semibold text-ink-soft">{r.course??'Course not published'} · {r.branch} · {r.category} · {r.courseType} · {r.seatType}</p><dl className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-muted p-3"><div><dt className="text-xs text-ink-soft">AIAPGET opening rank</dt><dd className="font-extrabold tabular-nums">{r.openingAiapgetRank}</dd></div><div><dt className="text-xs text-ink-soft">AIAPGET closing rank</dt><dd className="font-extrabold tabular-nums">{r.closingAiapgetRank}</dd></div></dl><a href={result.report.source+'#page='+r.page} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">Official PDF · p. {r.page}, row {r.row}<span className="sr-only"> · {r.institute} {r.branch}</span></a></li>)}</ul>
   </section></>}
   <aside className="rounded-2xl border border-line bg-card p-4 sm:p-6"><h2 className="font-extrabold text-ink">Separate evidence sources</h2><p className="mt-2 text-sm text-ink-soft">PGMAC AYUSH reports are not interchangeable with UG AYUSH, MCC or other medical postgraduate ranks.</p><div className="mt-3 flex flex-wrap gap-x-4"><Link href="/bihar-ugmac-ayush-historical-ranks" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Separate Bihar UGMAC AYUSH evidence →</Link><Link href="/rank-evidence" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">All official rank evidence →</Link></div></aside>
  </div>
 </>;
}

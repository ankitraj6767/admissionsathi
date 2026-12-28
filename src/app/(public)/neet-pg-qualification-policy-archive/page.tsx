import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {NEET_PG_POLICY_ARCHIVE,NEET_PG_POLICY_ARCHIVE_PATH,NEET_PG_2021_CORRECTION,queryNeetPgPolicyArchive} from '@/lib/neet-pg-qualification-policy-archive';
export const metadata=buildMetadata({title:'NEET PG historical qualification policy archive 2021–2024',description:'Selected NBEMS historical qualification notices with exact category scores and percentile thresholds. No rank conversion or current eligibility.',path:NEET_PG_POLICY_ARCHIVE_PATH});
export default async function NeetPgArchivePage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const n=queryNeetPgPolicyArchive((await searchParams).notice);
 return <>
  <PageHeader eyebrow="NBEMS · selected historical policy archive" title="NEET PG historical qualification notices" description="See six source-specific qualification tables for the 2021–2024 examination years. These are past policy thresholds, not predicted ranks." breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'NEET PG historical qualification archive'}]}/>
  <div className="shell space-y-5 py-6">
   <section aria-labelledby="archive-overview" className="rounded-2xl border border-line bg-card p-4 shadow-card sm:p-6">
    <h2 id="archive-overview" className="font-extrabold text-ink">Selected source coverage</h2>
    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{[[6,'Historical notices'],[18,'Category rows'],[12,'Score and percentile rows'],[6,'Percentile-only rows']].map(([v,label])=><div className="rounded-xl bg-muted p-3" key={label}><p className="text-xl font-extrabold text-ink">{v}</p><p className="text-xs font-semibold text-ink-soft">{label}</p></div>)}</div>
    <p className="mt-3 text-sm leading-relaxed text-ink-soft">Select the exact examination year and notice date. Initial results and revised criteria are distinct stages. These selected tables are not a complete historical timeline, not current eligibility, and not comparable score-to-rank distributions. No personal score or category entry is requested.</p>
    <p className="mt-2 text-sm leading-relaxed text-ink-soft">The 2024 exam was conducted in two shifts. The selected 2025 notices about the 2024 examination give revised percentile criteria, not marks. No conversion into marks, rank or admission chance is attempted. The February notice applies the 5th percentile to all three listed categories in its merged source cell.</p>
    <p className="mt-2 text-sm leading-relaxed text-ink-soft">Only selected complete issuer notice PDF text is used. The 2021 revised notice, 2023 later revisions and the 2026 exam are outside this verified selection; no missing value is filled by inference.</p>
   </section>
   <section aria-labelledby="notice-heading" className="rounded-2xl border border-line bg-card p-4 sm:p-6">
    <h2 id="notice-heading" className="text-lg font-extrabold text-ink">Choose exact historical notice</h2>
    <form action={NEET_PG_POLICY_ARCHIVE_PATH} method="get" className="mt-3 flex flex-wrap items-end gap-3">
     <label className="min-w-0 grow text-sm font-bold text-ink">Notice
      <select name="notice" className="mt-1 min-h-11 w-full rounded-xl border border-line bg-card px-2 text-sm text-ink focus-visible:ring-2 focus-visible:ring-navy-500" defaultValue={n?.id??''}>
       <option value="">Choose a notice</option>{NEET_PG_POLICY_ARCHIVE.map(x=><option key={x.id} value={x.id}>{x.year} · {x.date} · {x.stage}</option>)}
      </select>
     </label>
     <button className="min-h-11 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white" type="submit">Show notice</button>
    </form>
   </section>
   {!n?<p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Unsupported or repeated notice. Select an exact listed source.</p>:<section aria-labelledby="selected-heading" className="rounded-2xl border border-line bg-card p-4 sm:p-6">
    <h2 id="selected-heading" className="text-lg font-extrabold text-ink">{n.year} examination · {n.stage}</h2><p role="status" className="my-2 text-sm text-ink-soft">Issuer notice date: {n.date} · 3 published category rows</p>
    <a href={n.source} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Official NBEMS notice PDF ↗</a>
    <ul aria-label="Exact qualifying criteria" className="mt-3 grid gap-3 sm:grid-cols-3">{n.rows.map(row=><li key={row.category} className="min-w-0 rounded-xl border border-line p-4">
     <h3 className="break-words font-bold text-ink">{row.category}</h3>
     <dl className="mt-3 grid gap-2"><div><dt className="text-xs font-medium text-ink-soft">Published qualifying percentile</dt><dd className="text-xl font-extrabold text-ink">{row.percentile}th</dd></div><div><dt className="text-xs font-medium text-ink-soft">Published qualifying score</dt><dd className="font-bold text-ink">{row.score===null?'Not stated in this notice':<>{row.score}/800</>}</dd></div></dl>
    </li>)}</ul>
    {n.id==='2021-initial'&&<p className="mt-4 text-sm leading-relaxed text-ink-soft">The separate 12 October 2021 NBEMS correction repeated these same notice thresholds and identified an error in earlier scorecards, which were invalidated. <a href={NEET_PG_2021_CORRECTION} target="_blank" rel="noopener noreferrer" className="font-bold text-navy-700 underline">Official correction ↗</a></p>}
   </section>}
   <aside className="rounded-2xl border border-line bg-card p-4 sm:p-6"><h2 className="font-extrabold text-ink">Separate historical reference</h2><Link href="/neet-pg-historical-qualification" className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">NEET PG 2025 historical qualification score checker →</Link><p className="mt-2 text-sm text-ink-soft">This archive does not establish percentile attained, rank, counselling eligibility or admission probability. Refer to current official notices for current admissions.</p></aside>
  </div>
 </>;
}

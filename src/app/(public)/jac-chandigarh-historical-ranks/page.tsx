import type {Metadata} from 'next';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {JAC_CHD_PATH,jacChdSource,queryJacChdRanks,jacChdHref} from '@/lib/jac-chandigarh-historical-ranks';
export const metadata:Metadata=buildMetadata({title:'JAC Chandigarh 2026 historical B.Tech and B.Arch ranks',description:'Official JAC Chandigarh 2026 aggregate opening and closing rank report by exact round, programme, institute, quota and category.',path:JAC_CHD_PATH});
const options=[['round','Official round',jacChdSource.rounds],['institute','Institute',jacChdSource.institutes],['program','Programme',jacChdSource.programs],['quota','Quota',jacChdSource.quotas],['category','Category',jacChdSource.categories]] as const;
export default async function JacChdPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const result=queryJacChdRanks(await searchParams);
    return <>
        <PageHeader eyebrow="Official JAC Chandigarh · 2026" title="JAC Chandigarh historical engineering and architecture ranks" description="Complete official opening and closing rank report · separate historical allocation rounds" breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'JAC Chandigarh ranks'}]}/>
        <div className="shell min-w-0 space-y-5 py-6">
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="scope">
                <h2 id="scope" className="text-lg font-extrabold">Verified historical source scope</h2>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{[[787,'Published rows'],[5,'Printed institutions'],[19,'Programme titles'],[28,'Category labels']].map(([n,label])=><div key={label} className="rounded-xl bg-muted p-3"><p className="text-xl font-extrabold">{n}</p><p className="text-xs text-ink-soft">{label}</p></div>)}</div>
                <p className="mt-3 text-sm leading-relaxed text-ink-soft">The issuer’s complete 2026 B.Tech and B.Arch report includes Round 1 (230 rows), Round 2 (177), Round 3 (122), Special Round (149) and SPOT Round (109). All 6,304 table cells, including headings, reconcile between independent HTML parsers. Source rank values retain the printed decimal or integer formatting.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">These are source-specific Opening Rank and Closing Rank values. The report does not establish equivalence across programmes, rounds, rank lists or national AIR. No personal rank comparison, guaranteed admission, eligibility inference, forecast or vacancy claims. Exact issuer titles and labels are preserved.</p>
                <div className="mt-2 flex flex-wrap gap-4"><a href={jacChdSource.source} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Official 2026 OR-CR report ↗</a><a href={jacChdSource.index} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Official historical OR-CR index ↗</a></div>
            </section>
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="filters">
                <h2 id="filters" className="font-extrabold">Choose exact historical scope</h2>
                <form action={JAC_CHD_PATH} method="get" className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {options.map(([key,label,values],i)=><label key={key} className="min-w-0 text-sm font-bold">{label}<select name={key} defaultValue={result?.selected[i]??(i===0?'Round 1':'')} className="mt-1 block min-h-11 w-full min-w-0 rounded-xl border border-line bg-card px-3">{i!==0&&<option value="">All source labels</option>}{values.map(v=><option key={v} value={v}>{v}</option>)}</select></label>)}
                    <button className="self-end min-h-11 rounded-xl bg-navy-700 px-4 font-bold text-white">Apply exact filters</button>
                </form>
            </section>
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="results">
                <h2 id="results" tabIndex={-1} className="scroll-mt-24 text-lg font-extrabold">Historical source results</h2>
                {!result?<p role="alert" className="rounded-xl bg-amber-50 p-3 text-amber-900">Unsupported, repeated or out-of-range source selection. Choose one exact round and supported filters.</p>:<>
                    <p role="status" className="mb-3 text-sm text-ink-soft">{result.total} source rows · Page {result.page} of {result.pages} · {result.selected[0]}</p>
                    {result.total===0?<p className="text-sm text-ink-soft">No matching aggregate row in this source scope. No vacancy or admission conclusion.</p>:<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{result.rows.map(r=><article key={r.serial} className="min-w-0 rounded-xl border border-line p-3">
                        <p className="text-xs text-ink-soft">Source row {r.serial} · {r.round}</p><h3 className="mt-1 break-words text-sm font-extrabold">{r.institute}</h3><p className="mt-1 text-sm">{r.program}</p><p className="mt-2 break-words text-xs text-ink-soft">{r.quota} · {r.category}</p>
                        <dl className="mt-3 grid grid-cols-2 gap-2">{[['Opening Rank',r.opening],['Closing Rank',r.closing]].map(([label,value])=><div key={label} className="rounded-lg bg-muted p-2"><dt className="text-xs text-ink-soft">{label}</dt><dd className="break-words font-bold tabular-nums">{value}</dd></div>)}</dl>
                    </article>)}</div>}
                    {result.pages>1&&<nav aria-label="Historical results pages" className="mt-4 flex flex-wrap gap-2">{Array.from({length:result.pages},(_,i)=>i+1).map(n=><Link key={n} href={jacChdHref(result.selected,n)} aria-current={n===result.page?'page':undefined} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-line px-3 font-bold">{n}</Link>)}</nav>}
                </>}
            </section>
            <aside className="rounded-2xl border border-line bg-card p-4 sm:p-6"><h2 className="font-extrabold">Other independently scoped engineering evidence</h2><p className="mt-1 text-sm text-ink-soft">JoSAA and JAC Delhi publish separate rank lists and counselling scopes. Use their own source definitions rather than converting Chandigarh values.</p><div className="mt-2 flex flex-wrap gap-x-4"><Link href="/jee-main-historical-rank-match" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">JoSAA historical JEE Main rank matching →</Link><Link href="/jac-delhi-cutoffs" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Separate JAC Delhi historical ranks →</Link></div></aside>
            <Link href="/rank-evidence" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">All official historical rank evidence →</Link>
        </div>
    </>;
}

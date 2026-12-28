import type {Metadata} from 'next';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {DU_ILC_SOURCE,DU_ILC_COUNTS,DU_ILC_NOTICES,queryIlcNotice,ilcNoticeHref,ilcCellKind} from '@/lib/du-clat-ilc-historical-scores';
export const metadata:Metadata=buildMetadata({title:'University of Delhi CLAT ILC historical cut-offs | 2026',description:'Official six DU five-year integrated law CLAT-based cutoff notices, literal scores, category and CW priority evidence.',path:'/du-clat-ilc-historical-scores'});
export default async function DuClatIlcPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const result=queryIlcNotice(await searchParams);
    return <>
        <PageHeader eyebrow="Official law admission evidence" title="University of Delhi CLAT integrated law historical cut-offs" description="2026–27 · Six distinct Faculty of Law allocation notices · Exact published values" breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'DU CLAT historical scores'}]}/>
        <div className="shell space-y-5 py-6">
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="scope">
                <h2 id="scope" className="text-lg font-extrabold text-ink">Verified historical source scope</h2>
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[[DU_ILC_COUNTS.notices,'Official notices'],[DU_ILC_COUNTS.numeric,'Numeric score cells'],[DU_ILC_COUNTS.vacancy,'Historical no-vacancy cells'],[DU_ILC_COUNTS.priority,'Literal CW priority markers']].map(([n,label])=><div key={label} className="rounded-xl bg-muted p-3"><p className="text-xl font-extrabold text-ink">{n}</p><p className="text-xs font-semibold text-ink-soft">{label}</p></div>)}
                </div>
                <p className="mt-4 text-sm leading-relaxed text-ink-soft">University of Delhi Faculty of Law Five-Year Integrated Law Course admissions, 2026–27. The 2026 official bulletin says allocation uses CLAT-2026 scores subject to eligibility, merit, category and seat availability. This is a historical source archive of numeric score values, not CLAT All India Rank or category rank; no current eligibility or probability, no personal score input, no 2027 prediction.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">Programme and category labels are reproduced literally, including the first notice’s “BB.A.” label and the source’s OBC label (not silently relabelled). NO VACANCY / No Vacancy denotes the printed historical notice, not zero marks or current vacancies. CW priority markers are not scores. Only printed categories and programme tables are shown; missing rows are not inferred.</p>
                <div className="mt-2 flex flex-wrap gap-x-4"><a className="inline-flex min-h-11 items-center font-bold text-navy-700 underline" href={DU_ILC_SOURCE.index} target="_blank" rel="noopener noreferrer">Official admissions source index ↗</a><a className="inline-flex min-h-11 items-center font-bold text-navy-700 underline" href={DU_ILC_SOURCE.bulletin+'#page=10'} target="_blank" rel="noopener noreferrer">Official 2026 bulletin score basis ↗</a></div>
                <p className="text-xs text-ink-soft">Reviewed 28 December 2026 (IST). All 142 category and value cells across six notices independently reconciled.</p>
            </section>
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="notices">
                <h2 id="notices" className="text-lg font-extrabold text-ink">Choose one exact allocation notice</h2>
                <nav aria-label="Allocation source notices" className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{DU_ILC_NOTICES.map(n=><Link key={n.key} href={ilcNoticeHref(n.key)+'#ilc-results'} aria-current={result?.key===n.key?'page':undefined} className="min-h-11 rounded-xl border border-line p-3 text-sm font-bold text-navy-700">{n.heading}<span className="mt-1 block text-xs font-normal text-ink-soft">{n.date} · {n.count} rows</span></Link>)}</nav>
            </section>
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="ilc-results">
                <h2 id="ilc-results" tabIndex={-1} className="scroll-mt-3 text-lg font-extrabold text-ink focus-visible:outline-2 focus-visible:outline-navy-600">Selected notice cut-off values</h2>
                {!result?<p role="alert" className="mt-3 text-sm font-semibold text-amber-900">Unrecognised or repeated notice. Choose one exact source.</p>:<>
                    <p className="mt-3 text-sm font-bold text-ink">{result.heading} · {result.date}</p><a href={result.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Official selected notice PDF ↗</a>
                    <p role="status" className="mb-3 text-sm text-ink-soft">{result.groups.reduce((s,g)=>s+g.rows.length,0)} printed category rows · source order only</p>
                    <div className="grid gap-3 sm:grid-cols-2">{result.groups.map(g=><article key={g.sourceTable} className="min-w-0 rounded-xl border border-line p-3"><p className="text-xs text-ink-soft">Source PDF page 1, table {g.sourceTable}</p><h3 className="mt-1 text-sm font-bold text-ink">{g.programme}</h3><dl className="mt-2 space-y-1">{g.rows.map(([cat,value],i)=><div key={cat} className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-2 rounded-lg bg-muted p-2"><dt className="text-xs text-ink-soft">{cat}<span className="block">Row {i+1}</span></dt><dd className="break-words text-sm font-bold tabular-nums text-ink">{value}<span className="block text-xs font-normal text-ink-soft">{ilcCellKind(value)==='score'?'CLAT-score value':ilcCellKind(value)==='priority'?'Literal CW priority, not score':'Historical notice only'}</span></dd></div>)}</dl></article>)}</div>
                </>}
            </section>
            <Link href="/clat-historical-ranks" className="mr-4 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Open separate NLU CLAT historical rank evidence →</Link>
            <Link href="/rank-evidence" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Back to official rank and score evidence →</Link>
        </div>
    </>;
}

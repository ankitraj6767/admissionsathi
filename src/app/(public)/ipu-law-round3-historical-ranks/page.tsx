import type {Metadata} from 'next';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {IPU_LAW_PATH,ipuLawEvidence,queryIpuLawRanks} from '@/lib/ipu-law-round3-historical-ranks';

export const metadata:Metadata=buildMetadata({title:'GGSIPU integrated law Round 3 historical ranks | 2026',description:'Official GGSIPU Code 121 Round 3 aggregate source rank pairs by exact programme and reservation code.',path:IPU_LAW_PATH});
export default async function IpuLawPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const result=queryIpuLawRanks(await searchParams);
    return <>
        <PageHeader eyebrow="Official GGSIPU · Code 121 · Round 3" title="GGSIPU integrated law historical rank pairs" description="2026–27 counselling · 24 source programme rows · exact reservation codes" breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'GGSIPU historical ranks'}]}/>
        <div className="shell min-w-0 space-y-5 py-6">
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="scope">
                <h2 id="scope" className="text-lg font-extrabold">Verified historical source scope</h2>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{[[24,'Institute–programme rows'],[15,'Printed reservation codes'],[128,'Printed rank pairs'],[232,'Blank category cells']].map(([n,label])=><div key={label} className="rounded-xl bg-muted p-3"><p className="text-xl font-extrabold">{n}</p><p className="text-xs text-ink-soft">{label}</p></div>)}</div>
                <p className="mt-3 text-sm leading-relaxed text-ink-soft">The official PDF is dated 24 July 2026; the issuer index labels it 25 July 2026. All 450 table cells including header, serials and labels reconcile between ruled-grid and independent Poppler extraction. Results preserve original institute and programme wording, literal Min Rank and Max Rank strings, priority suffixes and blank cells.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">This source does not establish equivalence to national AIR or category ranks. No personal rank comparison, forecast or eligibility inference. Blank does not mean zero, vacancy or ineligibility. Priority suffixes are shown without conversion or interpretation. The source codes remain literal, including its printed legend typos.</p>
                <div className="mt-2 flex flex-wrap gap-4"><a href={ipuLawEvidence.source} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Official Round 3 PDF ↗</a><a href={ipuLawEvidence.sourceIndex} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Official cutoff index ↗</a></div>
            </section>
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="category">
                <h2 id="category" className="font-extrabold">Choose exact source reservation code</h2>
                <form action={IPU_LAW_PATH} method="get" className="mt-3 flex flex-wrap items-end gap-3">
                    <label className="text-sm font-bold">Source code<select name="category" defaultValue={result?.category??'OPNOHS'} className="mt-1 block min-h-11 rounded-xl border border-line bg-card px-3">{ipuLawEvidence.codes.map(c=><option key={c}>{c}</option>)}</select></label>
                    <button className="min-h-11 rounded-xl bg-navy-700 px-4 font-bold text-white">Apply exact filter</button>
                </form>
            </section>
            {!result?<p role="alert" className="rounded-xl bg-amber-50 p-3 text-amber-900">Unsupported or repeated source code. Choose one exact code.</p>:<section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="results">
                <h2 id="results" className="text-lg font-extrabold">{result.category} · Source rows</h2>
                <p role="status" className="mb-3 text-sm text-ink-soft">{result.rows.filter(r=>r.pair).length} printed pairs · {result.rows.filter(r=>!r.pair).length} blank category cells</p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{result.rows.map(r=><article key={r.serial} className="min-w-0 rounded-xl border border-line p-3">
                    <p className="text-xs text-ink-soft">Source table row {r.serial}</p><h3 className="mt-1 break-words text-sm font-extrabold">{r.institute}</h3><p className="mt-1 text-xs">{r.course}</p>
                    {r.pair?<dl className="mt-3 grid grid-cols-2 gap-2">{['Min Rank','Max Rank'].map((label,i)=><div key={label} className="rounded-lg bg-muted p-2"><dt className="text-xs text-ink-soft">{label}</dt><dd className="break-words font-bold tabular-nums">{r.pair?.[i]}</dd></div>)}</dl>:<p className="mt-3 text-sm text-ink-soft">Blank in source</p>}
                </article>)}</div>
            </section>}
            <Link href="/clat-historical-ranks" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Separate national CLAT historical rank evidence →</Link>
        </div>
    </>;
}

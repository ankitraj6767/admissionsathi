import type {Metadata} from 'next';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {
    CUET_2025_BULLETIN,CUET_2026_BULLETIN,DU_ECONOMICS_PROGRAMME,DU_ECONOMICS_CATEGORY,
    DU_ECONOMICS_PRIOR_SOURCE,DU_ECONOMICS_CURRENT_SOURCE,getDuEconomicsYearlyEvidence,
} from '@/lib/du-cuet-economics-yearly-evidence';

export const metadata:Metadata=buildMetadata({
    title:'DU CUET Economics UR Historical Evidence | Round I 2025–26 and 2026–27',
    description:'Compare the literal official DU B.A. Economics UR Round I minimum allocation scores by exact college label in two separate admission cycles. No forecast or cross-year score conversion.',
    path:'/du-cuet-economics-yearly-evidence',
});

export default function DuCuetEconomicsYearlyEvidencePage(){
    const {rows,counts}=getDuEconomicsYearlyEvidence();
    const fmt=(n:number)=>n.toLocaleString('en-IN');
    return <>
        <PageHeader eyebrow="Official historical score evidence" title="DU Economics: two admission cycles"
            description={`${DU_ECONOMICS_PROGRAMME} · ${DU_ECONOMICS_CATEGORY} · First allocation round in 2025–26 and 2026–27`}
            breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'DU CUET scores',href:'/du-cuet-historical-scores'},{label:'Two-cycle evidence'}]}/>
        <div className="shell space-y-5 py-6">
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-label="Reviewed source coverage">
                <h2 className="text-xl font-extrabold text-ink">Literal source comparison, not a model</h2>
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {[[counts.prior,'2025–26 source rows'],[counts.current,'2026–27 source rows'],[counts.paired,'Exact college-label pairs'],[counts.pairedNumeric,'Numeric pairs'],[counts.priorOnly,'2025–26 only exact label'],[counts.currentOnly,'2026–27 only exact label']].map(([number,label])=>(
                        <div key={label} className="rounded-xl bg-muted p-3"><p className="text-xl font-extrabold text-ink">{fmt(Number(number))}</p><p className="mt-1 text-xs font-semibold text-ink-soft">{label}</p></div>
                    ))}
                </div>
                <p className="mt-4 text-sm leading-relaxed text-ink-soft">Both National Testing Agency bulletins specify the same 50-question marking structure with +5 per correct response and −1 per incorrect response. They also describe normalisation within each examination cycle, not an equivalence between the years. These published scores therefore remain separate observations. We do not calculate an admission forecast, prediction error, percentage change, cross-year rank or score conversion.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">Exact printed college, programme and UR labels are matched without fuzzy aliases. Unmatched labels are retained separately, not treated as new or closed programmes. Values retain their source precision; missing source evidence does not establish availability or current eligibility. Each year’s programme-specific eligibility, seat rules and merit criteria must be verified separately.</p>
                <div className="mt-3 flex flex-wrap gap-3">
                    <a className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline" href={CUET_2025_BULLETIN+'#page=7'} target="_blank" rel="noopener noreferrer">2025 NTA bulletin ↗</a>
                    <a className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline" href={CUET_2026_BULLETIN+'#page=7'} target="_blank" rel="noopener noreferrer">2026 NTA bulletin ↗</a>
                    <a className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline" href={DU_ECONOMICS_PRIOR_SOURCE} target="_blank" rel="noopener noreferrer">2025 DU score PDF ↗</a>
                    <a className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline" href={DU_ECONOMICS_CURRENT_SOURCE} target="_blank" rel="noopener noreferrer">2026 DU score PDF ↗</a>
                </div>
            </section>
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="du-economics-scores">
                <h2 id="du-economics-scores" className="text-lg font-extrabold text-ink">Exact programme and UR allocation scores</h2>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Published DU Economics UR scores by college">
                    {rows.map(row=><li key={row.college} className="min-w-0 rounded-xl border border-line bg-white p-4">
                        <h3 className="break-words text-sm font-extrabold text-ink">{row.college}</h3>
                        <dl className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {([[2025,row.prior,DU_ECONOMICS_PRIOR_SOURCE],[2026,row.current,DU_ECONOMICS_CURRENT_SOURCE]] as const).map(([year,observation,url])=>(
                                <div key={year} className="min-w-0 rounded-lg bg-muted p-2">
                                    <dt className="text-xs font-bold text-ink-soft">{year}–{year===2025?'26':'27'}</dt>
                                    <dd className="mt-1 break-words text-sm font-extrabold text-ink">{observation?(observation.score??'Not listed'):'No exact source label'}</dd>
                                    {observation&&<dd><a className="mt-1 inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline" href={url+'#page='+observation.sourcePage} target="_blank" rel="noopener noreferrer">Row {observation.serial} · p. {observation.sourcePage} ↗</a></dd>}
                                </div>
                            ))}
                        </dl>
                    </li>)}
                </ul>
            </section>
            <Link href="/du-cuet-historical-scores" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Back to current-cycle programme score explorer →</Link>
        </div>
    </>;
}

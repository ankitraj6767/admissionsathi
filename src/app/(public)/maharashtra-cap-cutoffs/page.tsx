import { ArrowUpRight, ShieldCheck } from 'lucide-react';
import { Breadcrumbs } from '@/components/shared/page-header';
import { buildMetadata } from '@/lib/seo/metadata';
import { MaharashtraCapCutoffExplorer } from '@/components/predictors/maharashtra-cap-cutoff-explorer';
import { MAHARASHTRA_CAP_PATH,MAHARASHTRA_CAP_PORTAL,MAHARASHTRA_CAP_PDF,MAHARASHTRA_CAP_BROCHURE,capData } from '@/lib/maharashtra-cap-cutoffs';

export const metadata=buildMetadata({
    title:'Maharashtra CAP 2026 Round I State Cutoffs | Official Historical Merit Reference',
    description:'Explore selected official Maharashtra CET Cell CAP 2026–27 Round I Stage I state-level cutoff merit numbers and percentiles at VJTI, ICT Mumbai and COEP. Not a predictor.',
    path:MAHARASHTRA_CAP_PATH,
});
export default function MaharashtraCapCutoffsPage(){
    return <>
        <section className="bg-linear-to-br from-navy-900 via-navy-800 to-navy-600 text-white">
            <div className="shell py-8 md:py-11">
                <Breadcrumbs tone="dark" items={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'Maharashtra CAP cutoffs'}]}/>
                <div className="mt-5 max-w-4xl">
                    <p className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold"><ShieldCheck className="h-4 w-4" aria-hidden="true"/> Official State CET Cell · Historical data</p>
                    <h1 className="mt-3 text-[clamp(1.9rem,4vw,3rem)] font-extrabold leading-tight tracking-tight text-white">Explore published Maharashtra engineering CAP cutoffs.</h1>
                    <p className="mt-3 text-sm leading-relaxed text-navy-50 sm:text-base">Selected Stage I state-level values from CAP Round I for academic year 2026–27. Read the state merit number and source-reported percentile together, without comparing unlike quotas or deriving admission odds.</p>
                    <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm font-bold"><span>{new Set(capData.rows.map(r=>r.instituteCode)).size} institutes</span><span>{capData.institutionProgrammeMappings.length} programme–institute choices</span><span>{capData.rows.length} source cutoff cells</span></div>
                    <a href={MAHARASHTRA_CAP_PORTAL} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/35 bg-white/10 px-4 text-sm font-bold text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Open official CAP portal <ArrowUpRight className="h-4 w-4" aria-hidden="true"/></a>
                </div>
            </div>
        </section>
        <div className="shell space-y-5 py-6 md:py-8">
            <section className="rounded-panel border border-line bg-navy-50 p-4 md:p-5">
                <h2 className="text-base font-extrabold text-navy-800">Precisely scoped historical reference</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink">This is a selected extract of the 1,580-page official Maharashtra and Minority seats publication. Only the State Level section and Stage I of Round I are included, with six exact choice codes at three institutions. All India, minority, Home/Other University, later stages and unlisted codes are excluded. The source table does not supply individual candidate category or gender; we preserve seat-category labels only. Source reviewed {capData.reviewedOn} (India).</p>
            </section>
            <MaharashtraCapCutoffExplorer rows={capData.rows}/>
            <section className="rounded-panel border border-line bg-card p-4 shadow-card md:p-5">
                <h2 className="text-base font-extrabold text-ink">Read the issuer’s legend and full rulebook</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">The cutoff PDF defines the number as Maharashtra State General Merit No.; parentheses contain Merit Percentile. The source choice code is reproduced exactly, not an application code recommendation for special seats. Check the current rulebook for category eligibility and the actual choice code. Historical values do not guarantee a seat, indicate vacancies, establish eligibility or predict future cutoffs.</p>
                <div className="mt-3 flex flex-wrap gap-5">
                    <a href={MAHARASHTRA_CAP_PDF} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline underline-offset-4">Official CAP I Maharashtra cutoff PDF</a>
                    <a href={MAHARASHTRA_CAP_BROCHURE} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline underline-offset-4">Official 2026–27 information brochure</a>
                </div>
            </section>
        </div>
    </>;
}

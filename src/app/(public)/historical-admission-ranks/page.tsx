import { ShieldCheck } from 'lucide-react';
import { Breadcrumbs } from '@/components/shared/page-header';
import { HistoricalRankGuideHub } from '@/components/predictors/historical-rank-guide-hub';
import { buildMetadata } from '@/lib/seo/metadata';
import { IntentLink as Link } from '@/components/ui/intent-link';

export const metadata=buildMetadata({title:'Historical Admission Ranks | Official Counselling Source Guides',description:'Find selected official historical rank, merit and mark cutoff source guides by exam and state. Match exact category, cycle and round before comparing; not an admission predictor.',path:'/historical-admission-ranks'});
export default function HistoricalAdmissionRanksPage(){
    return <>
        <section className="bg-linear-to-br from-navy-900 via-navy-800 to-navy-600 text-white">
            <div className="shell py-8 md:py-12">
                <Breadcrumbs tone="dark" items={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'Historical admission ranks'}]}/>
                <div className="mt-5 max-w-4xl">
                    <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold"><ShieldCheck className="h-4 w-4" aria-hidden="true"/>Official historical source guides</span>
                    <h1 className="mt-3 text-[clamp(1.9rem,4vw,3rem)] font-extrabold leading-tight text-white">Find the right cutoff evidence for your admission route.</h1>
                    <p className="mt-3 max-w-3xl text-sm leading-relaxed text-navy-50 sm:text-base">Explore reviewed issuer records by exam and region. A closing rank, state merit number and reported mark are different measures; compare only the matching source scope.</p>
                </div>
            </div>
        </section>
        <div className="shell space-y-5 py-6 md:py-9">
            <section className="grid gap-3 rounded-panel border border-line bg-navy-50 p-4 md:grid-cols-3">
                {[['Identify the route','Check the counselling authority, programme, quota and applicant category.'],['Match the measure','Use the exact rank list, year, round and metric. Do not convert marks to ranks.'],['Check today’s notice','Historical data does not confirm current eligibility, vacancy, admission chances or fees.']].map(([title,body])=><div key={title} className="rounded-xl border border-line bg-card p-3"><h2 className="font-extrabold text-navy-800">{title}</h2><p className="mt-1 text-sm text-ink-soft">{body}</p></div>)}
            </section>
            <HistoricalRankGuideHub/>
            <section className="rounded-panel border border-line bg-card p-4">
                <h2 className="font-extrabold text-navy-900">Plan next steps using the current issuer</h2>
                <div className="mt-2 flex flex-wrap gap-3 text-sm font-bold text-navy-700">
                    <Link href="/counselling-authorities" className="inline-flex min-h-11 items-center underline">Official counselling authorities</Link>
                    <Link href="/admission-calendar" className="inline-flex min-h-11 items-center underline">Official date calendar</Link>
                    <Link href="/admission-planner" className="inline-flex min-h-11 items-center underline">Admission planner</Link>
                </div>
            </section>
        </div>
    </>;
}

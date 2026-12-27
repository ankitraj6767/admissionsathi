import type {Metadata} from 'next';
import { PageHeader } from '@/components/shared/page-header';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { MccNeetUgSecondSpecialStrayView } from '@/components/predictors/mcc-neetug-second-special-stray-view';
import { MCC_SECOND_STRAY_EVIDENCE as evidence, MCC_SECOND_STRAY_URL, MCC_SECOND_STRAY_INDEX } from '@/lib/mcc-neetug-second-special-stray';
import {buildMetadata} from '@/lib/seo/metadata';

export const metadata:Metadata=buildMetadata({title:'NEET UG MCC 2026 second special stray MBBS historical ranks',description:'Official final MCC second special stray vacancy round MBBS rank groups; historical observed records only, not current vacancies or admission chances.',path:'/neet-ug-mcc-second-special-stray-ranks'});
export default function NeetUgMccSecondSpecialStrayRanksPage(){
    return <>
        <PageHeader eyebrow="Official MCC later-round source" title="NEET UG second special stray MBBS historical ranks" description="2026 final result · MBBS-only second special stray vacancy round · exact observed allotment groups" breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'MCC second special stray evidence'}]}/>
        <div className="shell min-w-0 space-y-5 py-6">
            <section aria-label="Source coverage" className="rounded-2xl border border-line bg-card p-4 shadow-card sm:p-6">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[[evidence.sourceRecordCount,'Observed allotment records'],[evidence.rows.length,'Exact rank groups'],[new Set(evidence.rows.map(row=>row.institution)).size,'Source institution labels'],[evidence.sourcePages,'Source pages']].map(([count,label])=><div key={label} className="min-w-0 rounded-xl bg-muted p-3"><p className="text-xl font-extrabold text-ink">{count}</p><p className="mt-1 text-xs font-semibold text-ink-soft">{label}</p></div>)}
                </div>
                <p className="mt-4 text-sm leading-relaxed text-ink-soft">Every one of the 275 consecutive source records was reconciled against a second independent PDF text extraction. All remarks read Allotted. Only the first and last reported rank, count and source pages of exact institute, quota, MBBS and allotted category groups are displayed. Roll numbers, candidate categories and individual candidate records are not displayed.</p>
                <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm leading-relaxed text-amber-900"><strong>Highly restricted later-round evidence:</strong> 270 observed records were Self-Financed Merit Seat, and only five were All India quota. The source does not establish that all colleges or quota/category combinations participated, that vacancies remain, or that a rank establishes entitlement to a seat. It must not be combined with Round 1 or another round.</p>
                <div className="mt-3 flex flex-wrap items-center gap-x-4">
                    <a href={MCC_SECOND_STRAY_INDEX} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Official final result notice ↗</a>
                    <a href={MCC_SECOND_STRAY_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Full 16-page source PDF ↗</a>
                </div>
                <p className="text-xs text-ink-soft">Source indexed December 2026 · independently reviewed {evidence.reviewedOn} IST.</p>
            </section>
            <MccNeetUgSecondSpecialStrayView rows={evidence.rows} sourceUrl={MCC_SECOND_STRAY_URL}/>
            <aside className="rounded-2xl border border-line bg-card p-4 sm:p-6">
                <h2 className="font-extrabold text-ink">Other counselling evidence, kept separate</h2>
                <p className="mt-2 text-sm text-ink-soft">Use the exact year, round, rank list and eligibility rules appropriate to each source. The same rank in another round or category is not an admission recommendation.</p>
                <div className="mt-3 flex flex-wrap gap-x-4">
                    <Link href="/neet-ug-mcc-historical-ranks" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">MCC 2026 final Round 1 →</Link>
                    <Link href="/neet-historical-ranks" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">MCC UG official result guide →</Link>
                    <Link href="/rank-evidence" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">All official rank evidence →</Link>
                </div>
            </aside>
        </div>
    </>;
}

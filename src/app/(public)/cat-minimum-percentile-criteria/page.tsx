import type {Metadata} from 'next';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {CatMinimumCriteriaChecker} from '@/components/predictors/cat-minimum-criteria-checker';
import {CAT_POLICIES,CAT_CRITERIA_COUNTS,CAT_CRITERIA_REVIEWED} from '@/lib/cat-minimum-criteria';
import {buildMetadata} from '@/lib/seo/metadata';

export const metadata:Metadata=buildMetadata({
    title:'CAT 2026 Official Minimum Percentile Criteria | IIM 2027–29',
    description:'Check exact IIM 2027–29 published minimum overall and, where specified, sectional CAT 2026 percentiles by programme and policy category. Numerical criteria only, never a shortlist or admission guarantee.',
    path:'/cat-minimum-percentile-criteria',
});
export default function CatMinimumPercentileCriteriaPage(){
    return <>
        <PageHeader eyebrow="Official management admission criteria" title="CAT minimum percentile criteria"
            description="CAT 2026 · IIM 2027–29 admission cycle · Compare exact published overall and sectional minimums where specified"
            breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'CAT minimum criteria'}]}/>
        <div className="shell space-y-5 py-6">
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-label="Policy evidence scope">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {[[CAT_CRITERIA_COUNTS.institutions,'IIMs with reviewed criteria'],[CAT_CRITERIA_COUNTS.policies,'Programme-specific policies'],[CAT_CRITERIA_COUNTS.rows,'Exact printed minimum rows']].map(([n,label])=><div key={label} className="rounded-xl bg-muted p-3"><p className="text-xl font-extrabold text-ink">{n}</p><p className="mt-1 text-xs font-semibold text-ink-soft">{label}</p></div>)}
                </div>
                <p className="mt-4 text-sm leading-relaxed text-ink-soft">These selected 2027–29 IIM admission policies explicitly specify numerical CAT 2026 percentile minimums. Each IIM also applies its own application, eligibility, academic profile, composite score, interview and selection rules. Actual shortlist thresholds can be higher than a published numerical minimum. No official raw-marks-to-rank model or guaranteed IIM call is claimed.</p>
                <p className="mt-2 text-xs text-ink-soft">Source policies reviewed {CAT_CRITERIA_REVIEWED} IST. Current cycle only; not an inferred CAT 2027 or future shortlist rule.</p>
            </section>
            <CatMinimumCriteriaChecker policies={CAT_POLICIES}/>
            <div className="flex flex-wrap gap-3">
                <Link href="/mba-admission-policies" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">Explore official MBA policy directory →</Link>
                <Link href="/rank-evidence" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Back to rank and score evidence →</Link>
            </div>
        </div>
    </>;
}

import { SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import {rankedPlacementGapReviewedOn,type RankedPlacementGapEvidence} from '@/lib/ranked-placement-gap-evidence';

const count=new Intl.NumberFormat('en-IN');
const currency=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0});
export function RankedPlacementGapEvidencePanel({evidence}:{evidence:RankedPlacementGapEvidence}){
    return <SectionCard title="Historical placement outcomes by programme group" icon="TrendingUp"
        description={`Institution-submitted NIRF ${evidence.submissionEdition} · ${evidence.sourceCategory} scope · selected historical rows`}>
        <div className="mb-4 flex flex-wrap gap-2"><Badge tone="neutral">Institution-reported disclosure</Badge><Badge tone="neutral">Not a current season forecast</Badge></div>
        <div className="grid gap-3 sm:grid-cols-2">{evidence.cohorts.map(row=><article key={row.programmeGroup} className="min-w-0 rounded-2xl border border-line bg-muted/30 p-4">
            <header className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-ink">{row.programmeGroup}</h3>
                <span className="text-xs font-semibold text-ink-soft">Graduation AY {row.graduationAcademicYear}</span>
            </header>
            <dl className="mt-4 grid grid-cols-2 gap-3">
                <div className="col-span-2 rounded-xl border border-line bg-white p-3">
                    <dt className="text-xs font-semibold text-ink-soft">{row.medianStatus==='reported-annual'?'Annual median salary of placed graduates':'Median salary of placed graduates (as reported)'}</dt>
                    <dd className="mt-1 break-words text-base font-extrabold text-ink">{row.medianSourceAmountInr===null?'Withheld: source discrepancy':currency.format(row.medianSourceAmountInr)+(row.medianStatus==='reported-annual'?' / year':'')}</dd>
                    <p className="mt-1 text-xs text-ink-soft">{row.medianStatus==='reported-period-not-stated'?'Source does not specify the pay period. Do not compare as annual salary.':row.medianStatus==='withheld-source-discrepancy'?'Numeric and amount-in-words entries are not consistent.':'Median, not average or highest package.'}</p>
                </div>
                {[
                    ['Graduated in minimum time',row.graduatingInMinimumTime],
                    ['Placed',row.placed],
                    ['Selected for higher studies',row.selectedForHigherStudies],
                ].map(([label,value])=><div key={label} className="min-w-0 rounded-xl border border-line bg-white p-3"><dt className="text-xs text-ink-soft">{label}</dt><dd className="mt-1 font-bold tabular-nums text-ink">{count.format(Number(value))}</dd></div>)}
            </dl>
        </article>)}</div>
        <div className="mt-4 rounded-xl border border-line bg-muted/30 p-4 text-xs leading-relaxed text-ink-soft">
            <p>These figures cover the stated NIRF programme-duration groups and graduating academic year, not individual branches, current vacancies or an entire college-wide placement rate. The source is self-reported by the institution, not a placement guarantee. Zero or unreported outcomes are not estimated.</p>
            <p className="mt-2">Reviewed {rankedPlacementGapReviewedOn} · NIRF submission ID {evidence.sourceId} · {evidence.sourceCategory}</p>
            <a className="mt-2 inline-block break-words font-semibold text-navy-700 underline underline-offset-2" href={evidence.sourceUrl} target="_blank" rel="noopener noreferrer">Open official placement and higher studies disclosure (PDF)</a>
        </div>
    </SectionCard>;
}

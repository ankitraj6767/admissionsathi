import { SectionCard } from '@/components/shared/content-blocks';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { MH_MBA_PATH } from '@/lib/maharashtra-mba-cap-scope';

type Course={slug?:unknown;name?:unknown;categoryName?:unknown;level?:unknown;durationMonths?:unknown;status?:unknown;isDeleted?:unknown};
const brochure='https://cetcell.mahacet.org/wp-content/uploads/2023/12/MAH-MBA-MMS-CET-2026-Information-Brochure.pdf#page=1';
const linkClass='inline-flex min-h-11 max-w-full items-center rounded-xl border border-line px-3 py-2 text-sm font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600';

/** Research links for one reviewed canonical award; not a college relation or eligibility match. */
export function MbaHistoricalCapDiscovery({course}:{course:Course}){
    if(course.slug!=='mba'||course.name!=='Master of Business Administration (MBA)'||
        course.categoryName!=='Management'||course.level!=='Postgraduate'||course.durationMonths!==24||
        course.status!=='published'||course.isDeleted!==false)return null;
    return <SectionCard title="Explore official MBA admission evidence" icon="BookOpenCheck">
        <div className="space-y-3">
            <p className="text-sm leading-relaxed text-ink-soft">The Maharashtra 2026–27 MBA/MMS CAP report covers full-time postgraduate admissions. Its reviewed Round II, Stage I extract contains 498 printed rank/score pairs across 319 exact choice scopes literally labelled M. B. A. The broader source guide also includes separate MMS and specialization labels; they are not interchangeable with this course.</p>
            <p className="text-sm leading-relaxed text-ink-soft">This is historical issuer evidence, not a verified live college-course relationship, eligibility or admission prediction. State General Merit No. and Merit Score are distinct from CAT, CMAT or All India ranks. No personal rank, score or seat pool is chosen by this course page.</p>
            <div className="flex flex-wrap gap-2">
                <Link href={MH_MBA_PATH} className={linkClass}>Explore Maharashtra MBA/MMS historical cutoffs →</Link>
                <Link href="/mba-admission-policies" className={linkClass}>Official MBA institution admission policies →</Link>
                <Link href="/cat-minimum-percentile-criteria" className={linkClass}>Separate CAT IIM minimum criteria →</Link>
            </div>
            <a href={brochure} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center break-words text-xs font-semibold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700">Official MAH MBA/MMS CET 2026 brochure · page 1 ↗<span className="sr-only"> (opens in a new tab)</span></a>
        </div>
    </SectionCard>;
}

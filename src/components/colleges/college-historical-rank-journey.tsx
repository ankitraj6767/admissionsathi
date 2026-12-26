import {IntentLink as Link} from '@/components/ui/intent-link';
import {SectionCard} from '@/components/shared/content-blocks';
import type {getCollegeHistoricalRankGuide} from '@/lib/college-historical-rank-guides';

type Guide=ReturnType<typeof getCollegeHistoricalRankGuide>;
const action='inline-flex min-h-11 max-w-full items-center rounded-xl border border-line px-3 py-2 text-sm font-semibold text-navy-700 underline underline-offset-2 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600';
export function CollegeHistoricalRankJourney({guide}:{guide:Guide}){
    return <SectionCard title="Historical admission rank sources" icon="Gauge" description="Explore published historical counselling evidence, not a forecast of admission.">
        {guide?<div className="rounded-xl border border-line bg-navy-50 p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-navy-700">Matched source coverage · {guide.year} · Round {guide.round}</p>
            <h3 className="mt-1 break-words font-extrabold text-navy-900">{guide.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink">Selected programmes at this exact institution appear in the reviewed JoSAA source. In the explorer, {guide.sourceScope==='GFTI'?'select Government Funded Technical Institutions (GFTI), then ':''}choose the matching institute label <strong className="break-words">{guide.filterLabel}</strong> and your applicable programme, quota, seat type and gender pool.</p>
            <p className="mt-2 text-xs leading-relaxed text-ink-soft">The explorer contains selected historical records only. A matching rank is not proof of current eligibility, seat availability or admission.</p>
            <div className="mt-3 flex min-w-0 flex-wrap gap-2">
                <Link href={guide.href} className={action}>Open {guide.title}</Link>
                <a href={guide.sourceUrl} target="_blank" rel="noopener noreferrer" className={action}>Official JoSAA archive (opens in a new tab)</a>
            </div>
        </div>:<p className="text-sm leading-relaxed text-ink-soft">No exact institution match is available in our selected JoSAA guide coverage. Other official historical rank or marks tables may include this institution; confirm the counselling authority and programme before comparing records.</p>}
        <div className="mt-3 flex min-w-0 flex-wrap gap-2">
            <Link href="/historical-admission-ranks" className={action}>Browse historical source guides</Link>
            <Link href="/counselling-authorities" className={action}>Find the official counselling authority</Link>
        </div>
    </SectionCard>;
}

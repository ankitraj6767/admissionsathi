import {IntentLink as Link} from '@/components/ui/intent-link';
import {SectionCard} from '@/components/shared/content-blocks';
import type {getCollegeHistoricalRankGuide} from '@/lib/college-historical-rank-guides';
import type {CollegeMccRankGuide} from '@/lib/college-mcc-historical-rank-guides';
import type {CollegeMccPgRankGuide} from '@/lib/college-mcc-pg-historical-rank-guides';

type Guide=ReturnType<typeof getCollegeHistoricalRankGuide>;
const action='inline-flex min-h-11 max-w-full items-center rounded-xl border border-line px-3 py-2 text-sm font-semibold text-navy-700 underline underline-offset-2 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600';
export function CollegeHistoricalRankJourney({guide,mccGuide=null,mccPgGuide=null}:{guide:Guide;mccGuide?:CollegeMccRankGuide|null;mccPgGuide?:CollegeMccPgRankGuide|null}){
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
        </div>:null}
        {mccGuide?<div className="rounded-xl border border-line bg-navy-50 p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-navy-700">Matched MCC source coverage · {mccGuide.year} · Round {mccGuide.round}</p>
            <h3 className="mt-1 break-words font-extrabold text-navy-900">{mccGuide.title} · {mccGuide.programme}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink">Reviewed MCC institution code {mccGuide.issuerInstituteCode} in the official seat matrix. The source’s exact result label is <strong className="break-words [overflow-wrap:anywhere]">{mccGuide.institutionLabel}</strong>. These links open historical records for the literal institution label, programme and allotted quota, with no category or rank preselected.</p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">{mccGuide.scopes.map(scope=><li key={scope.quota} className="min-w-0 rounded-xl border border-line bg-white p-3">
                <p className="font-bold text-ink">{scope.quota}</p>
                <p className="mt-1 text-xs text-ink-soft">{scope.groups} matching historical aggregate groups</p>
                <Link href={scope.href} className={action+' mt-2'}>Open {mccGuide.programme} · {scope.quota} evidence</Link>
                <a href={scope.matrixSource} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-11 items-center text-xs font-semibold text-navy-700 underline">Official matrix identity source ↗<span className="sr-only"> {scope.quota}</span></a>
            </li>)}</ul>
            <p className="mt-2 text-xs leading-relaxed text-ink-soft">Historical result groups are not current vacancies, personal eligibility or admission chances. Confirm the compatible overall rank list and applicable allotted seat category independently; no constituent institution or other round is substituted.</p>
            <a href={mccGuide.sourceUrl} target="_blank" rel="noopener noreferrer" className={action+' mt-3'}>Official MCC final Round 1 result notice ↗</a>
        </div>:null}
        {mccPgGuide?<div className="rounded-xl border border-line bg-navy-50 p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-navy-700">Matched MCC PG source coverage · {mccPgGuide.year}</p>
            <h3 className="mt-1 break-words font-extrabold text-navy-900">NEET PG historical ranks · {mccPgGuide.programme}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink">Reviewed MCC institution code {mccPgGuide.issuerInstituteCode} and {mccPgGuide.quota} programme scope in the official seat matrix. Round 1 and Round 2 are distinct historical result cohorts; the latter includes only fresh and upgraded allotments, not retained seats.</p>
            <a href={mccPgGuide.matrixSource} target="_blank" rel="noopener noreferrer" className={action+' mt-2'}>Official PG seat matrix identity source ↗</a>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">{mccPgGuide.rounds.map(round=><li key={round.round} className="min-w-0 rounded-xl border border-line bg-white p-3">
                <p className="font-bold text-ink">Final Round {round.round}</p>
                <p className="mt-1 break-words text-xs text-ink-soft [overflow-wrap:anywhere]">{round.institutionLabel}</p>
                <p className="mt-1 text-xs text-ink-soft">{round.groups} matching historical aggregate groups</p>
                <Link href={round.href} className={action+' mt-2'}>Open PG Round {round.round} · {mccPgGuide.quota} evidence</Link>
                <a href={round.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-11 items-center text-xs font-semibold text-navy-700 underline">Official final Round {round.round} result notice ↗</a>
            </li>)}</ul>
            <p className="mt-2 text-xs leading-relaxed text-ink-soft">No category or rank is preselected. These observed results do not establish current vacancies, eligibility, enrolment, admission chances or future cutoffs. Confirm the applicable allotted category and overall rank list independently.</p>
        </div>:null}
        {!guide&&!mccGuide&&!mccPgGuide?<p className="text-sm leading-relaxed text-ink-soft">No exact institution match is available in our selected JoSAA or MCC guide coverage. Other official historical rank or marks tables may include this institution; confirm the counselling authority and programme before comparing records.</p>:null}
        <div className="mt-3 flex min-w-0 flex-wrap gap-2">
            <Link href="/historical-admission-ranks" className={action}>Browse historical source guides</Link>
            <Link href="/counselling-authorities" className={action}>Find the official counselling authority</Link>
        </div>
    </SectionCard>;
}

import type {Metadata} from 'next';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {BiharUgmacRankRows} from '@/components/predictors/bihar-ugmac-rank-rows';
import {biharUgmacData} from '@/lib/bihar-ugmac-ranks';
import {BIHAR_UGMAC_PATH,BIHAR_UGMAC_SOURCE,BIHAR_UGMAC_PORTAL,BIHAR_UGMAC_COURSES,BIHAR_UGMAC_SEAT_TYPES,BIHAR_UGMAC_CATEGORIES,BIHAR_UGMAC_DEFAULT,parseBiharUgmacFilters,queryBiharUgmacRows} from '@/lib/bihar-ugmac-rank-filters';
export const metadata:Metadata=buildMetadata({title:'Bihar UGMAC 2026 first-round historical MBBS BDS NEET-AIR ranges',description:'Official BCECEB first-round opening and closing NEET All India Rank for MBBS and BDS, literal institution, seat type and category. Historical evidence, not admission probability.',path:BIHAR_UGMAC_PATH});
const fmt=(n:number)=>n.toLocaleString('en-IN');
const select='mt-1 min-h-11 w-full rounded-xl border border-line bg-card px-3 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500';
export default async function BiharUgmacHistoricalRanksPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const d=biharUgmacData,filters=parseBiharUgmacFilters(await searchParams),scope=filters??BIHAR_UGMAC_DEFAULT;
 const rows=filters?queryBiharUgmacRows(d.records,filters):null;
 return <>
  <PageHeader eyebrow="Official BCECEB counselling evidence · Bihar · 2026 First Round" title="Bihar UGMAC 2026 historical NEET-AIR ranges" description="Explore the official first-round opening and closing NEET All India Ranks for MBBS and BDS by original seat type and category." breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'Bihar UGMAC historical ranks'}]}/>
  <div className="shell min-w-0 space-y-5 py-6">
   <section aria-label="Official source coverage" className="rounded-2xl border border-line bg-card p-4 shadow-card sm:p-6">
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[[d.courseRows['M.B.B.S.'],'MBBS AIR records'],[d.courseRows['B.D.S.'],'BDS AIR records'],[d.institutionLabels,'Literal institute labels'],[d.sourcePages,'Reconciled source pages']].map(([n,label])=><div key={label} className="rounded-xl bg-muted p-3"><p className="text-xl font-extrabold text-ink">{fmt(Number(n))}</p><p className="mt-1 text-xs text-ink-soft">{label}</p></div>)}</div>
    <p className="mt-4 text-sm leading-relaxed text-ink-soft">The Bihar Combined Entrance Competitive Examination Board published this official UGMAC-2026 First Round opening and closing rank report. All {fmt(d.sourceRows)} rows and their printed cells were independently reconciled. The {fmt(d.includedRows)} MBBS/BDS records retain the exact institute, course, seat type (General or Female), category, NEET-AIR opening rank and NEET-AIR closing rank. The separate state UR rank and category rank columns are not used or converted. {fmt(d.excludedOtherCourseRows)} veterinary or fisheries source rows are outside this medical/dental comparison.</p>
    <p className="mt-3 rounded-xl border border-amber-100 bg-amber-50 p-3 text-sm leading-relaxed text-amber-900"><strong>Historical source only.</strong> These are published First Round aggregate opening and closing values, not later-round evidence, current vacancies, confirmed admission, personal eligibility or admission probability. No score-to-rank conversion. Category codes including DQ, RCG, NRI and minority categories are reproduced only as the publisher labels them; this does not establish who qualifies. Institute names remain literal source labels, not verified canonical college matches.</p>
    <div className="mt-3 flex flex-wrap gap-x-4"><a href={BIHAR_UGMAC_PORTAL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Official BCECEB notices ↗</a><a href={BIHAR_UGMAC_SOURCE} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Official five-page First Round AIR report ↗</a></div><p className="text-xs text-ink-soft">Reviewed {d.reviewedOn} (India) · publicly published aggregate only, no applicant records.</p>
   </section>
   <section aria-labelledby="bihar-ugmac-scope" className="rounded-2xl border border-line bg-card p-4 sm:p-6"><h2 id="bihar-ugmac-scope" className="text-lg font-extrabold text-ink">Choose one exact source scope</h2><p className="mt-1 text-sm text-ink-soft">Do not combine seat types, category codes, courses or other counselling authorities.</p>
    <form method="get" action={BIHAR_UGMAC_PATH} className="mt-4 grid gap-3 md:grid-cols-3">
     <label className="text-sm font-bold text-ink">Course<select name="course" className={select} defaultValue={scope.course}>{BIHAR_UGMAC_COURSES.map(x=><option key={x}>{x}</option>)}</select></label>
     <label className="text-sm font-bold text-ink">Published seat type<select name="seatType" className={select} defaultValue={scope.seatType}>{BIHAR_UGMAC_SEAT_TYPES.map(x=><option key={x}>{x}</option>)}</select></label>
     <label className="text-sm font-bold text-ink">Published category<select name="category" className={select} defaultValue={scope.category}>{BIHAR_UGMAC_CATEGORIES.map(x=><option key={x}>{x}</option>)}</select></label>
     <div className="flex flex-wrap gap-2 md:col-span-3"><button type="submit" className="min-h-11 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">Apply exact filters</button><Link href={BIHAR_UGMAC_PATH} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Reset filters</Link></div>
    </form>
   </section>
   <section aria-labelledby="bihar-ugmac-records" className="rounded-2xl border border-line bg-card p-4 sm:p-6"><h2 id="bihar-ugmac-records" className="text-lg font-extrabold text-ink">Published first-round historical AIR ranges</h2>
    {!rows?<p role="alert" className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">An unrecognised or repeated filter was supplied. Choose listed values for comparison.</p>:rows.length===0?<p role="status" className="mt-3 rounded-xl bg-muted p-3 text-sm text-ink-soft">No included published record in this exact scope. This does not establish vacancies or eligibility.</p>:<>
     <p role="status" className="my-3 text-sm text-ink-soft">{fmt(rows.length)} included records in this exact course, seat type and category, all shown.</p>
     <BiharUgmacRankRows key={JSON.stringify([scope.course,scope.seatType,scope.category])} rows={rows} filter={{course:scope.course,seatType:scope.seatType,category:scope.category}}/>
    </>}
   </section>
   <aside className="rounded-2xl border border-line bg-card p-4 sm:p-6"><h2 className="font-extrabold text-ink">Other historical counselling sources</h2><p className="mt-2 text-sm text-ink-soft">This Bihar first-round report is separate from MCC and other state historical counselling evidence.</p><div className="mt-3 flex flex-wrap gap-x-4"><Link href="/bihar-ugmac-round2-historical-ranks" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Separate Round 2 published NEET rank fields →</Link><Link href="/neet-historical-ranks" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">NEET historical sources →</Link><Link href="/rank-evidence" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">All official rank evidence →</Link></div></aside>
  </div>
 </>;
}

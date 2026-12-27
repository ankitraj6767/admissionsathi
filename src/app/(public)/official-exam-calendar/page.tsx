import type {Metadata} from 'next';
import Form from 'next/form';
import {ArrowUpRight, CalendarDays, Search} from 'lucide-react';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {PageHeader} from '@/components/shared/page-header';
import {buildMetadata} from '@/lib/seo/metadata';
import {OFFICIAL_EXAM_ROUTE,OFFICIAL_EXAM_SORTED_CATEGORIES,formatOfficialExamDate} from '@/lib/official-exam-catalogue';
import {officialExamDetailHref} from '@/lib/official-exam-detail';
import {OFFICIAL_EXAM_CALENDAR_ROUTE,OFFICIAL_EXAM_CALENDAR_COUNTS,OFFICIAL_EXAM_CALENDAR_YEARS,officialExamCalendarExamName,officialExamCalendarHref,parseOfficialExamCalendarFilters,searchOfficialExamCalendar,sourceCalendarDateLabel,type OfficialExamCalendarRow,type OfficialExamCalendarFilters} from '@/lib/official-exam-calendar';

type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
const description='Browse exact issuer-reviewed examination milestones across source editions, with tentative and historical labels, source notices and date-range filters. Separate from canonical admission-calendar records.';
export const dynamic='force-dynamic';
export async function generateMetadata({searchParams}:Props):Promise<Metadata>{
    const supplied=await searchParams;
    return buildMetadata({title:'Official exam source calendar | Admission Sathi',description,path:OFFICIAL_EXAM_CALENDAR_ROUTE,noIndex:Object.keys(supplied).length>0});
}
const control='mt-1 block min-h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700';
function CalendarCard({row,today,filters}:{row:OfficialExamCalendarRow;today:string;filters:OfficialExamCalendarFilters}){
    const detail=officialExamDetailHref(row.examSlug);
    return <li className="min-w-0 rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
        <p className="flex flex-wrap gap-2 text-xs font-semibold text-navy-700">
            <span className="rounded-full bg-navy-50 px-2 py-1">{row.edition} source edition{row.edition<Number(today.slice(0,4))?' (historical)':''}</span>
            <span className="rounded-full bg-muted px-2 py-1">{sourceCalendarDateLabel(row,today)}</span>
            <span className="rounded-full bg-muted px-2 py-1">{row.tentative?'Tentative issuer notice':'Issuer-listed notice'}</span>
        </p>
        <h3 className="mt-3 break-words text-base font-extrabold text-ink sm:text-lg">{row.event}</h3>
        <p className="mt-1 break-words text-sm font-semibold text-ink-soft">{row.examName} · {row.shortName}</p>
        <p className="mt-1 text-xs text-ink-soft">{row.issuer} · {row.level} · {row.category}</p>
        <p className="mt-3 flex items-start gap-2 text-sm font-bold text-navy-800">
            <CalendarDays className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true"/>
            <span><time dateTime={row.date}>{formatOfficialExamDate(row.date)}</time>{row.endDate&&<> to <time dateTime={row.endDate}>{formatOfficialExamDate(row.endDate)}</time></>}</span>
        </p>
        {row.note&&<p className="mt-2 text-xs leading-relaxed text-ink-soft">{row.note}</p>}
        {row.evidenceKind==='newer-edition'&&<p className="mt-2 text-xs font-semibold text-navy-700">Additional newer-edition notice; not a new exam family.</p>}
        {row.evidenceKind==='date-precision'&&<p className="mt-2 text-xs font-semibold text-navy-700">Issuer-confirmed time refinement of the same milestone.</p>}
        <p className="mt-2 text-xs text-ink-soft">Source reviewed <time dateTime={row.reviewedOn}>{row.reviewedOn}</time>.</p>
        <div className="mt-2 flex flex-wrap gap-x-4 text-sm">
            <a href={row.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 font-semibold text-navy-700 underline underline-offset-4">Official date notice <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true"/><span className="sr-only"> (opens in new tab)</span></a>
            {detail&&<Link href={detail} className="inline-flex min-h-11 items-center font-semibold text-navy-700 underline underline-offset-4">View source record <span className="sr-only">for {row.shortName}</span></Link>}
            {!filters.exam&&<Link href={officialExamCalendarHref({...filters,exam:row.examSlug,q:'',page:1})} className="inline-flex min-h-11 items-center font-semibold text-navy-700 underline underline-offset-4">Only this exam <span className="sr-only">({row.shortName})</span></Link>}
        </div>
    </li>;
}
export default async function OfficialExamCalendarPage({searchParams}:Props){
    const filters=parseOfficialExamCalendarFilters(await searchParams);
    const result=searchOfficialExamCalendar(filters);
    return <>
        <PageHeader variant="directory" eyebrow="Official source preview" title="Exam source calendar" description={description}
            breadcrumbs={[{label:'Home',href:'/'},{label:'Admission calendar',href:'/admission-calendar'},{label:'Official exam source calendar'}]}/>
        <div className="shell min-w-0 space-y-5 py-6 md:py-8">
            <section aria-label="Reviewed calendar source scope" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[[OFFICIAL_EXAM_CALENDAR_COUNTS.total,'Displayed source milestones'],[OFFICIAL_EXAM_CALENDAR_COUNTS.baseMilestones,'Base catalogue milestones'],[OFFICIAL_EXAM_CALENDAR_COUNTS.editionSupplementMilestones,'Later-edition milestone additions'],[OFFICIAL_EXAM_CALENDAR_COUNTS.examsWithDates,'Distinct exam families with dates']].map(([n,label])=><div key={label} className="min-w-0 rounded-2xl border border-line bg-white p-4 shadow-card">
                    <p className="text-2xl font-extrabold text-navy-800">{n}</p><p className="mt-1 text-xs font-semibold text-ink-soft">{label}</p>
                </div>)}
            </section>
            <aside className="rounded-2xl border border-line bg-white p-4 text-sm leading-relaxed text-ink-soft shadow-card">
                <strong className="text-ink">Exact source dates, not live admission status.</strong> This independent source register is separate from the canonical admission calendar and its exam or scholarship counts. A future date or an interval touching today is not proof that applications are open, that seats remain, or that an exam will occur as announced. Confirm amendments and eligibility on the official notice. Source editions can span two calendar years; historical and tentative dates remain distinct. Date-only values do not acquire artificial times. {OFFICIAL_EXAM_CALENDAR_COUNTS.refinedMilestones} existing milestone {OFFICIAL_EXAM_CALENDAR_COUNTS.refinedMilestones===1?'has':'have'} issuer-confirmed time precision, not an additional count.
                <div className="mt-2 flex flex-wrap gap-x-4"><Link href={OFFICIAL_EXAM_ROUTE} className="inline-flex min-h-11 items-center font-semibold text-navy-700 underline">Browse source exam identities →</Link><Link href="/admission-calendar" className="inline-flex min-h-11 items-center font-semibold text-navy-700 underline">Browse admission calendar →</Link></div>
            </aside>
            {/* Keep GET fallback and exact server parsing; a new URL filter scope
                remounts the native controls so Back/Clear cannot retain stale text. */}
            <Form key={officialExamCalendarHref(filters,filters.page)} action={OFFICIAL_EXAM_CALENDAR_ROUTE} prefetch={false} role="search" aria-label="Filter official exam source dates" className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
                {filters.exam&&<div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-muted p-3 text-sm">
                    <input type="hidden" name="exam" value={filters.exam}/>
                    <span className="font-bold text-ink">Exact exam: {officialExamCalendarExamName(filters.exam)}</span>
                    <Link href={officialExamCalendarHref({...filters,exam:'',page:1})} className="inline-flex min-h-11 items-center font-semibold text-navy-700 underline">Remove exam filter</Link>
                </div>}
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <label htmlFor="calendar-q" className="text-sm font-bold text-ink">Exam or issuer name<input id="calendar-q" name="q" defaultValue={filters.q} maxLength={80} className={control} placeholder="e.g. KCET, CMI, nursing"/></label>
                    <label htmlFor="calendar-edition" className="text-sm font-bold text-ink">Source edition<select id="calendar-edition" name="year" defaultValue={filters.year} className={control}><option value="">All editions</option>{OFFICIAL_EXAM_CALENDAR_YEARS.map(y=><option key={y} value={y}>{y}</option>)}</select></label>
                    <label htmlFor="calendar-category" className="text-sm font-bold text-ink">Subject<select id="calendar-category" name="category" defaultValue={filters.category} className={control}><option value="">All subjects</option>{OFFICIAL_EXAM_SORTED_CATEGORIES.map(v=><option key={v}>{v}</option>)}</select></label>
                    <label htmlFor="calendar-from" className="text-sm font-bold text-ink">From calendar day<input id="calendar-from" name="from" type="date" min="2000-01-01" max="2100-12-31" defaultValue={filters.from} className={control}/></label>
                    <label htmlFor="calendar-to" className="text-sm font-bold text-ink">To calendar day<input id="calendar-to" name="to" type="date" min="2000-01-01" max="2100-12-31" defaultValue={filters.to} className={control}/></label>
                    <label htmlFor="calendar-timing" className="text-sm font-bold text-ink">Date position (IST)<select id="calendar-timing" name="timing" defaultValue={filters.timing} className={control}><option value="">All dated notices</option><option value="today-or-later">Today or later</option><option value="past">Past dates</option></select></label>
                </div>
                <p className="mt-2 text-xs text-ink-soft">Date filters include milestones whose issuer date interval overlaps your selected date range. A range does not imply a current application window.</p>
                {result.rangeInvalid&&<p role="alert" className="mt-2 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">The from day must be on or before the to day.</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                    <button type="submit" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2"><Search className="h-4 w-4" aria-hidden="true"/>Apply filters</button>
                    <Link href={OFFICIAL_EXAM_CALENDAR_ROUTE} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Clear filters</Link>
                </div>
            </Form>
            <section aria-labelledby="calendar-source-results">
                <h2 id="calendar-source-results" className="text-xl font-extrabold text-ink">{result.total?result.start+'–'+result.end+' of '+result.total+' source milestones':'No matching source milestones'}</h2>
                <p className="mt-1 text-xs text-ink-soft">Dates compared against India calendar day <time dateTime={result.today}>{formatOfficialExamDate(result.today)}</time>. Today or later nearest first, then past newest first.</p>
                {result.rows.length?<ul className="mt-3 grid gap-4 lg:grid-cols-2">{result.rows.map(row=><CalendarCard key={row.id} row={row} today={result.today} filters={filters}/>)}</ul>:<p className="mt-3 rounded-xl bg-muted p-4 text-sm text-ink-soft">Try fewer filters or check the date range. An absent date is not proof that an examination or notice does not exist.</p>}
                {result.pageCount>1&&<nav aria-label="Source calendar pages" className="mt-4 flex flex-wrap items-center gap-3">
                    {result.page>1&&<Link href={officialExamCalendarHref(filters,result.page-1)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Previous</Link>}
                    <p className="text-sm text-ink-soft">Page {result.page} of {result.pageCount}</p>
                    {result.page<result.pageCount&&<Link href={officialExamCalendarHref(filters,result.page+1)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Next</Link>}
                </nav>}
            </section>
        </div>
    </>;
}

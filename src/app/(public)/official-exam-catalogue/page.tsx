import type {Metadata} from 'next';
import Form from 'next/form';
import { ArrowUpRight, CalendarDays, Search } from 'lucide-react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { buildMetadata } from '@/lib/seo/metadata';
import {officialExamDetailHref} from '@/lib/official-exam-detail';
import {getOfficialExamEditionNotice,officialExamDisplayEvents} from '@/lib/official-exam-edition-notices';
import {
    EXAM_LEVELS, OFFICIAL_EXAM_COUNTS, OFFICIAL_EXAM_ROUTE, OFFICIAL_EXAM_SORTED_CATEGORIES, OFFICIAL_EXAM_YEARS,
    examEditionLabel, formatOfficialExamDate,
    type OfficialExamRecord,
} from '@/lib/official-exam-catalogue';
import {OFFICIAL_EXAM_COURSE_OPTIONS,getOfficialExamCourseOption,officialExamCataloguePageHref,parseOfficialExamCatalogueFilters,searchOfficialExamCourseCatalogue} from '@/lib/official-exam-course-discovery';

type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
const description='Source-reviewed Indian admission exam and selection-test families, with exact issuer edition notices, dates and direct official links. Separate from canonical published exam profiles.';
export async function generateMetadata({searchParams}:Props):Promise<Metadata>{
    const supplied=await searchParams;
    return buildMetadata({title:'Official exam identity catalogue | Admission Sathi',description,path:OFFICIAL_EXAM_ROUTE,noIndex:Object.keys(supplied).length>0});
}
const control='mt-1 block min-h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700';
function SourceLink({href,children}:{href:string;children:React.ReactNode}){
    return <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 break-all font-semibold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2">
        {children}<ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true"/><span className="sr-only"> (opens in new tab)</span>
    </a>;
}
function ExamCard({row}:{row:OfficialExamRecord}){
    const dates=[...officialExamDisplayEvents(row)].sort((a,b)=>a.date.localeCompare(b.date));
    const notice=getOfficialExamEditionNotice(row.slug);
    const detailHref=officialExamDetailHref(row.slug);
    return <li className="min-w-0 rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
        <p className="flex flex-wrap gap-2 text-xs font-semibold text-navy-700">
            <span className="rounded-full bg-navy-50 px-2 py-1">{row.examYear} edition</span>
            <span className="rounded-full bg-muted px-2 py-1">{examEditionLabel(row)}</span>
            <span className="rounded-full bg-muted px-2 py-1">{row.level} · {row.category}</span>
        </p>
        <h3 className="mt-3 break-words text-base font-extrabold text-ink sm:text-lg">{row.name}</h3>
        <p className="mt-1 text-xs font-semibold text-ink-soft">{row.shortName} · {row.conductingBody}</p>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">{row.purpose}</p>
        {notice?.kind==='newer-edition'&&detailHref&&<p className="mt-2 rounded-xl bg-navy-50 p-3 text-sm font-semibold text-navy-800">Additional {notice.examYear} issuer edition available. <Link href={detailHref} className="inline-flex min-h-11 items-center underline">View newer edition notice</Link></p>}
        {row.mode.length>0&&<p className="mt-2 text-xs text-ink-soft">Issuer-reported mode: {row.mode.join(', ')}</p>}
        <div className="mt-2 flex flex-wrap gap-x-4 text-sm">
            {detailHref&&<Link href={detailHref} className="inline-flex min-h-11 items-center font-bold text-navy-700 underline underline-offset-4">View source record <span className="sr-only">for {row.shortName}</span></Link>}
            <SourceLink href={row.identitySource}>Read issuer evidence</SourceLink>
            {row.officialWebsite!==row.identitySource&&<SourceLink href={row.officialWebsite}>Issuer portal</SourceLink>}
        </div>
        <p className="text-xs text-ink-soft">Source reviewed <time dateTime={row.reviewedOn}>{row.reviewedOn}</time>.</p>
        {dates.length>0?<details className="mt-3 rounded-xl border border-line bg-muted p-3">
            <summary className="min-h-11 cursor-pointer py-2 text-sm font-bold text-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2">{dates.length} issuer calendar {dates.length===1?'milestone':'milestones'}</summary>
            <ul className="space-y-2">
                {dates.map(e=><li key={e.key} className="rounded-lg bg-white p-2">
                    <p className="text-xs font-bold text-ink">{e.event}</p>
                    <p className="mt-1 text-xs text-ink-soft"><time dateTime={e.date}>{formatOfficialExamDate(e.date)}</time>{e.endDate&&<> to <time dateTime={e.endDate}>{formatOfficialExamDate(e.endDate)}</time></>} · {e.tentative?'Tentative issuer notice':'Issuer-listed notice'}</p>
                    {e.note&&<p className="mt-1 text-xs text-ink-soft">{e.note}</p>}
                    <div className="text-xs"><SourceLink href={e.sourceUrl}>Official date notice</SourceLink></div>
                </li>)}
            </ul>
        </details>:<p className="mt-3 flex items-center gap-2 text-xs text-ink-soft"><CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true"/>No structured calendar dates in this reviewed record. Consult the official issuer.</p>}
        {(row.courseLinks.length>0||row.institutionReferences.length>0||row.additionalSources.length>0)&&<details className="mt-2 rounded-xl border border-line p-3">
            <summary className="min-h-11 cursor-pointer py-2 text-sm font-bold text-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2">Source associations and supporting references</summary>
            {row.courseLinks.length>0&&<div><p className="text-xs font-semibold text-ink">Course association candidates (not canonical database links)</p>
                <ul className="mt-1 space-y-1">{row.courseLinks.map(c=><li key={c.slug} className="text-xs text-ink-soft">{c.name} · {c.level} · <SourceLink href={c.sourceUrl}>Evidence</SourceLink></li>)}</ul>
            </div>}
            {row.institutionReferences.length>0&&<div className="mt-2"><p className="text-xs font-semibold text-ink">Institution references (programme context only)</p>
                <ul className="mt-1 space-y-1">{row.institutionReferences.map(i=><li key={i.name} className="text-xs text-ink-soft">{i.name} · {i.programmes} · <SourceLink href={i.sourceUrl}>Evidence</SourceLink></li>)}</ul>
            </div>}
            {row.additionalSources.length>0&&<ul className="mt-2 flex flex-wrap gap-x-3 text-xs">{row.additionalSources.map((u,i)=><li key={u}><SourceLink href={u}>Supporting source {i+1}</SourceLink></li>)}</ul>}
        </details>}
    </li>;
}
export default async function OfficialExamCataloguePage({searchParams}:Props){
    const filters=parseOfficialExamCatalogueFilters(await searchParams);
    const result=searchOfficialExamCourseCatalogue(filters);
    const courseContext=getOfficialExamCourseOption(filters.course);
    return <>
        <PageHeader variant="directory" eyebrow="Official source preview" title="Exam identity catalogue" description={description}
            breadcrumbs={[{label:'Home',href:'/'},{label:'Exams',href:'/exams'},{label:'Official source catalogue'}]}/>
        <div className="shell space-y-5 py-6 md:py-8">
            <section aria-label="Reviewed source scope" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[[OFFICIAL_EXAM_COUNTS.identities,'Distinct exam / selection-test families'],[OFFICIAL_EXAM_COUNTS.events,'Issuer calendar milestones'],[OFFICIAL_EXAM_COUNTS.courseCandidates,'Course association candidates'],[OFFICIAL_EXAM_COUNTS.institutionReferences,'Contextual institution references']].map(([n,label])=><div key={label} className="min-w-0 rounded-2xl border border-line bg-white p-4 shadow-card">
                    <p className="text-2xl font-extrabold text-navy-800">{n}</p><p className="mt-1 text-xs font-semibold text-ink-soft">{label}</p></div>)}
            </section>
            <aside className="rounded-2xl border border-line bg-white p-4 text-sm leading-relaxed text-ink-soft shadow-card">
                <strong className="text-ink">What this source preview means.</strong> This is an independent reviewed source register, not the live published exam count. Each identity is a distinct examination or named selection test; papers, sessions, stages and individual dates are not counted as new exams. Source edition and historical dates are not a guarantee of current application availability or eligibility. Confirm revisions and programme-specific requirements on the issuer portal.
                <div className="mt-2 flex flex-wrap gap-x-4"><Link href="/exams" className="inline-flex min-h-11 items-center font-semibold text-navy-700 underline">Browse canonical exam profiles →</Link><Link href="/official-exam-calendar" className="inline-flex min-h-11 items-center font-semibold text-navy-700 underline">Explore official source calendar →</Link></div>
            </aside>
            <Form key={officialExamCataloguePageHref(filters,filters.page)} action={OFFICIAL_EXAM_ROUTE} prefetch={false} role="search" aria-label="Search official exam identities" className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                    <label htmlFor="exam-q" className="text-sm font-bold text-ink">Exam or issuer name<input id="exam-q" name="q" defaultValue={filters.q} maxLength={80} className={control} placeholder="e.g. entrance, nursing, Panjab"/></label>
                    <label htmlFor="exam-level" className="text-sm font-bold text-ink">Level<select id="exam-level" name="level" defaultValue={filters.level} className={control}><option value="">All levels</option>{EXAM_LEVELS.map(v=><option key={v}>{v}</option>)}</select></label>
                    <label htmlFor="exam-category" className="text-sm font-bold text-ink">Subject<select id="exam-category" name="category" defaultValue={filters.category} className={control}><option value="">All subjects</option>{OFFICIAL_EXAM_SORTED_CATEGORIES.map(v=><option key={v}>{v}</option>)}</select></label>
                    <label htmlFor="exam-course" className="text-sm font-bold text-ink">Reviewed course context<select id="exam-course" name="course" defaultValue={filters.course} className={control}><option value="">All course contexts</option>{OFFICIAL_EXAM_COURSE_OPTIONS.map(c=><option key={c.slug} value={c.slug}>{c.name} · {c.level} ({c.count})</option>)}</select></label>
                    <label htmlFor="exam-year" className="text-sm font-bold text-ink">Source edition<select id="exam-year" name="year" defaultValue={filters.year} className={control}><option value="">All editions</option>{OFFICIAL_EXAM_YEARS.map(v=><option key={v} value={v}>{v}</option>)}</select></label>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                    <button type="submit" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2"><Search className="h-4 w-4" aria-hidden="true"/>Apply filters</button>
                    <Link href={OFFICIAL_EXAM_ROUTE} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Clear filters</Link>
                </div>
            </Form>
            {courseContext?<aside className="min-w-0 rounded-xl border border-line bg-navy-50 p-3 text-sm leading-relaxed text-navy-900"><strong className="break-words">Exact reviewed course context: {courseContext.name} · {courseContext.level}</strong><p className="mt-1">Selected issuer records refer to this course context. This does not establish which institution accepts an examination, individual eligibility or admission availability.</p></aside>:null}
            <section aria-labelledby="exam-source-results">
                <h2 id="exam-source-results" className="text-xl font-extrabold text-ink">{result.total?result.start+'–'+result.end+' of '+result.total+' source exam identities':'No matching source exam identities'}</h2>
                {result.rows.length?<ul className="mt-3 grid gap-4 lg:grid-cols-2">{result.rows.map(row=><ExamCard key={row.slug} row={row}/>)}</ul>:<p className="mt-3 rounded-xl bg-muted p-4 text-sm text-ink-soft">Try fewer filters or a different exam name. An absent record is not proof that an exam does not exist.</p>}
                {result.pageCount>1&&<nav aria-label="Exam catalogue pages" className="mt-4 flex flex-wrap items-center gap-3">
                    {result.page>1&&<Link href={officialExamCataloguePageHref(filters,result.page-1)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Previous</Link>}
                    <p className="text-sm text-ink-soft">Page {result.page} of {result.pageCount}</p>
                    {result.page<result.pageCount&&<Link href={officialExamCataloguePageHref(filters,result.page+1)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Next</Link>}
                </nav>}
            </section>
        </div>
    </>;
}

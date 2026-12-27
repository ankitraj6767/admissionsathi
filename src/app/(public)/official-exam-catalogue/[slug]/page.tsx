import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import {ArrowUpRight, CalendarDays, BookOpen, Building2} from 'lucide-react';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {PageHeader} from '@/components/shared/page-header';
import {buildMetadata} from '@/lib/seo/metadata';
import {examEditionLabel,formatOfficialExamDate,OFFICIAL_EXAM_ROUTE} from '@/lib/official-exam-catalogue';
import {officialExamCourseContextHref} from '@/lib/official-exam-course-discovery';
import {getOfficialExamDetail} from '@/lib/official-exam-detail';
import {getOfficialExamEditionNotice,officialExamDisplayEvents} from '@/lib/official-exam-edition-notices';

type Props={params:Promise<{slug:string}>};
// Exact source records are tiny server-rendered pages; no DB, no generated
// canonical exam aliases, and no on-demand ISR publication state.
export const dynamic='force-dynamic';
export async function generateMetadata({params}:Props):Promise<Metadata>{
    const row=getOfficialExamDetail((await params).slug);
    if(!row)return buildMetadata({title:'Official source record not found',description:'No matching reviewed examination identity.',path:OFFICIAL_EXAM_ROUTE,noIndex:true});
    return buildMetadata({title:row.shortName+' '+row.examYear+' | Official exam source',description:'Issuer-reviewed examination identity and dated evidence. Independent of canonical exam publication.',path:OFFICIAL_EXAM_ROUTE+'/'+row.slug,noIndex:true});
}
function Evidence({href,children}:{href:string;children:React.ReactNode}){
    return <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 max-w-full items-center gap-1 break-words font-semibold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2">
        {children}<ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true"/><span className="sr-only"> (opens in new tab)</span>
    </a>;
}
const section='min-w-0 rounded-2xl border border-line bg-white p-4 shadow-card sm:p-6';
export default async function OfficialExamDetailPage({params}:Props){
    const row=getOfficialExamDetail((await params).slug);
    if(!row)notFound();
    const dates=[...officialExamDisplayEvents(row)].sort((a,b)=>a.date.localeCompare(b.date));
    const notice=getOfficialExamEditionNotice(row.slug);
    const sources=[...new Set([row.identitySource,...row.additionalSources,...row.events.map(e=>e.sourceUrl)])];
    return <>
        <PageHeader variant="directory" eyebrow="Official source preview" title={row.name} description={row.shortName+' · '+row.examYear+' source edition'}
            breadcrumbs={[{label:'Home',href:'/'},{label:'Exams',href:'/exams'},{label:'Official source catalogue',href:OFFICIAL_EXAM_ROUTE},{label:row.shortName}]}/>
        <div className="shell min-w-0 space-y-5 py-6 md:py-8">
            <aside className="rounded-2xl border border-line bg-muted p-4 text-sm leading-relaxed text-ink-soft">
                <strong className="text-ink">Reviewed reference, not a canonical exam profile.</strong> This page shows the exact issuer-sourced edition. Confirm current requirements, eligibility, fees and revisions with the issuer. No admission availability or future examination schedule is inferred.
            </aside>
            <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <div className="min-w-0 space-y-5">
                    <section className={section} aria-labelledby="overview">
                        <h2 id="overview" className="text-xl font-extrabold text-ink">Examination overview</h2>
                        <p className="mt-3 text-sm leading-relaxed text-ink-soft">{row.purpose}</p>
                        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                            {[['Conducting body',row.conductingBody],['Edition',row.examYear+' · '+examEditionLabel(row)],['Level and subject',row.level+' · '+row.category],['Issuer-reported mode',row.mode.length?row.mode.join(', '):'Not reported in reviewed record']].map(([label,value])=><div key={label} className="min-w-0 rounded-xl bg-muted p-3"><dt className="text-xs font-semibold text-ink-soft">{label}</dt><dd className="mt-1 break-words text-sm font-bold text-ink">{value}</dd></div>)}
                        </dl>
                        {row.aliases.length>0&&<p className="mt-3 break-words text-sm text-ink-soft">Issuer identity aliases: {row.aliases.join(', ')}</p>}
                    </section>
                    {notice&&<section className={section} aria-labelledby="additional-edition">
                        <h2 id="additional-edition" className="text-xl font-extrabold text-ink">{notice.kind==='newer-edition'?'Newer '+notice.examYear+' issuer edition':notice.examYear+' issuer time confirmation'}</h2>
                        <p className="mt-2 text-xs font-semibold text-navy-700">Supplementary source review · <time dateTime={notice.reviewedOn}>{notice.reviewedOn}</time></p>
                        <p className="mt-3 text-sm leading-relaxed text-ink-soft">{notice.summary}</p>
                        {notice.kind==='newer-edition'&&<ol className="mt-3 space-y-2">{notice.events.map(e=><li key={e.key} className="rounded-xl bg-muted p-3">
                            <h3 className="text-sm font-bold text-ink">{e.event}</h3>
                            <p className="mt-1 text-sm text-ink-soft"><time dateTime={e.date}>{formatOfficialExamDate(e.date)}</time>{e.endDate&&<> to <time dateTime={e.endDate}>{formatOfficialExamDate(e.endDate)}</time></>} · {e.tentative?'Tentative issuer notice':'Issuer-listed notice'}</p>
                        </li>)}</ol>}
                        <p className="mt-2 text-xs text-ink-soft">Source-only supplement; the existing identity is not counted twice. No change to canonical database publication.</p>
                        <div className="text-sm"><Evidence href={notice.sourceUrl}>Read additional issuer notice</Evidence></div>
                    </section>}
                    <section className={section} aria-labelledby="timeline">
                        <h2 id="timeline" className="flex items-center gap-2 text-xl font-extrabold text-ink"><CalendarDays className="h-5 w-5 shrink-0" aria-hidden="true"/>Issuer timeline</h2>
                        {notice?.kind==='newer-edition'&&<p className="mt-2 text-sm text-ink-soft">Base catalogue source: {row.examYear} edition. The separate {notice.examYear} notice above is not counted as a new exam.</p>}
                        {dates.length?<ol className="mt-4 space-y-3">{dates.map(e=><li key={e.key} className="min-w-0 rounded-xl border border-line p-3">
                            <h3 className="break-words text-sm font-bold text-ink">{e.event}</h3>
                            <p className="mt-1 text-sm text-ink-soft"><time dateTime={e.date}>{formatOfficialExamDate(e.date)}</time>{e.endDate&&<> to <time dateTime={e.endDate}>{formatOfficialExamDate(e.endDate)}</time></>}</p>
                            <p className="mt-1 text-xs font-semibold text-navy-700">{e.tentative?'Tentative issuer notice':'Issuer-listed notice'}</p>
                            {e.note&&<p className="mt-2 text-xs text-ink-soft">{e.note}</p>}
                            <div className="text-sm"><Evidence href={e.sourceUrl}>Official date notice</Evidence></div>
                        </li>)}</ol>:<p className="mt-3 text-sm text-ink-soft">No structured calendar dates in this reviewed record. Consult the official issuer.</p>}
                    </section>
                    <section className={section} aria-labelledby="courses">
                        <h2 id="courses" className="flex items-center gap-2 text-xl font-extrabold text-ink"><BookOpen className="h-5 w-5 shrink-0" aria-hidden="true"/>Course association candidates</h2>
                        <p className="mt-2 text-sm text-ink-soft">Reviewed programme context only, not canonical database links, an exhaustive eligibility list or guaranteed admission.</p>
                        {row.courseLinks.length?<ul className="mt-3 space-y-2">{row.courseLinks.map(c=>{const contextHref=officialExamCourseContextHref(c);return <li key={c.slug} className="rounded-xl bg-muted p-3 text-sm"><p className="font-bold text-ink">{c.name}</p><p className="text-ink-soft">{c.level}</p><div className="flex flex-wrap gap-x-4"><Evidence href={c.sourceUrl}>Course evidence</Evidence>{contextHref?<Link href={contextHref} className="inline-flex min-h-11 items-center font-bold text-navy-700 underline underline-offset-4">Explore this source course context</Link>:null}</div></li>;})}</ul>:<p className="mt-3 text-sm text-ink-soft">No structured course association candidate has been reviewed.</p>}
                    </section>
                    <section className={section} aria-labelledby="institutions">
                        <h2 id="institutions" className="flex items-center gap-2 text-xl font-extrabold text-ink"><Building2 className="h-5 w-5 shrink-0" aria-hidden="true"/>Institution references</h2>
                        <p className="mt-2 text-sm text-ink-soft">Named issuer context only, not a list of all participating institutions.</p>
                        {row.institutionReferences.length?<ul className="mt-3 space-y-2">{row.institutionReferences.map(i=><li key={i.name} className="rounded-xl bg-muted p-3 text-sm"><p className="font-bold text-ink">{i.name}</p><p className="text-ink-soft">{i.programmes}</p><Evidence href={i.sourceUrl}>Institution evidence</Evidence></li>)}</ul>:<p className="mt-3 text-sm text-ink-soft">No structured institution reference has been reviewed.</p>}
                    </section>
                </div>
                <aside className={section} aria-labelledby="sources">
                    <h2 id="sources" className="text-xl font-extrabold text-ink">Official sources</h2>
                    <p className="mt-2 text-sm text-ink-soft">Reviewed <time dateTime={row.reviewedOn}>{row.reviewedOn}</time></p>
                    <p className="mt-2 text-sm"><Evidence href={row.officialWebsite}>Issuer portal</Evidence></p>
                    <ul className="space-y-1 text-sm">{sources.map((u,i)=><li key={u}><Evidence href={u}>{i===0?'Primary identity evidence':'Supporting issuer notice '+i}</Evidence></li>)}</ul>
                    <div className="mt-3 border-t border-line pt-3">{(dates.length>0||notice?.kind==='newer-edition')&&<Link href={'/official-exam-calendar?exam='+row.slug} className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">All dates for this exam</Link>}<div><Link href={OFFICIAL_EXAM_ROUTE} className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Browse all source identities</Link></div></div>
                </aside>
            </div>
        </div>
    </>;
}

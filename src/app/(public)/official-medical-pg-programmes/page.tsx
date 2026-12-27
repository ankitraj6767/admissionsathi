import { ArrowUpRight, Search } from 'lucide-react';
import Form from 'next/form';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { PageHeader } from '@/components/shared/page-header';
import { buildMetadata } from '@/lib/seo/metadata';
import { NMC_PG_ROUTE,NMC_PG_SOURCE,NBEMS_NEET_PG_SOURCE,MCC_PG_COUNSELLING_SOURCE,nmcPgSummary,nmcPgStates,nmcPgCourseTypes,
    parseNmcPgFilters,searchNmcPgMatrix,nmcPgPageHref } from '@/lib/nmc-pg-programme-matrix';

export async function generateMetadata({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    return buildMetadata({
    title:'Official medical postgraduate programme matrix 2026–27',
    description:'Search the National Medical Commission updated medical postgraduate programme and approved-seat matrix published on 6 November 2026. Historical regulatory evidence, not live vacancies.',
    path:NMC_PG_ROUTE,
    noIndex:Object.keys(await searchParams).length>0,
    });
}
const field='mt-1 block min-h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 text-sm';
const link='inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-navy-700 underline underline-offset-4';
export default async function OfficialMedicalPgPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const f=parseNmcPgFilters(await searchParams),r=searchNmcPgMatrix(f);
    const stats=[[nmcPgSummary.rowCount,'Institution-programme source rows'],[nmcPgSummary.institutionCodeCount,'Distinct reported code labels'],[nmcPgSummary.titleStringCount,'Distinct source programme titles'],[nmcPgSummary.reportedSeats,'Published approved seats (snapshot)']] as const;
    return <>
        <PageHeader variant="directory" eyebrow="Official medical programme evidence" title="Medical postgraduate programmes"
            description="Explore medical institution and programme references in the National Medical Commission’s updated 2026–27 matrix, dated 6 November 2026."
            breadcrumbs={[{label:'Home',href:'/'},{label:'Courses',href:'/courses'},{label:'Medical PG programmes',href:NMC_PG_ROUTE}]}
            actions={<a href={NMC_PG_SOURCE} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">
                Official NMC PDF <ArrowUpRight className="h-4 w-4" aria-hidden="true"/><span className="sr-only"> (opens in new tab)</span></a>}/>
        <div className="shell space-y-5 py-6 md:py-8">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {stats.map(([v,label])=><div key={label} className="rounded-2xl border border-line bg-white p-4 shadow-card"><p className="text-2xl font-extrabold text-navy-800">{v.toLocaleString('en-IN')}</p><p className="text-xs font-semibold text-ink-soft">{label}</p></div>)}
            </div>
            <aside className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
                <h2 className="font-extrabold text-ink">Approved intake at a stated date, not live counselling availability</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">The NMC published updated postgraduate broad speciality approved intake as at 6 November 2026 and explicitly allowed later revisions. This source contains broad specialities, diplomas and one explicitly labelled long duration course. Names, category labels and institution codes are retained as printed (including source spelling variants and two special stand-alone code labels). These are source-only institution-programme records, not 10,476 different course titles or automatically matched college profiles.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">Approved intake is not a vacancy, allotment, present authorization, application-open flag, admission guarantee or candidate eligibility decision. Fees, curriculum, duration, cutoffs, service bonds and quota eligibility must be checked separately. The matrix covers institutions in NMC’s scope, not all INI programmes.</p>
                <div className="flex flex-wrap gap-x-4"><a className={link} href={NMC_PG_SOURCE+'#page=1'} target="_blank" rel="noopener noreferrer">NMC circular and scope</a><a className={link} href={NBEMS_NEET_PG_SOURCE} target="_blank" rel="noopener noreferrer">NBEMS NEET-PG information</a><a className={link} href={MCC_PG_COUNSELLING_SOURCE} target="_blank" rel="noopener noreferrer">MCC PG counselling</a></div>
                <p className="text-xs text-ink-soft">Reviewed <time dateTime={nmcPgSummary.retrievedOn}>27 December 2026</time>.</p>
            </aside>
            <Form key={nmcPgPageHref(f,f.page)} action={NMC_PG_ROUTE} prefetch={false} role="search" aria-label="Search official NMC postgraduate matrix" className="space-y-3 rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
                {f.code&&<><input type="hidden" name="code" value={f.code}/><p className="text-sm font-semibold text-ink">Exact source code: {f.code}</p></>}
                <div className="grid min-w-0 gap-3 md:grid-cols-3">
                    <label className="min-w-0 text-xs font-bold text-ink">Institution, source code or course title<input type="search" name="q" maxLength={160} defaultValue={f.q} placeholder="e.g. MD, Lucknow, general medicine" className={field}/></label>
                    <label className="min-w-0 text-xs font-bold text-ink">State (reported)<select name="state" className={field} defaultValue={f.state}><option value="">All reported states</option>{nmcPgStates.map(s=><option key={s}>{s}</option>)}</select></label>
                    <label className="min-w-0 text-xs font-bold text-ink">Course type<select name="type" className={field} defaultValue={f.type}><option value="">All source types</option>{nmcPgCourseTypes.map(t=><option key={t}>{t}</option>)}</select></label>
                </div>
                <div className="flex flex-wrap items-center gap-3"><button type="submit" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white"><Search className="h-4 w-4" aria-hidden="true"/>Search source rows</button>
                    {(f.q||f.state||f.type||f.code)&&<Link href={NMC_PG_ROUTE} className={link}>Clear filters</Link>}</div>
            </Form>
            <section aria-labelledby="nmc-pg-results" className="space-y-4">
                <div><h2 id="nmc-pg-results" className="text-xl font-extrabold text-ink">Official source rows</h2><p role="status" className="mt-1 text-sm text-ink-soft">Showing {r.first.toLocaleString('en-IN')}–{r.last.toLocaleString('en-IN')} of {r.total.toLocaleString('en-IN')} matching rows.</p></div>
                {!r.rows.length?<p className="rounded-xl border border-dashed border-line bg-white p-5 text-sm text-ink-soft">No rows match these filters. Try a shorter term, or remove the selected state or type.</p>:
                <ul className="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {r.rows.map(row=><li key={row.serial} className="flex min-w-0 flex-col rounded-2xl border border-line bg-white p-4 shadow-card">
                        <p className="text-xs font-semibold text-ink-soft">{row.type} · {row.state}</p><h3 className="mt-2 break-words font-extrabold text-ink">{row.programme}</h3><p className="mt-2 break-words text-sm text-ink-soft">{row.institution}</p>
                        <dl className="my-3 space-y-1 text-sm"><div><dt className="text-xs text-ink-soft">Reported source code / category</dt><dd className="break-words font-semibold">{row.collegeCode} · {row.category}</dd></div><div><dt className="text-xs text-ink-soft">Approved seats, 6 Nov 2026</dt><dd className="font-extrabold tabular-nums text-navy-800">{row.seats}</dd></div></dl>
                        <a href={NMC_PG_SOURCE+'#page='+row.page} target="_blank" rel="noopener noreferrer" className={link+' mt-auto'}>PDF page {row.page} · row {row.serial}<span className="sr-only"> (opens in new tab)</span></a>
                    </li>)}
                </ul>}
                {r.pageCount>1&&<nav aria-label="Source result pages" className="flex flex-wrap items-center justify-center gap-3">
                    {r.page>1&&<Link className={link} href={nmcPgPageHref(f,r.page-1)}>Previous</Link>}<span className="text-sm text-ink-soft">Page {r.page} of {r.pageCount}</span>{r.page<r.pageCount&&<Link className={link} href={nmcPgPageHref(f,r.page+1)}>Next</Link>}
                </nav>}
            </section>
        </div>
    </>;
}

import {PageHeader} from '@/components/shared/page-header';
import {SafeLink} from '@/components/shared/safe-link';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {getJmiPgProgrammePage,jmiPgProgrammeInfo,jmiPgProgrammePageHref,JMI_PG_PROGRAMME_ROUTE} from '@/lib/jmi-pg-programme-catalogue';

export const metadata=buildMetadata({
    title:'Jamia Millia Islamia postgraduate programme source catalogue | Historical 2026–27',
    description:'Explore selected official Jamia Millia Islamia historical postgraduate programme codes, published semester durations and separate entrance routes.',
    path:JMI_PG_PROGRAMME_ROUTE,
});
const sourceClass='inline-flex min-h-11 max-w-full items-center break-words text-xs font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2';
export default async function JmiPgProgrammesPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const data=getJmiPgProgrammePage((await searchParams).page),info=jmiPgProgrammeInfo;
    return <>
        <PageHeader variant="directory" eyebrow="Official historical university programme evidence" title="Jamia Millia Islamia postgraduate programme catalogue"
            description="2026–27 historical university prospectus · 67 selected distinct institution programme codes."
            breadcrumbs={[{label:'Home',href:'/'},{label:'Courses',href:'/courses'},{label:'JMI PG programme catalogue',href:JMI_PG_PROGRAMME_ROUTE}]}/>
        <div className="shell space-y-5 py-6">
            <section aria-labelledby="scope" className="rounded-2xl border border-line bg-white p-4 sm:p-5">
                <h2 id="scope" className="font-extrabold text-ink">What this historical source covers</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">The original Jamia Millia Islamia 2026–27 university prospectus names these 67 postgraduate programme codes and lists duration in semesters or years. One code may cover programme specializations or alternate awards; those are grouped rather than counted again. In the reviewed selection, 66 codes list a JMI entrance-test route, with interviews or group discussion where the original schedule states them. The pharmaceutical MBA includes a separately disclosed industry-sponsored exemption; it is not counted as another code. The Korean Language and Literature programme instead uses CUET-PG paper LAQP20 and requires separate university application. An institution programme code is not a CUET-PG paper code.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">These are historical source references, not canonical course records, current 2027 eligibility, a prediction or verified current availability. We do not infer delivery mode, fees or seat counts. Self-financed and evening labels are shown only where the original source expressly states them. The original prospectus may have been supplemented; consult the latest university admission information and exact eligibility clauses.</p>
                <div className="flex flex-wrap gap-x-4">
                    <SafeLink href={info.prospectusUrl} className={sourceClass}>Official 2026–27 prospectus</SafeLink>
                    <SafeLink href={info.prospectusUrl+'#page=30'} className={sourceClass}>JMI entrance route, PDF p30</SafeLink>
                    <SafeLink href={info.prospectusUrl+'#page=150'} className={sourceClass}>Separate CUET admission list, PDF p150</SafeLink>
                    <SafeLink href={info.admissionsUrl} className={sourceClass}>Check current JMI admission information</SafeLink>
                </div>
            </section>
            <section aria-labelledby="programme-list">
                <h2 id="programme-list" className="text-lg font-extrabold text-ink">Reviewed postgraduate programme references</h2>
                <p className="mt-1 text-sm text-ink-soft">Showing {data.first}–{data.last} of {data.total} source records</p>
                <ul className="mt-3 grid min-w-0 gap-3 md:grid-cols-2">
                    {data.records.map(p=><li key={p.code} className="min-w-0 rounded-xl border border-line bg-white p-4">
                        <div className="flex flex-wrap gap-2 text-xs font-semibold text-navy-700">
                            <span>{p.level}</span><span className="rounded bg-muted px-2 py-0.5">JMI {p.code}</span>
                        </div>
                        <h3 className="mt-2 break-words font-extrabold text-ink">{p.title}</h3>
                        <p className="mt-1 text-sm leading-relaxed text-ink-soft">{p.faculty} · {p.department}</p>
                        <dl className="mt-3 space-y-2 text-sm">
                            <div><dt className="font-bold text-ink">Published duration</dt><dd className="text-ink-soft">{p.durationSemesters!==null?p.durationSemesters+' semesters':p.durationYears+' years'}</dd></div>
                            <div><dt className="font-bold text-ink">Historical admission route</dt><dd className="text-ink-soft">{p.admissionRoute}</dd></div>
                            {p.cuetPgPaperCode&&<div><dt className="font-bold text-ink">Historical NTA CUET-PG paper code</dt><dd className="text-ink-soft">{p.cuetPgPaperCode}</dd></div>}
                            {p.selfFinanced&&<div><dt className="font-bold text-ink">Historical financing label</dt><dd className="text-ink-soft">Self-financed (original prospectus)</dd></div>}
                            {'financingScope' in p&&p.financingScope&&<div><dt className="font-bold text-ink">Historical financing variants</dt><dd className="break-words text-ink-soft">{p.financingScope}</dd></div>}
                            {p.historicalSchedule&&<div><dt className="font-bold text-ink">Historical study schedule</dt><dd className="text-ink-soft">{p.historicalSchedule}</dd></div>}
                            <div><dt className="font-bold text-ink">Delivery mode</dt><dd className="text-ink-soft">Not verified from programme reference</dd></div>
                            <div><dt className="font-bold text-ink">Historical eligibility summary</dt><dd className="break-words text-ink-soft">{p.eligibilityReference}</dd></div>
                            {p.additionalSelection&&<div><dt className="font-bold text-ink">Additional historical selection</dt><dd className="break-words text-ink-soft">{p.additionalSelection}</dd></div>}
                            {p.scopeNote&&<div><dt className="font-bold text-ink">Historical source scope</dt><dd className="break-words text-ink-soft">{p.scopeNote}</dd></div>}
                        </dl>
                        <div className="mt-2 flex flex-wrap gap-x-3">
                            <SafeLink href={info.prospectusUrl+'#page='+p.programmeListPage} className={sourceClass}>Programme and duration, PDF p{p.programmeListPage}</SafeLink>
                            <SafeLink href={info.prospectusUrl+'#page='+p.eligibilityPage} className={sourceClass}>Annexure I eligibility, PDF p{p.eligibilityPage}</SafeLink>
                            {p.routePage!==null&&<SafeLink href={info.prospectusUrl+'#page='+p.routePage} className={sourceClass}>CUET admission and paper, PDF p{p.routePage}</SafeLink>}
                            {'additionalSourcePages' in p&&p.additionalSourcePages.map(page=><SafeLink key={page} href={info.prospectusUrl+'#page='+page} className={sourceClass}>Additional historical source, PDF p{page}</SafeLink>)}
                        </div>
                    </li>)}
                </ul>
                <nav aria-label="JMI programme catalogue pages" className="mt-5 flex flex-wrap items-center gap-2">
                    {Array.from({length:data.pageCount},(_,i)=>i+1).map(page=><Link key={page} href={jmiPgProgrammePageHref(page)} aria-current={data.page===page?'page':undefined}
                        className={'inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 '+(data.page===page?'border-navy-700 bg-navy-50 text-navy-900':'border-line bg-white text-ink')}>
                        <span className="sr-only">Page </span>{page}
                    </Link>)}
                </nav>
            </section>
        </div>
    </>;
}

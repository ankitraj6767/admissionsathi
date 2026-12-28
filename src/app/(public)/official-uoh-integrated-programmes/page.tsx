import {PageHeader} from '@/components/shared/page-header';
import {SafeLink} from '@/components/shared/safe-link';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {getUohIntegratedProgrammePage,uohIntegratedProgrammeInfo,uohIntegratedProgrammePageHref,UOH_INTEGRATED_PROGRAMME_ROUTE} from '@/lib/uoh-integrated-programme-catalogue';

export const metadata=buildMetadata({
    title:'University of Hyderabad integrated and other-route programme source catalogue | Historical 2026–27',
    description:'Explore University of Hyderabad historical integrated programmes, CUET-UG core and qualifying tests, and two separate entrance routes.',
    path:UOH_INTEGRATED_PROGRAMME_ROUTE,
});
const sourceClass='inline-flex min-h-11 max-w-full items-center break-words text-xs font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2';
export default async function UohIntegratedProgrammesPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const data=getUohIntegratedProgrammePage((await searchParams).page),info=uohIntegratedProgrammeInfo;
    return <>
        <PageHeader variant="directory" eyebrow="Official historical university programme evidence" title="University of Hyderabad integrated and other-route programme catalogue"
            description="2026–27 historical full prospectus · 18 selected additional distinct programme references."
            breadcrumbs={[{label:'Home',href:'/'},{label:'Courses',href:'/courses'},{label:'UoH integrated programme catalogue',href:UOH_INTEGRATED_PROGRAMME_ROUTE}]}/>
        <div className="shell space-y-5 py-6">
            <section aria-labelledby="scope" className="rounded-2xl border border-line bg-white p-4 sm:p-5">
                <h2 id="scope" className="font-extrabold text-ink">What this historical source covers</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">The historical 2026–27 full prospectus lists 16 five-year integrated postgraduate entry programmes through CUET-UG. Two additional exact separate admission routes are included: Integrated M.Tech Materials Engineering through JEE Main rank and JoSAA/CSAB, and M.Tech Microelectronics &amp; VLSI Design through GATE plus UoH counselling. They are not CUET-PG programmes. Biology specialisation branches are not counted separately.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">The issuer’s CUET-UG remarks (PDF pp25–26) say English is compulsory, qualifying-paper scores do not add to merit, and the usual qualifying-paper threshold is 50 marks, with 35 marks for IMA Hindi/Urdu/Telugu and 45% in General Aptitude for Integrated M.Sc. Psychology. The historical +2 pass-year restriction is 2023 or later; SC/ST/PwBD minimum eligibility in the qualifying examination is Pass. Separate UoH applications per programme follow CUET-UG results. These remarks apply to the CUET-UG table, not to the independent JEE or GATE routes.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">These are historical source references, not canonical course records, current 2027 eligibility, a prediction or verified current admission availability. We do not infer delivery mode, campus offering, seat count or fee conditions. Confirm the latest issuer guidance, exact subject requirements and any additional selection before applying.</p>
                <div className="flex flex-wrap gap-x-4">
                    <SafeLink href={info.prospectusUrl} className={sourceClass}>Official full 2026–27 prospectus</SafeLink>
                    <SafeLink href={info.prospectusUrl+'#page=25'} className={sourceClass}>Historical CUET-UG remarks, PDF p25</SafeLink>
                    <SafeLink href={info.prospectusUrl+'#page=26'} className={sourceClass}>Historical CUET-UG qualifying rules, PDF p26</SafeLink>
                    <SafeLink href={info.admissionsUrl} className={sourceClass}>Check current UoH admission information</SafeLink>
                </div>
            </section>
            <section aria-labelledby="programme-list">
                <h2 id="programme-list" className="text-lg font-extrabold text-ink">Reviewed integrated and separate entrance-route references</h2>
                <p className="mt-1 text-sm text-ink-soft">Showing {data.first}–{data.last} of {data.total} source records</p>
                <ul className="mt-3 grid min-w-0 gap-3 md:grid-cols-2">
                    {data.records.map(p=><li key={p.id} className="min-w-0 rounded-xl border border-line bg-white p-4">
                        <span className="text-xs font-semibold text-navy-700">{p.sourceSection} · {p.degree}{p.sourceRow!==null?' · Prospectus row '+p.sourceRow:''}</span>
                        <h3 className="mt-2 break-words font-extrabold text-ink">{p.subject}</h3>
                        <dl className="mt-3 space-y-2 text-sm">
                            <div><dt className="font-bold text-ink">Published duration</dt><dd className="text-ink-soft">{p.durationSemesters} semesters</dd></div>
                            <div><dt className="font-bold text-ink">Historical admission route</dt><dd className="text-ink-soft">{p.admissionRoute}</dd></div>
                            {p.admissionRoute==='CUET-UG 2026'&&<>
                                <div><dt className="font-bold text-ink">Listed core paper(s)</dt><dd className="text-ink-soft">{p.corePapers.map(p=>p.name+' ('+p.code+')').join(' · ')}</dd></div>
                                <div><dt className="font-bold text-ink">Listed qualifying paper(s)</dt><dd className="text-ink-soft">{p.qualifyingPapers.map(p=>p.name+' ('+p.code+')').join(' · ')||'No separate qualifying paper listed'}</dd></div>
                            </>}
                            <div><dt className="font-bold text-ink">Historical merit basis</dt><dd className="break-words text-ink-soft">{p.meritBasis}</dd></div>
                            <div><dt className="font-bold text-ink">Institution programme code</dt><dd className="text-ink-soft">Not stated in reviewed table</dd></div>
                            <div><dt className="font-bold text-ink">Delivery mode</dt><dd className="text-ink-soft">Not verified from programme reference</dd></div>
                            <div><dt className="font-bold text-ink">Historical eligibility summary</dt><dd className="break-words text-ink-soft">{p.eligibilityReference}</dd></div>
                            {p.scopeNote&&<div><dt className="font-bold text-ink">Historical source scope</dt><dd className="break-words text-ink-soft">{p.scopeNote}</dd></div>}
                        </dl>
                        <div className="mt-2 flex flex-wrap gap-x-3">
                            {p.sourcePages.map(page=><SafeLink key={page} href={info.prospectusUrl+'#page='+page} className={sourceClass}>Prospectus programme evidence, PDF p{page}</SafeLink>)}
                        </div>
                    </li>)}
                </ul>
                <nav aria-label="UoH programme catalogue pages" className="mt-5 flex flex-wrap items-center gap-2">
                    {Array.from({length:data.pageCount},(_,i)=>i+1).map(page=><Link key={page} href={uohIntegratedProgrammePageHref(page)} aria-current={data.page===page?'page':undefined}
                        className={'inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 '+(data.page===page?'border-navy-700 bg-navy-50 text-navy-900':'border-line bg-white text-ink')}>
                        <span className="sr-only">Page </span>{page}
                    </Link>)}
                </nav>
            </section>
        </div>
    </>;
}

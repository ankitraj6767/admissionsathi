import {PageHeader} from '@/components/shared/page-header';
import {SafeLink} from '@/components/shared/safe-link';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {getCupPgProgrammePage,cupPgProgrammeInfo,cupPgProgrammePageHref,CUP_PG_PROGRAMME_ROUTE} from '@/lib/cup-pg-programme-catalogue';

export const metadata=buildMetadata({
    title:'Central University of Punjab postgraduate programme source catalogue | Historical 2026–27',
    description:'Explore selected Central University of Punjab historical postgraduate degree subjects, literal two-year durations and historical CUET admission route.',
    path:CUP_PG_PROGRAMME_ROUTE,
});
const sourceClass='inline-flex min-h-11 max-w-full items-center break-words text-xs font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2';
export default async function CupPgProgrammesPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const data=getCupPgProgrammePage((await searchParams).page),info=cupPgProgrammeInfo;
    return <>
        <PageHeader variant="directory" eyebrow="Official historical university programme evidence" title="Central University of Punjab postgraduate programme catalogue"
            description="2026–27 historical full prospectus · 41 selected distinct degree and subject references."
            breadcrumbs={[{label:'Home',href:'/'},{label:'Courses',href:'/courses'},{label:'Central University of Punjab PG programme catalogue',href:CUP_PG_PROGRAMME_ROUTE}]}/>
        <div className="shell space-y-5 py-6">
            <section aria-labelledby="scope" className="rounded-2xl border border-line bg-white p-4 sm:p-5">
                <h2 id="scope" className="font-extrabold text-ink">What this historical source covers</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">The Central University of Punjab historical 2026–27 prospectus lists 48 postgraduate rows under a two-year, four-semester heading on PDF pp6–11. This selection retains 41 rows with the historical CUET-2026 merit route stated on p12. The grouped M.A./M.Sc. Geography entry counts once, while its degree-specific eligibility is separately preserved. Row numbers are source coordinates, not programme codes.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">The issuer describes three possible coursework/research arrangements, subject to departmental and regulator rules; no individual arrangement is inferred. We exclude two M.Tech rows involving CCMT and GATE preference, three M.Pharm rows with GPAT preference, and two performing-arts rows with aptitude/practical/viva selection rather than present their mixed selection rules as CUET-only. Programme-specific paper codes are not verified from the reviewed prospectus. Historical eligibility remains subject to programme and regulator requirements.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">These are historical source references, not canonical course records, current 2027 eligibility, a prediction or verified current admission availability. We do not infer delivery mode, campus offering, seat count or fee conditions. Confirm the latest issuer guidance, exact subject requirements and any additional selection before applying.</p>
                <div className="flex flex-wrap gap-x-4">
                    <SafeLink href={info.prospectusUrl} className={sourceClass}>Official full 2026–27 prospectus</SafeLink>
                    <SafeLink href={info.prospectusUrl+'#page=6'} className={sourceClass}>Two-year duration and programme scope, PDF p6</SafeLink>
                    <SafeLink href={info.prospectusUrl+'#page=11'} className={sourceClass}>Source conditions and exclusions, PDF p11</SafeLink>
                    <SafeLink href={info.prospectusUrl+'#page=12'} className={sourceClass}>Historical CUET merit rule, PDF p12</SafeLink>
                    <SafeLink href={info.admissionsUrl} className={sourceClass}>Official 2026–27 admission information</SafeLink>
                </div>
            </section>
            <section aria-labelledby="programme-list">
                <h2 id="programme-list" className="text-lg font-extrabold text-ink">Reviewed postgraduate programme references</h2>
                <p className="mt-1 text-sm text-ink-soft">Showing {data.first}–{data.last} of {data.total} source records</p>
                <ul className="mt-3 grid min-w-0 gap-3 md:grid-cols-2">
                    {data.records.map(p=><li key={p.id} className="min-w-0 rounded-xl border border-line bg-white p-4">
                        <span className="text-xs font-semibold text-navy-700">Postgraduate · {p.degree} · PDF p{p.eligibilityPage}, table row {p.sourceRow}</span>
                        <h3 className="mt-2 break-words font-extrabold text-ink">{p.subject}</h3>
                        <dl className="mt-3 space-y-2 text-sm">
                            <div><dt className="font-bold text-ink">Published duration</dt><dd className="text-ink-soft">{p.durationYears} years ({p.durationSemesters} semesters)</dd></div>
                            <div><dt className="font-bold text-ink">Historical admission route</dt><dd className="text-ink-soft">{p.admissionRoute}</dd></div>
                            <div><dt className="font-bold text-ink">Programme-specific CUET paper code</dt><dd className="text-ink-soft">Not verified in the reviewed table</dd></div>
                            <div><dt className="font-bold text-ink">Department or centre</dt><dd className="text-ink-soft">{p.department}</dd></div>
                            <div><dt className="font-bold text-ink">Institution programme code</dt><dd className="text-ink-soft">Not stated in reviewed table</dd></div>
                            <div><dt className="font-bold text-ink">Delivery mode</dt><dd className="text-ink-soft">Not verified from programme reference</dd></div>
                            <div><dt className="font-bold text-ink">Historical eligibility summary</dt><dd className="break-words text-ink-soft">{p.eligibilityReference}</dd></div>
                            {p.scopeNote&&<div><dt className="font-bold text-ink">Historical source scope</dt><dd className="break-words text-ink-soft">{p.scopeNote}</dd></div>}
                        </dl>
                        <div className="mt-2 flex flex-wrap gap-x-3">
                            <SafeLink href={info.prospectusUrl+'#page='+p.eligibilityPage} className={sourceClass}>Prospectus programme eligibility, PDF p{p.eligibilityPage}</SafeLink>
                            {p.continuationPage&&<SafeLink href={info.prospectusUrl+'#page='+p.continuationPage} className={sourceClass}>Eligibility continuation, PDF p{p.continuationPage}</SafeLink>}
                        </div>
                    </li>)}
                </ul>
                <nav aria-label="Central University of Punjab programme catalogue pages" className="mt-5 flex flex-wrap items-center gap-2">
                    {Array.from({length:data.pageCount},(_,i)=>i+1).map(page=><Link key={page} href={cupPgProgrammePageHref(page)} aria-current={data.page===page?'page':undefined}
                        className={'inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 '+(data.page===page?'border-navy-700 bg-navy-50 text-navy-900':'border-line bg-white text-ink')}>
                        <span className="sr-only">Page </span>{page}
                    </Link>)}
                </nav>
            </section>
        </div>
    </>;
}

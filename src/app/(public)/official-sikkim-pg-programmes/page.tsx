import {PageHeader} from '@/components/shared/page-header';
import {SafeLink} from '@/components/shared/safe-link';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {getSikkimPgProgrammePage,sikkimPgProgrammeInfo,sikkimPgProgrammePageHref,SIKKIM_PG_PROGRAMME_ROUTE} from '@/lib/sikkim-pg-programme-catalogue';

export const metadata=buildMetadata({
    title:'Sikkim University postgraduate programme source catalogue | Historical 2026–27',
    description:'Explore selected Sikkim University historical postgraduate degree subjects, literal semester durations and CUET admission routes.',
    path:SIKKIM_PG_PROGRAMME_ROUTE,
});
const sourceClass='inline-flex min-h-11 max-w-full items-center break-words text-xs font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2';
export default async function SikkimPgProgrammesPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const data=getSikkimPgProgrammePage((await searchParams).page),info=sikkimPgProgrammeInfo;
    return <>
        <PageHeader variant="directory" eyebrow="Official historical university programme evidence" title="Sikkim University postgraduate programme catalogue"
            description="2026–27 historical full prospectus · 34 selected distinct degree and subject references."
            breadcrumbs={[{label:'Home',href:'/'},{label:'Courses',href:'/courses'},{label:'Sikkim University PG programme catalogue',href:SIKKIM_PG_PROGRAMME_ROUTE}]}/>
        <div className="shell space-y-5 py-6">
            <section aria-labelledby="scope" className="rounded-2xl border border-line bg-white p-4 sm:p-5">
                <h2 id="scope" className="font-extrabold text-ink">What this historical source covers</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">The reviewed Sikkim University 2026–27 prospectus Appendix A (PDF pp20–23) contains these 34 selected additional four-semester postgraduate degree and subject references. Each listed row says admission through CUET; the general UG/PG process is cited separately (PDF pp17–18). Programme-specific NTA paper codes are not stated in this reviewed table, and no codes are inferred. Page-row positions are review coordinates, not institutional programme codes.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">We exclude the already-reviewed MPA Music, and M.Ed whose table has garbled eligibility wording and an empty admission remark. Grouped MA/MSc awards are counted once per entry. The issuer’s note on PDF p23 describes 120-credit graduates eligible for two-year PG and 160-credit Honours/Honours with Research graduates eligible for one-year PG, plus lateral entry and multiple entry/exit. This selection covers only the explicit four-semester rows; it is not the separate one-year admission prospectus or a claim that the entry pathways are interchangeable.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">These are historical source references, not canonical course records, current 2027 eligibility, a prediction or verified current admission availability. We do not infer delivery mode, campus offering, seat count or fee conditions. Confirm the latest issuer guidance, exact subject requirements and any additional selection before applying.</p>
                <div className="flex flex-wrap gap-x-4">
                    <SafeLink href={info.prospectusUrl} className={sourceClass}>Official full 2026–27 prospectus</SafeLink>
                    <SafeLink href={info.prospectusUrl+'#page=17'} className={sourceClass}>Historical CUET registration and counselling, PDF p17</SafeLink>
                    <SafeLink href={info.prospectusUrl+'#page=18'} className={sourceClass}>Historical admission criteria, PDF p18</SafeLink>
                    <SafeLink href={info.admissionsUrl} className={sourceClass}>Official 2026–27 admission information</SafeLink>
                </div>
            </section>
            <section aria-labelledby="programme-list">
                <h2 id="programme-list" className="text-lg font-extrabold text-ink">Reviewed postgraduate programme references</h2>
                <p className="mt-1 text-sm text-ink-soft">Showing {data.first}–{data.last} of {data.total} source records</p>
                <ul className="mt-3 grid min-w-0 gap-3 md:grid-cols-2">
                    {data.records.map(p=><li key={p.id} className="min-w-0 rounded-xl border border-line bg-white p-4">
                        <span className="text-xs font-semibold text-navy-700">Postgraduate · {p.degree} · PDF p{p.sourcePage}, row position {p.sourcePageRow}</span>
                        <h3 className="mt-2 break-words font-extrabold text-ink">{p.subject}</h3>
                        <dl className="mt-3 space-y-2 text-sm">
                            <div><dt className="font-bold text-ink">Published duration</dt><dd className="text-ink-soft">{p.durationSemesters} semesters</dd></div>
                            <div><dt className="font-bold text-ink">Historical admission route</dt><dd className="text-ink-soft">{p.admissionRoute}</dd></div>
                            <div><dt className="font-bold text-ink">Programme-specific CUET paper code</dt><dd className="text-ink-soft">Not stated in reviewed table</dd></div>
                            <div><dt className="font-bold text-ink">Department or centre</dt><dd className="text-ink-soft">{p.department}</dd></div>
                            <div><dt className="font-bold text-ink">Institution programme code</dt><dd className="text-ink-soft">Not stated in reviewed table</dd></div>
                            <div><dt className="font-bold text-ink">Delivery mode</dt><dd className="text-ink-soft">Not verified from programme reference</dd></div>
                            <div><dt className="font-bold text-ink">Historical eligibility summary</dt><dd className="break-words text-ink-soft">{p.eligibilityReference}</dd></div>
                            {p.additionalSelection&&<div><dt className="font-bold text-ink">Additional historical selection</dt><dd className="break-words text-ink-soft">{p.additionalSelection}</dd></div>}
                            {p.scopeNote&&<div><dt className="font-bold text-ink">Historical source scope</dt><dd className="break-words text-ink-soft">{p.scopeNote}</dd></div>}
                        </dl>
                        <div className="mt-2 flex flex-wrap gap-x-3">
                            <SafeLink href={info.prospectusUrl+'#page='+p.sourcePage} className={sourceClass}>Prospectus programme evidence, PDF p{p.sourcePage}</SafeLink>
                        </div>
                    </li>)}
                </ul>
                <nav aria-label="Sikkim University programme catalogue pages" className="mt-5 flex flex-wrap items-center gap-2">
                    {Array.from({length:data.pageCount},(_,i)=>i+1).map(page=><Link key={page} href={sikkimPgProgrammePageHref(page)} aria-current={data.page===page?'page':undefined}
                        className={'inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 '+(data.page===page?'border-navy-700 bg-navy-50 text-navy-900':'border-line bg-white text-ink')}>
                        <span className="sr-only">Page </span>{page}
                    </Link>)}
                </nav>
            </section>
        </div>
    </>;
}

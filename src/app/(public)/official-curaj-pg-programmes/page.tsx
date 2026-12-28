import {PageHeader} from '@/components/shared/page-header';
import {SafeLink} from '@/components/shared/safe-link';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {getCurajPgProgrammePage,curajPgProgrammeInfo,curajPgProgrammePageHref,CURAJ_PG_PROGRAMME_ROUTE} from '@/lib/curaj-pg-programme-catalogue';

export const metadata=buildMetadata({
    title:'Central University of Rajasthan postgraduate programme source catalogue | Historical 2026–27',
    description:'Explore selected Central University of Rajasthan historical postgraduate degree subjects, literal departmental durations and CUET-PG paper mappings.',
    path:CURAJ_PG_PROGRAMME_ROUTE,
});
const sourceClass='inline-flex min-h-11 max-w-full items-center break-words text-xs font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2';
export default async function CurajPgProgrammesPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const data=getCurajPgProgrammePage((await searchParams).page),info=curajPgProgrammeInfo;
    return <>
        <PageHeader variant="directory" eyebrow="Official historical university programme evidence" title="Central University of Rajasthan postgraduate programme catalogue"
            description="2026–27 historical full prospectus · 22 selected distinct degree and subject references."
            breadcrumbs={[{label:'Home',href:'/'},{label:'Courses',href:'/courses'},{label:'CURAJ PG programme catalogue',href:CURAJ_PG_PROGRAMME_ROUTE}]}/>
        <div className="shell space-y-5 py-6">
            <section aria-labelledby="scope" className="rounded-2xl border border-line bg-white p-4 sm:p-5">
                <h2 id="scope" className="font-extrabold text-ink">What this historical source covers</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">The Central University of Rajasthan 2026–27 prospectus lists 34 PG admission rows. This review selects 22 whose corresponding department tables state a literal two-year duration and whose admission route is CUET-PG on PDF p94. The separate four-page issuer mapping corroborates exact papers; starred lists reproduce the issuer’s order of preference for merit-list preparation, not a claim of interchangeable scores. Culture and Media Studies has a malformed paper list, so its exact programme reference is retained but the paper sequence is withheld.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">We withhold title or scope conflicts (Yoga/Yoga Therapy, MSW/M.A., Big Data Analytics/Data Science, Medical Laboratory Technology/Sciences), Biotechnology with contradictory route label, mixed M.Tech/M.Pharm routes and rows without a verified matching departmental duration. Sports Psychology is one grouped M.A./M.Sc. entry, not two programmes. Separate distance/online registry references are not counted as part of this selection.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">These are historical source references, not canonical course records, current 2027 eligibility, a prediction or verified current admission availability. We do not infer delivery mode, campus offering, seat count or fee conditions. Confirm the latest issuer guidance, exact subject requirements and any additional selection before applying.</p>
                <div className="flex flex-wrap gap-x-4">
                    <SafeLink href={info.prospectusUrl} className={sourceClass}>Official full 2026–27 prospectus</SafeLink>
                    <SafeLink href={info.mappingUrl} className={sourceClass}>Official 2026 CUET-PG paper mapping</SafeLink>
                    <SafeLink href={info.prospectusUrl+'#page=94'} className={sourceClass}>Historical entrance routes, PDF p94</SafeLink>
                    <SafeLink href={info.admissionsUrl} className={sourceClass}>Official 2026–27 admission information</SafeLink>
                </div>
            </section>
            <section aria-labelledby="programme-list">
                <h2 id="programme-list" className="text-lg font-extrabold text-ink">Reviewed postgraduate programme references</h2>
                <p className="mt-1 text-sm text-ink-soft">Showing {data.first}–{data.last} of {data.total} source records</p>
                <ul className="mt-3 grid min-w-0 gap-3 md:grid-cols-2">
                    {data.records.map(p=><li key={p.id} className="min-w-0 rounded-xl border border-line bg-white p-4">
                        <span className="text-xs font-semibold text-navy-700">Postgraduate · {p.degree} · Prospectus row {p.sourceRow}</span>
                        <h3 className="mt-2 break-words font-extrabold text-ink">{p.subject}</h3>
                        <dl className="mt-3 space-y-2 text-sm">
                            <div><dt className="font-bold text-ink">Published duration</dt><dd className="text-ink-soft">{p.durationYears} years</dd></div>
                            <div><dt className="font-bold text-ink">Historical admission route</dt><dd className="text-ink-soft">{p.admissionRoute}</dd></div>
                            <div><dt className="font-bold text-ink">Historical CUET-PG paper code(s)</dt><dd className="text-ink-soft">{p.cuetPgPaperCodes.join(' · ')||'Paper list withheld: malformed issuer sequence'}</dd></div>
                            {p.orderedPreference&&<div><dt className="font-bold text-ink">Historical paper preference</dt><dd className="text-ink-soft">Issuer-stated merit-list preference order, left to right.</dd></div>}
                            <div><dt className="font-bold text-ink">Institution programme code</dt><dd className="text-ink-soft">Not stated in reviewed table</dd></div>
                            <div><dt className="font-bold text-ink">Delivery mode</dt><dd className="text-ink-soft">Not verified from programme reference</dd></div>
                            <div><dt className="font-bold text-ink">Historical eligibility summary</dt><dd className="break-words text-ink-soft">{p.eligibilityReference}</dd></div>
                            {p.scopeNote&&<div><dt className="font-bold text-ink">Historical source scope</dt><dd className="break-words text-ink-soft">{p.scopeNote}</dd></div>}
                        </dl>
                        <div className="mt-2 flex flex-wrap gap-x-3">
                            {p.eligibilityPages.map(page=><SafeLink key={page} href={info.prospectusUrl+'#page='+page} className={sourceClass}>Prospectus programme evidence, PDF p{page}</SafeLink>)}
                            <SafeLink href={info.prospectusUrl+'#page='+p.durationPage} className={sourceClass}>Department duration evidence, PDF p{p.durationPage}</SafeLink>
                            {p.mappingExtraPage!==null&&<SafeLink href={info.mappingUrl+'#page='+p.mappingExtraPage} className={sourceClass}>Merged paper cell begins, PDF p{p.mappingExtraPage}</SafeLink>}
                            <SafeLink href={info.mappingUrl+'#page='+p.mappingPage} className={sourceClass}>Paper mapping row {p.sourceRow}, PDF p{p.mappingPage}</SafeLink>
                        </div>
                    </li>)}
                </ul>
                <nav aria-label="CURAJ programme catalogue pages" className="mt-5 flex flex-wrap items-center gap-2">
                    {Array.from({length:data.pageCount},(_,i)=>i+1).map(page=><Link key={page} href={curajPgProgrammePageHref(page)} aria-current={data.page===page?'page':undefined}
                        className={'inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 '+(data.page===page?'border-navy-700 bg-navy-50 text-navy-900':'border-line bg-white text-ink')}>
                        <span className="sr-only">Page </span>{page}
                    </Link>)}
                </nav>
            </section>
        </div>
    </>;
}

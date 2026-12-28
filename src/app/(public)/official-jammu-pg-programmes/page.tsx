import {PageHeader} from '@/components/shared/page-header';
import {SafeLink} from '@/components/shared/safe-link';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {getJammuPgProgrammePage,jammuPgProgrammeInfo,jammuPgProgrammePageHref,JAMMU_PG_PROGRAMME_ROUTE} from '@/lib/jammu-pg-programme-catalogue';

export const metadata=buildMetadata({
    title:'University of Jammu postgraduate programme source catalogue | Historical 2026–27',
    description:'Explore selected University of Jammu historical postgraduate degree subjects, literal two-year durations and historical admission preferences.',
    path:JAMMU_PG_PROGRAMME_ROUTE,
});
const sourceClass='inline-flex min-h-11 max-w-full items-center break-words text-xs font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2';
export default async function JammuPgProgrammesPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const data=getJammuPgProgrammePage((await searchParams).page),info=jammuPgProgrammeInfo;
    return <>
        <PageHeader variant="directory" eyebrow="Official historical university programme evidence" title="University of Jammu postgraduate programme catalogue"
            description="2026–27 historical full prospectus · 33 selected distinct degree and subject references."
            breadcrumbs={[{label:'Home',href:'/'},{label:'Courses',href:'/courses'},{label:'University of Jammu PG programme catalogue',href:JAMMU_PG_PROGRAMME_ROUTE}]}/>
        <div className="shell space-y-5 py-6">
            <section aria-labelledby="scope" className="rounded-2xl border border-line bg-white p-4 sm:p-5">
                <h2 id="scope" className="font-extrabold text-ink">What this historical source covers</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">This selection pairs 33 exact University of Jammu 2026–27 postgraduate references (not Central University of Jammu) with the two-year duration lists on PDF pp11 and 13 and the programme-specific eligibility and CUET-PG paper table on pp30–34. Row numbers are source coordinates, not institutional programme codes.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">The historical preference order on PDF p14 distinguishes CUET-PG major-subject score (minimum 40 marks in the particular paper, with programme-specific eligibility), two-year JUET composite merit (70% academic and 30% JUET-PG), CUET-PG with at least 24 minor-subject credits, and academic merit as fourth preference. The source describes vacancy-dependent admission after earlier preferences are exhausted; the routes are not interchangeable. General PG requirements are 50% aggregate or equivalent grade (45% SC/ST), subject to programme-specific rules, including the separate law minimum. One-year courses, mixed MBA routes, ambiguous degree/subject or campus scope, and malformed paper mappings are not counted.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">These are historical source references, not canonical course records, current 2027 eligibility, a prediction or verified current admission availability. We do not infer delivery mode, campus offering, seat count or fee conditions. Confirm the latest issuer guidance, exact subject requirements and any additional selection before applying.</p>
                <div className="flex flex-wrap gap-x-4">
                    <SafeLink href={info.prospectusUrl} className={sourceClass}>Official full 2026–27 prospectus</SafeLink>
                    <SafeLink href={info.prospectusUrl+'#page=11'} className={sourceClass}>Two-year programme list, PDF p11</SafeLink>
                    <SafeLink href={info.prospectusUrl+'#page=13'} className={sourceClass}>Programme and general eligibility list, PDF p13</SafeLink>
                    <SafeLink href={info.prospectusUrl+'#page=14'} className={sourceClass}>Historical four admission preferences, PDF p14</SafeLink>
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
                            <div><dt className="font-bold text-ink">Published duration</dt><dd className="text-ink-soft">{p.durationYears} years</dd></div>
                            <div><dt className="font-bold text-ink">Historical admission route</dt><dd className="text-ink-soft">{p.admissionRoute}</dd></div>
                            <div><dt className="font-bold text-ink">Programme-specific CUET paper code</dt><dd className="text-ink-soft">{p.cuetPgPaperCode}</dd></div>
                            <div><dt className="font-bold text-ink">Institution programme code</dt><dd className="text-ink-soft">Not stated in reviewed table</dd></div>
                            <div><dt className="font-bold text-ink">Delivery mode</dt><dd className="text-ink-soft">Not verified from programme reference</dd></div>
                            <div><dt className="font-bold text-ink">Historical eligibility summary</dt><dd className="break-words text-ink-soft">{p.eligibilityReference}</dd></div>
                            {p.conditionalVacancyEligibility&&<div><dt className="font-bold text-ink">Conditional historical vacancy eligibility</dt><dd className="break-words text-ink-soft">{p.conditionalVacancyEligibility}</dd></div>}
                            {p.scopeNote&&<div><dt className="font-bold text-ink">Historical source scope</dt><dd className="break-words text-ink-soft">{p.scopeNote}</dd></div>}
                        </dl>
                        <div className="mt-2 flex flex-wrap gap-x-3">
                            <SafeLink href={info.prospectusUrl+'#page='+p.eligibilityPage} className={sourceClass}>Prospectus programme eligibility, PDF p{p.eligibilityPage}</SafeLink>
                        </div>
                    </li>)}
                </ul>
                <nav aria-label="University of Jammu programme catalogue pages" className="mt-5 flex flex-wrap items-center gap-2">
                    {Array.from({length:data.pageCount},(_,i)=>i+1).map(page=><Link key={page} href={jammuPgProgrammePageHref(page)} aria-current={data.page===page?'page':undefined}
                        className={'inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 '+(data.page===page?'border-navy-700 bg-navy-50 text-navy-900':'border-line bg-white text-ink')}>
                        <span className="sr-only">Page </span>{page}
                    </Link>)}
                </nav>
            </section>
        </div>
    </>;
}

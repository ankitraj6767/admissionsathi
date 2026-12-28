import {PageHeader} from '@/components/shared/page-header';
import {SafeLink} from '@/components/shared/safe-link';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {getUohPgProgrammePage,uohPgProgrammeInfo,uohPgProgrammePageHref,UOH_PG_PROGRAMME_ROUTE} from '@/lib/uoh-pg-programme-catalogue';

export const metadata=buildMetadata({
    title:'University of Hyderabad postgraduate programme source catalogue | Historical 2026–27',
    description:'Explore selected University of Hyderabad historical postgraduate degree subjects, literal semester durations and CUET-PG paper mappings.',
    path:UOH_PG_PROGRAMME_ROUTE,
});
const sourceClass='inline-flex min-h-11 max-w-full items-center break-words text-xs font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2';
export default async function UohPgProgrammesPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const data=getUohPgProgrammePage((await searchParams).page),info=uohPgProgrammeInfo;
    return <>
        <PageHeader variant="directory" eyebrow="Official historical university programme evidence" title="University of Hyderabad postgraduate programme catalogue"
            description="2026–27 historical full prospectus · 38 selected additional distinct degree and subject references."
            breadcrumbs={[{label:'Home',href:'/'},{label:'Courses',href:'/courses'},{label:'UoH PG programme catalogue',href:UOH_PG_PROGRAMME_ROUTE}]}/>
        <div className="shell space-y-5 py-6">
            <section aria-labelledby="scope" className="rounded-2xl border border-line bg-white p-4 sm:p-5">
                <h2 id="scope" className="font-extrabold text-ink">What this historical source covers</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">The University of Hyderabad full 2026–27 prospectus lists 42 postgraduate CUET programme rows. This selection includes 38 additional distinct degree and subject references. The original row numbers are source coordinates, not institution programme codes. The separate 2026 CUET mapping document corroborates paper identities; eligibility and semester durations come from the full prospectus. The proposed selection-weightage table is identified separately where relevant, not presented as a subsequent confirmed decision.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">M.Sc. Physics and MBA Business Analytics are not duplicated here because they already have separate reviewed institutional evidence. Financial Economics is withheld because the earlier mapping and full prospectus describe different Mathematics qualification scope; Systems and Computational Biology is withheld because its branch-specific minimum-marks wording is unclear. The generic MBA or other non-CUET routes are not covered by this selection.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">These are historical source references, not canonical course records, current 2027 eligibility, a prediction or verified current admission availability. We do not infer delivery mode, campus offering, seat count or fee conditions. Confirm the latest issuer guidance, exact subject requirements and any additional selection before applying.</p>
                <div className="flex flex-wrap gap-x-4">
                    <SafeLink href={info.prospectusUrl} className={sourceClass}>Official full 2026–27 prospectus</SafeLink>
                    <SafeLink href={info.mappingUrl} className={sourceClass}>Official 2026 CUET-PG paper mapping</SafeLink>
                    <SafeLink href={info.prospectusUrl+'#page=42'} className={sourceClass}>Proposed historical assessment weights, PDF p42</SafeLink>
                    <SafeLink href={info.admissionsUrl} className={sourceClass}>Check current UoH admission information</SafeLink>
                </div>
            </section>
            <section aria-labelledby="programme-list">
                <h2 id="programme-list" className="text-lg font-extrabold text-ink">Reviewed postgraduate programme references</h2>
                <p className="mt-1 text-sm text-ink-soft">Showing {data.first}–{data.last} of {data.total} source records</p>
                <ul className="mt-3 grid min-w-0 gap-3 md:grid-cols-2">
                    {data.records.map(p=><li key={p.id} className="min-w-0 rounded-xl border border-line bg-white p-4">
                        <span className="text-xs font-semibold text-navy-700">{p.level} · {p.degree} · Prospectus row {p.sourceRow}</span>
                        <h3 className="mt-2 break-words font-extrabold text-ink">{p.subject}</h3>
                        <dl className="mt-3 space-y-2 text-sm">
                            <div><dt className="font-bold text-ink">Published duration</dt><dd className="text-ink-soft">{p.durationSemesters} semesters</dd></div>
                            <div><dt className="font-bold text-ink">Historical NTA CUET-PG paper code</dt><dd className="text-ink-soft">{p.cuetPgPaperCode}</dd></div>
                            <div><dt className="font-bold text-ink">Institution programme code</dt><dd className="text-ink-soft">Not stated in reviewed table</dd></div>
                            <div><dt className="font-bold text-ink">Delivery mode</dt><dd className="text-ink-soft">Not verified from programme reference</dd></div>
                            <div><dt className="font-bold text-ink">Historical eligibility summary</dt><dd className="break-words text-ink-soft">{p.eligibilityReference}</dd></div>
                            {p.additionalSelection&&<div><dt className="font-bold text-ink">Additional historical selection</dt><dd className="break-words text-ink-soft">{p.additionalSelection}</dd></div>}
                            {p.proposedWeightage&&<div><dt className="font-bold text-ink">Historical proposed assessment weightage</dt><dd className="break-words text-ink-soft">{p.proposedWeightage}</dd></div>}
                            {p.scopeNote&&<div><dt className="font-bold text-ink">Historical source scope</dt><dd className="break-words text-ink-soft">{p.scopeNote}</dd></div>}
                        </dl>
                        <div className="mt-2 flex flex-wrap gap-x-3">
                            {p.eligibilityPages.map(page=><SafeLink key={page} href={info.prospectusUrl+'#page='+page} className={sourceClass}>Prospectus programme evidence, PDF p{page}</SafeLink>)}
                            <SafeLink href={info.mappingUrl+'#page='+p.mappingPage} className={sourceClass}>Paper mapping row {p.mappingRow}, PDF p{p.mappingPage}</SafeLink>
                            {p.weightagePage!==null&&<SafeLink href={info.prospectusUrl+'#page='+p.weightagePage} className={sourceClass}>Proposed assessment weightage, PDF p{p.weightagePage}</SafeLink>}
                        </div>
                    </li>)}
                </ul>
                <nav aria-label="UoH programme catalogue pages" className="mt-5 flex flex-wrap items-center gap-2">
                    {Array.from({length:data.pageCount},(_,i)=>i+1).map(page=><Link key={page} href={uohPgProgrammePageHref(page)} aria-current={data.page===page?'page':undefined}
                        className={'inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border px-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 '+(data.page===page?'border-navy-700 bg-navy-50 text-navy-900':'border-line bg-white text-ink')}>
                        <span className="sr-only">Page </span>{page}
                    </Link>)}
                </nav>
            </section>
        </div>
    </>;
}
